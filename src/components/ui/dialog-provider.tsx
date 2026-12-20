"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Trash2,
  XCircle,
} from "lucide-react";

type DialogVariant = "danger" | "success" | "warning" | "info";

type ConfirmDialogOptions = {
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
};

type DialogContextType = {
  confirmDialog: (
    options: ConfirmDialogOptions
  ) => Promise<boolean>;
};

type ActiveDialog = Required<ConfirmDialogOptions>;

const DialogContext = createContext<DialogContextType | null>(null);

export function useConfirmDialog() {
  const context = useContext(DialogContext);

  if (!context) {
    throw new Error(
      "useConfirmDialog harus digunakan di dalam DialogProvider."
    );
  }

  return context;
}

export default function DialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);

  const resolver = useRef<((value: boolean) => void) | null>(
    null
  );

  const closeDialog = useCallback((confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setDialog(null);
  }, []);

  const confirmDialog = useCallback(
    (options: ConfirmDialogOptions): Promise<boolean> => {
      return new Promise((resolve) => {
        // Selesaikan dialog sebelumnya jika masih terbuka.
        resolver.current?.(false);

        resolver.current = resolve;

        setDialog({
          title: options.title,
          description: options.description,
          confirmText: options.confirmText ?? "Ya, lanjutkan",
          cancelText: options.cancelText ?? "Batal",
          variant: options.variant ?? "warning",
        });
      });
    },
    []
  );

  useEffect(() => {
    if (!dialog) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeDialog(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dialog, closeDialog]);

  const styles = {
    danger: {
      icon: Trash2,
      iconClass: "bg-red-100 text-red-600",
      buttonClass:
        "bg-red-600 hover:bg-red-700 focus-visible:ring-red-500",
    },
    success: {
      icon: CheckCircle2,
      iconClass: "bg-green-100 text-green-600",
      buttonClass:
        "bg-green-600 hover:bg-green-700 focus-visible:ring-green-500",
    },
    warning: {
      icon: AlertTriangle,
      iconClass: "bg-amber-100 text-amber-600",
      buttonClass:
        "bg-amber-500 hover:bg-amber-600 focus-visible:ring-amber-500",
    },
    info: {
      icon: Info,
      iconClass: "bg-blue-100 text-blue-600",
      buttonClass:
        "bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500",
    },
  };

  const activeStyle = dialog ? styles[dialog.variant] : null;
  const Icon = activeStyle?.icon;

  return (
    <DialogContext.Provider value={{ confirmDialog }}>
      {children}

      {dialog && activeStyle && Icon && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDialog(false);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-description"
            className="w-full max-w-md animate-in fade-in zoom-in-95 duration-150 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`mb-4 flex h-14 w-14 items-center justify-center rounded-full ${activeStyle.iconClass}`}
              >
                <Icon size={26} />
              </div>

              <h2
                id="confirm-dialog-title"
                className="text-lg font-bold text-gray-900"
              >
                {dialog.title}
              </h2>

              <p
                id="confirm-dialog-description"
                className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600"
              >
                {dialog.description}
              </p>
            </div>

            <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                autoFocus
                onClick={() => closeDialog(false)}
                className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
              >
                {dialog.cancelText}
              </button>

              <button
                type="button"
                onClick={() => closeDialog(true)}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${activeStyle.buttonClass}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}
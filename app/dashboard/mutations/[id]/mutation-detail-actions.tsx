"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  Loader2,
  AlertTriangle,
} from "lucide-react";

import { useConfirmDialog } from "@/src/components/ui/dialog-provider";

import {
  approveMutation,
  rejectMutation,
  completeMutation,
} from "../actions";

type Props = {
  mutationId: string;
  status: "PENDING" | "APPROVED";
};

export default function MutationDetailActions({
  mutationId,
  status,
}: Props) {
  const router = useRouter();
  const { confirmDialog } = useConfirmDialog();

  const [isPending, startTransition] = useTransition();
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleApprove() {
    const confirmed = await confirmDialog({
      title: "Setujui Permintaan Mutasi?",
      description:
        "Apakah kamu yakin ingin menyetujui permintaan mutasi ini?",
      confirmText: "Ya, Setujui",
      variant: "success",
    });

    if (!confirmed) return;

    setMessage("");

    startTransition(async () => {
      const result = await approveMutation(mutationId);

      setMessage(result.message);
      setIsError(!result.success);

      if (result.success) {
        router.refresh();
      }
    });
  }

  async function handleReject() {
    if (!rejectionNotes.trim()) {
      setMessage("Alasan penolakan wajib diisi.");
      setIsError(true);
      return;
    }

    const confirmed = await confirmDialog({
      title: "Tolak Permintaan Mutasi?",
      description:
        "Apakah kamu yakin ingin menolak permintaan mutasi ini?",
      confirmText: "Ya, Tolak",
      variant: "danger",
    });

    if (!confirmed) return;

    setMessage("");

    startTransition(async () => {
      const result = await rejectMutation(
        mutationId,
        rejectionNotes
      );

      setMessage(result.message);
      setIsError(!result.success);

      if (result.success) {
        router.refresh();
      }
    });
  }

  async function handleComplete() {
    const confirmed = await confirmDialog({
      title: "Selesaikan Mutasi?",
      description:
        "Selesaikan mutasi ini? Stok akan langsung dipindahkan dari lokasi asal ke lokasi tujuan.\n\nPastikan kembali seluruh data pemindahan sebelum melanjutkan.",
      confirmText: "Ya, Pindahkan Stok",
      variant: "warning",
    });

    if (!confirmed) return;

    setMessage("");

    startTransition(async () => {
      const result = await completeMutation(mutationId);

      setMessage(result.message);
      setIsError(!result.success);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="mb-4">
        <h2 className="font-semibold text-gray-900">
          Tindakan Persetujuan
        </h2>

        <p className="mt-1 text-xs text-gray-500">
          Tindakan ini hanya tersedia untuk WAKASEK Sarpras.
        </p>
      </div>

      {message && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm ${
            isError
              ? "bg-red-50 text-red-700"
              : "bg-green-50 text-green-700"
          }`}
        >
          {isError ? (
            <AlertTriangle
              size={17}
              className="mt-0.5 shrink-0"
            />
          ) : (
            <CheckCircle2
              size={17}
              className="mt-0.5 shrink-0"
            />
          )}

          <p>{message}</p>
        </div>
      )}

      {status === "PENDING" && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="rejectionNotes"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Alasan Penolakan
            </label>

            <textarea
              id="rejectionNotes"
              value={rejectionNotes}
              onChange={(event) =>
                setRejectionNotes(event.target.value)
              }
              rows={3}
              maxLength={2000}
              placeholder="Isi alasan apabila permintaan ditolak..."
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
            />

            <p className="mt-1 text-xs text-gray-400">
              Wajib diisi apabila memilih tindakan Tolak.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleApprove}
              disabled={isPending}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <CheckCircle2 size={17} />
              )}
              Setujui Mutasi
            </button>

            <button
              type="button"
              onClick={handleReject}
              disabled={isPending}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <XCircle size={17} />
              )}
              Tolak Mutasi
            </button>
          </div>
        </div>
      )}

      {status === "APPROVED" && (
        <div className="space-y-4">
          <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            Permintaan telah disetujui. Pastikan kembali seluruh
            lokasi asal, tujuan, dan jumlah stok sebelum menyelesaikan
            pemindahan.
          </div>

          <button
            type="button"
            onClick={handleComplete}
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isPending ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <ArrowRight size={17} />
            )}
            Selesaikan Mutasi dan Pindahkan Stok
          </button>
        </div>
      )}
    </section>
  );
}
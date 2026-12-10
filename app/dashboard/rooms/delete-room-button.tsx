
"use client";

import { useState } from "react";
import { deleteRoom } from "./actions";
import { Trash2, X, AlertTriangle } from "lucide-react";

type DeleteRoomButtonProps = {
  id: string;
  name: string;
  code: string;
};

export default function DeleteRoomButton({
  id,
  name,
  code,
}: DeleteRoomButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
      >
        <Trash2 size={14} />
        Hapus
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-room-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-red-100 p-3 text-red-600">
                  <AlertTriangle size={23} />
                </div>

                <div>
                  <h2
                    id="delete-room-title"
                    className="text-lg font-semibold text-gray-900"
                  >
                    Hapus Ruangan?
                  </h2>
                  <p className="text-sm text-gray-500">
                    Konfirmasi penghapusan data.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Tutup dialog"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div className="mt-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm text-gray-600">
                Kamu akan menghapus ruangan berikut:
              </p>

              <p className="mt-2 font-semibold text-gray-900">
                {name}
              </p>

              <p className="text-sm text-gray-500">
                Kode: {code}
              </p>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-gray-600">
              Apakah kamu yakin ingin menghapus ruangan ini?
              Tindakan ini tidak dapat dibatalkan. Ruangan yang
              memiliki riwayat penempatan aset atau mutasi tetap
              tidak dapat dihapus.
            </p>

            {/* Actions */}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Batal
              </button>

              <form action={deleteRoom}>
                <input
                  type="hidden"
                  name="id"
                  value={id}
                />

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-red-700"
                >
                  <Trash2 size={16} />
                  Ya, Hapus Ruangan
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

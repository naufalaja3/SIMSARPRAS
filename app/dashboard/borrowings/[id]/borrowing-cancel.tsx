
"use client";

import { useState } from "react";
import { cancelBorrowing } from "../actions";
import { AlertTriangle, X } from "lucide-react";

type BorrowingCancelProps = {
  borrowingId: string;
};

export default function BorrowingCancel({
  borrowingId,
}: BorrowingCancelProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
      >
        <X size={16} />
        Batalkan Peminjaman
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-100 p-3 text-red-600">
                <AlertTriangle size={22} />
              </div>

              <div className="flex-1">
                <h2 className="text-lg font-bold text-gray-900">
                  Batalkan Peminjaman?
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-gray-600">
                  Apakah kamu yakin ingin membatalkan transaksi
                  peminjaman ini? Seluruh stok yang masih dipinjam
                  akan dikembalikan ke stok tersedia.
                </p>

                <p className="mt-2 text-sm font-medium text-red-600">
                  Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            <form action={cancelBorrowing} className="mt-6">
              <input
                type="hidden"
                name="borrowingId"
                value={borrowingId}
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Kembali
                </button>

                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Ya, Batalkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

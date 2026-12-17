
"use client";

import { useState } from "react";
import { disposeAsset } from "./actions";
import { Trash2, X, AlertTriangle } from "lucide-react";

type DisposeAssetDialogProps = {
  assetId: string;
  assetCode: string;
  assetName: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  availableQuantity: number;
  damagedQuantity: number;
};

export default function DisposeAssetDialog({
  assetId,
  assetCode,
  assetName,
  trackingType,
  availableQuantity,
  damagedQuantity,
}: DisposeAssetDialogProps) {
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [conditionNotes, setConditionNotes] = useState("");

  const eligibleQuantity = availableQuantity + damagedQuantity;

  if (eligibleQuantity < 1) {
    return null;
  }

  const maxQuantity =
    trackingType === "INDIVIDUAL" ? 1 : eligibleQuantity;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
      >
        <Trash2 size={14} />
        Hapus
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Penghapusan Aset
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Catat penghapusan barang inventaris.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                aria-label="Tutup modal"
              >
                <X size={20} />
              </button>
            </div>

            <form action={disposeAsset} className="space-y-5 p-6">
              <input
                type="hidden"
                name="assetId"
                value={assetId}
              />

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Barang yang akan dihapus
                </p>

                <p className="mt-1 font-semibold text-gray-900">
                  {assetName}
                </p>

                <p className="mt-1 font-mono text-xs text-gray-500">
                  {assetCode}
                </p>
              </div>

              <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    size={20}
                    className="mt-0.5 shrink-0 text-yellow-600"
                  />

                  <div className="text-sm text-yellow-900">
                    <p className="font-semibold">
                      Stok yang dapat dihapus
                    </p>

                    <div className="mt-2 space-y-1 text-xs">
                      <p>
                        Stok tersedia: {availableQuantity}
                      </p>
                      <p>
                        Stok rusak: {damagedQuantity}
                      </p>
                      <p className="font-bold">
                        Total dapat dihapus: {eligibleQuantity}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`dispose-quantity-${assetId}`}
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Jumlah yang dihapus
                </label>

                <input
                  id={`dispose-quantity-${assetId}`}
                  type="number"
                  name="quantity"
                  min={1}
                  max={maxQuantity}
                  step={1}
                  required
                  readOnly={trackingType === "INDIVIDUAL"}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 read-only:bg-gray-100"
                />

                {trackingType === "INDIVIDUAL" && (
                  <p className="mt-1 text-xs text-gray-500">
                    Aset individual hanya dapat dihapus satu unit.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`dispose-reason-${assetId}`}
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Alasan penghapusan
                </label>

                <textarea
                  id={`dispose-reason-${assetId}`}
                  name="reason"
                  required
                  maxLength={5000}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Contoh: Barang sudah tidak layak digunakan dan tidak ekonomis untuk diperbaiki."
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor={`dispose-notes-${assetId}`}
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Catatan kondisi barang
                  <span className="font-normal text-gray-400">
                    {" "}(Opsional)
                  </span>
                </label>

                <textarea
                  id={`dispose-notes-${assetId}`}
                  name="conditionNotes"
                  maxLength={5000}
                  rows={2}
                  value={conditionNotes}
                  onChange={(event) =>
                    setConditionNotes(event.target.value)
                  }
                  placeholder="Keterangan tambahan kondisi barang..."
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={
                    !reason.trim() ||
                    !Number.isSafeInteger(Number(quantity)) ||
                    Number(quantity) < 1 ||
                    Number(quantity) > maxQuantity
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={16} />
                  Konfirmasi Penghapusan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

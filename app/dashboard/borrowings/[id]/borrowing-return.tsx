
"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  CheckCircle2,
  PackageCheck,
  AlertTriangle,
  Loader2,
} from "lucide-react";

import { returnBorrowingItem } from "../actions";

type ReturnItem = {
  id: string;
  assetCode: string;
  name: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  quantity: number;
  returnedQuantity: number;
  conditionBefore: string;
};

type BorrowingReturnProps = {
  borrowingId: string;
  items: ReturnItem[];
};

const conditionLabels: Record<string, string> = {
  GOOD: "Baik",
  MINOR_DAMAGE: "Rusak Ringan",
  MAJOR_DAMAGE: "Rusak Berat",
};

function ReturnSubmitButton({
  disabled,
}: {
  disabled: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-300"
    >
      {pending ? (
        <>
          <Loader2 size={18} className="animate-spin" />
          Memproses...
        </>
      ) : (
        <>
          <CheckCircle2 size={18} />
          Catat Pengembalian
        </>
      )}
    </button>
  );
}

export default function BorrowingReturn({
  borrowingId,
  items,
}: BorrowingReturnProps) {
  const [selectedConditions, setSelectedConditions] = useState<
    Record<string, string>
  >({});

  const [returnQuantities, setReturnQuantities] = useState<
    Record<string, string>
  >({});

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-lg bg-green-50 p-2 text-green-600">
          <PackageCheck size={20} />
        </div>

        <div>
          <h2 className="font-semibold text-gray-900">
            Pengembalian Barang
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Catat jumlah dan kondisi barang yang dikembalikan.
            Pengembalian dapat dilakukan secara bertahap.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {items.map((item) => {
          const selectedCondition =
            selectedConditions[item.id] ?? "";

          const outstandingQuantity =
            item.quantity - item.returnedQuantity;

          const inputQuantity =
            returnQuantities[item.id] ??
            String(outstandingQuantity);

          const parsedQuantity = Number(inputQuantity);

          const validQuantity =
            Number.isInteger(parsedQuantity) &&
            parsedQuantity >= 1 &&
            parsedQuantity <= outstandingQuantity;

          const isDamaged =
            selectedCondition === "MINOR_DAMAGE" ||
            selectedCondition === "MAJOR_DAMAGE";

          return (
            <form
              key={item.id}
              action={returnBorrowingItem}
              className="rounded-xl border border-gray-200 p-4"
            >
              <input
                type="hidden"
                name="borrowingId"
                value={borrowingId}
              />

              <input
                type="hidden"
                name="itemId"
                value={item.id}
              />

              <div className="mb-4">
                <p className="text-xs font-medium text-gray-500">
                  {item.assetCode}
                </p>

                <h3 className="mt-1 font-semibold text-gray-900">
                  {item.name}
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Kondisi sebelum dipinjam:{" "}
                  {conditionLabels[item.conditionBefore] ??
                    item.conditionBefore}
                </p>

                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-gray-700">
                    Dipinjam: {item.quantity} unit
                  </span>

                  <span className="rounded-lg bg-green-50 px-3 py-1.5 text-green-700">
                    Sudah kembali: {item.returnedQuantity} unit
                  </span>

                  <span className="rounded-lg bg-orange-50 px-3 py-1.5 text-orange-700">
                    Belum kembali: {outstandingQuantity} unit
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {item.trackingType === "QUANTITY" ? (
                  <div>
                    <label
                      htmlFor={`quantity-${item.id}`}
                      className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                      Jumlah yang Dikembalikan
                      <span className="text-red-500"> *</span>
                    </label>

                    <input
                      id={`quantity-${item.id}`}
                      name="returnQuantity"
                      type="number"
                      min={1}
                      max={outstandingQuantity}
                      step={1}
                      required
                      value={inputQuantity}
                      onChange={(event) =>
                        setReturnQuantities((previous) => ({
                          ...previous,
                          [item.id]: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    {!validQuantity && (
                      <p className="mt-1 text-xs text-red-600">
                        Masukkan jumlah antara 1 sampai{" "}
                        {outstandingQuantity}.
                      </p>
                    )}
                  </div>
                ) : (
                  <input
                    type="hidden"
                    name="returnQuantity"
                    value="1"
                  />
                )}

                <div>
                  <label
                    htmlFor={`condition-${item.id}`}
                    className="mb-1.5 block text-sm font-medium text-gray-700"
                  >
                    Kondisi Setelah Dikembalikan
                    <span className="text-red-500"> *</span>
                  </label>

                  <select
                    id={`condition-${item.id}`}
                    name="conditionAfter"
                    required
                    value={selectedCondition}
                    onChange={(event) =>
                      setSelectedConditions((previous) => ({
                        ...previous,
                        [item.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="" disabled>
                      Pilih kondisi barang
                    </option>

                    <option value="GOOD">Baik</option>
                    <option value="MINOR_DAMAGE">Rusak Ringan</option>
                    <option value="MAJOR_DAMAGE">Rusak Berat</option>
                  </select>
                </div>

                {isDamaged && (
                  <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3">
                    <div className="flex gap-2">
                      <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-yellow-700"
                      />

                      <p className="text-sm text-yellow-800">
                        Barang yang dikembalikan dalam kondisi rusak
                        akan masuk ke kategori stok rusak dan tidak
                        tersedia untuk dipinjam. Petugas dapat
                        memproses pemeliharaannya melalui pengelolaan
                        stok.
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor={`notes-${item.id}`}
                    className="mb-1.5 block text-sm font-medium text-gray-700"
                  >
                    Catatan Pengembalian
                  </label>

                  <textarea
                    id={`notes-${item.id}`}
                    name="notes"
                    rows={2}
                    maxLength={2000}
                    placeholder="Contoh: Terdapat goresan pada bagian samping..."
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <ReturnSubmitButton
                  disabled={
                    !selectedCondition ||
                    (item.trackingType === "QUANTITY" &&
                      !validQuantity)
                  }
                />
              </div>
            </form>
          );
        })}
      </div>
    </section>
  );
}

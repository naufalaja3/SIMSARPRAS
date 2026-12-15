
"use client";

import { useState } from "react";
import { Wrench, CheckCircle } from "lucide-react";
import { restoreDamagedStock } from "../actions";

type RestoreDamagedStockFormProps = {
  assetId: string;
  damagedQuantity: number;
};

export default function RestoreDamagedStockForm({
  assetId,
  damagedQuantity,
}: RestoreDamagedStockFormProps) {
  const [quantity, setQuantity] = useState("1");

  if (damagedQuantity <= 0) return null;

  const parsedQuantity = Number(quantity);
  const isValid =
    Number.isInteger(parsedQuantity) &&
    parsedQuantity >= 1 &&
    parsedQuantity <= damagedQuantity;

  return (
    <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
      <div className="flex items-start gap-3">
        <Wrench className="mt-0.5 text-yellow-700" size={21} />

        <div>
          <h3 className="font-semibold text-gray-900">
            Pemulihan Barang Rusak
          </h3>
          <p className="mt-1 text-sm text-gray-600">
            Barang yang sudah diperbaiki dan dinyatakan baik
            dapat dikembalikan ke stok tersedia.
          </p>
        </div>
      </div>

      <form action={restoreDamagedStock} className="mt-4 space-y-3">
        <input type="hidden" name="assetId" value={assetId} />

        <div>
          <label
            htmlFor="restoreQuantity"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Jumlah barang yang berhasil diperbaiki
          </label>

          <input
            id="restoreQuantity"
            name="quantity"
            type="number"
            min={1}
            max={damagedQuantity}
            step={1}
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <p className="mt-1 text-xs text-gray-500">
            Maksimal {damagedQuantity} unit barang rusak.
          </p>
        </div>

        <button
          type="submit"
          disabled={!isValid}
          className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCircle size={17} />
          Pulihkan Menjadi Baik
        </button>
      </form>
    </div>
  );
}

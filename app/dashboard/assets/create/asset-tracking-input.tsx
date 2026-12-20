
"use client";

import { useState } from "react";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const labelClass = "mb-2 block text-sm font-semibold text-gray-900";

export default function AssetTrackingInput() {
  const [trackingType, setTrackingType] = useState("INDIVIDUAL");

  return (
    <div className="space-y-5 md:col-span-2">
      <div>
        <label htmlFor="trackingType" className={labelClass}>
          Jenis Pelacakan Barang <span className="text-red-600">*</span>
        </label>

        <select
          id="trackingType"
          name="trackingType"
          value={trackingType}
          onChange={(event) => setTrackingType(event.target.value)}
          className={inputClass}
          required
        >
          <option value="INDIVIDUAL">Individual (Satu per Satu)</option>
          <option value="QUANTITY">Quantity (Berdasarkan Jumlah)</option>
        </select>

        <p className="mt-2 text-xs text-gray-500">
          {trackingType === "INDIVIDUAL"
            ? "Digunakan untuk barang yang memiliki identitas masing-masing, seperti laptop, komputer, dan proyektor."
            : "Digunakan untuk barang sejenis yang dikelola berdasarkan jumlah stok, seperti kursi, meja, dan buku."}
        </p>
      </div>

      {trackingType === "QUANTITY" ? (
        <div>
          <label htmlFor="quantity" className={labelClass}>
            Jumlah Stok Awal <span className="text-red-600">*</span>
          </label>

          <input
            id="quantity"
            name="quantity"
            type="number"
            min="1"
            max="100000"
            step="1"
            defaultValue="1"
            required
            onWheel={(event) => event.currentTarget.blur()}
            className={inputClass}
          />

          <p className="mt-2 text-xs text-gray-500">
            Masukkan total unit barang yang dimiliki saat ini.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-medium text-blue-900">
            Pelacakan individual
          </p>
          <p className="mt-1 text-sm text-blue-800">
            Jumlah awal otomatis ditetapkan menjadi 1 unit.
          </p>
        </div>
      )}
    </div>
  );
}

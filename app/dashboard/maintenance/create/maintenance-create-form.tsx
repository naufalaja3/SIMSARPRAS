
"use client";

import { useState } from "react";
import Link from "next/link";
import { createMaintenanceReport } from "../actions";

type AssetOption = {
  id: string;
  assetCode: string;
  name: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  quantity: number;
  availableQuantity: number;
  damagedQuantity: number;
  condition: "GOOD" | "MINOR_DAMAGE" | "MAJOR_DAMAGE";
};

type MaintenanceCreateFormProps = {
  assets: AssetOption[];
};

export default function MaintenanceCreateForm({
  assets,
}: MaintenanceCreateFormProps) {
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [quantity, setQuantity] = useState("1");

  const selectedAsset = assets.find(
    (asset) => asset.id === selectedAssetId
  );

  const isIndividual =
    selectedAsset?.trackingType === "INDIVIDUAL";

  const maxQuantity = selectedAsset
    ? selectedAsset.availableQuantity +
      selectedAsset.damagedQuantity
    : undefined;

  const numericQuantity = Number(quantity);

  const isQuantityInvalid =
    !!selectedAsset &&
    !isIndividual &&
    (
      quantity.trim() === "" ||
      !Number.isInteger(numericQuantity) ||
      numericQuantity < 1 ||
      numericQuantity > (maxQuantity ?? 0)
    );

  const isExceedingStock =
    !!selectedAsset &&
    !isIndividual &&
    quantity.trim() !== "" &&
    Number.isFinite(numericQuantity) &&
    numericQuantity > (maxQuantity ?? 0);

  function handleAssetChange(assetId: string) {
    setSelectedAssetId(assetId);
    setQuantity("1");
  }

  return (
    <form action={createMaintenanceReport} className="space-y-6">
      <div className="space-y-2">
        <label
          htmlFor="assetId"
          className="block text-sm font-medium text-black"
        >
          Barang Inventaris <span className="text-red-600">*</span>
        </label>

        <select
          id="assetId"
          name="assetId"
          required
          value={selectedAssetId}
          onChange={(event) =>
            handleAssetChange(event.target.value)
          }
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="" disabled>
            Pilih barang inventaris
          </option>

          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.assetCode} - {asset.name} (
              {asset.trackingType === "QUANTITY"
                ? `Tersedia: ${asset.availableQuantity}, Rusak: ${asset.damagedQuantity}`
                : asset.damagedQuantity > 0
                  ? "Sudah tercatat rusak"
                  : "Barang individual"}
              )
            </option>
          ))}
        </select>

        {assets.length === 0 && (
          <p className="text-sm text-amber-700">
            Tidak ada barang inventaris yang tersedia atau
            tercatat rusak untuk dilaporkan.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="quantity"
          className="block text-sm font-medium text-black"
        >
          Jumlah Barang Rusak{" "}
          <span className="text-red-600">*</span>
        </label>

        <input
          id="quantity"
          name="quantity"
          type="number"
          min="1"
          max={maxQuantity}
          step="1"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          readOnly={isIndividual}
          required
          aria-invalid={isQuantityInvalid}
          className={`w-full rounded-lg border px-3 py-2.5 text-sm text-black outline-none focus:ring-2 ${
            isIndividual
              ? "cursor-not-allowed border-gray-300 bg-gray-100 font-semibold"
              : isQuantityInvalid
                ? "border-red-500 bg-white focus:border-red-500 focus:ring-red-100"
                : "border-gray-300 bg-white focus:border-blue-500 focus:ring-blue-100"
          }`}
        />

        {isIndividual ? (
          <p className="text-xs text-blue-700">
            Barang bertipe individual hanya memiliki 1 unit.
            Jumlah otomatis ditetapkan menjadi 1 dan tidak
            dapat diubah.
          </p>
        ) : selectedAsset ? (
          <>
            <p className="text-xs text-gray-500">
              Masukkan jumlah unit yang rusak. Maksimal{" "}
              {maxQuantity} unit berdasarkan stok tersedia dan
              stok rusak.
            </p>

            {isExceedingStock && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <span className="font-bold">!</span>
                <span>
                  Jumlah yang dimasukkan melebihi stok yang
                  tersedia untuk dilaporkan. Maksimal hanya{" "}
                  <strong>{maxQuantity} unit</strong>.
                </span>
              </div>
            )}

            {quantity.trim() !== "" &&
              !isExceedingStock &&
              (
                !Number.isInteger(numericQuantity) ||
                numericQuantity < 1
              ) && (
                <p
                  role="alert"
                  className="text-sm text-red-600"
                >
                  Jumlah harus berupa bilangan bulat minimal 1.
                </p>
              )}
          </>
        ) : (
          <p className="text-xs text-gray-500">
            Pilih barang inventaris terlebih dahulu untuk
            mengisi jumlah barang rusak.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="severity"
          className="block text-sm font-medium text-black"
        >
          Tingkat Kerusakan{" "}
          <span className="text-red-600">*</span>
        </label>

        <select
          id="severity"
          name="severity"
          required
          defaultValue=""
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="" disabled>
            Pilih tingkat kerusakan
          </option>
          <option value="LOW">Rendah</option>
          <option value="MEDIUM">Sedang</option>
          <option value="HIGH">Tinggi</option>
          <option value="CRITICAL">Kritis</option>
        </select>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="description"
          className="block text-sm font-medium text-black"
        >
          Deskripsi Kerusakan{" "}
          <span className="text-red-600">*</span>
        </label>

        <textarea
          id="description"
          name="description"
          rows={5}
          minLength={5}
          maxLength={5000}
          required
          placeholder="Jelaskan kondisi barang, bagian yang rusak, dan gejala kerusakan..."
          className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-black outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-200 pt-5 sm:flex-row">
        <Link
          href="/dashboard/maintenance"
          className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 transition hover:bg-gray-100"
        >
          Batal
        </Link>

        <button
          type="submit"
          disabled={
            assets.length === 0 ||
            !selectedAsset ||
            isQuantityInvalid
          }
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Simpan Laporan
        </button>
      </div>
    </form>
  );
}


"use client";

import { useState } from "react";
import Link from "next/link";
import { createMaintenanceReport } from "../actions";

type AssetOption = {
  id: string;
  assetCode: string;
  name: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  stockLocations: {
    id: string;
    roomId: string | null;
    availableQuantity: number;
    damagedQuantity: number;
    room: {
      name: string;
      building: {
        name: string;
      };
    } | null;
  }[];
};

type MaintenanceCreateFormProps = {
  assets: AssetOption[];
};

export default function MaintenanceCreateForm({
  assets,
}: MaintenanceCreateFormProps) {
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [quantity, setQuantity] = useState("1");

  const selectedAsset = assets.find(
    (asset) => asset.id === selectedAssetId
  );

  const selectedLocation = selectedAsset?.stockLocations.find(
    (location) => location.id === selectedLocationId
  );

  const isIndividual =
    selectedAsset?.trackingType === "INDIVIDUAL";

  const maxQuantity = selectedLocation
    ? selectedLocation.availableQuantity +
      selectedLocation.damagedQuantity
    : undefined;

  const numericQuantity = Number(quantity);

  const isQuantityInvalid =
    !!selectedAsset &&
    !!selectedLocation &&
    !isIndividual &&
    (
      quantity.trim() === "" ||
      !Number.isInteger(numericQuantity) ||
      numericQuantity < 1 ||
      numericQuantity > (maxQuantity ?? 0)
    );

  const isExceedingStock =
    !!selectedLocation &&
    !isIndividual &&
    quantity.trim() !== "" &&
    Number.isFinite(numericQuantity) &&
    numericQuantity > (maxQuantity ?? 0);

  function handleAssetChange(assetId: string) {
    setSelectedAssetId(assetId);
    setSelectedLocationId("");
    setQuantity("1");
  }

  function handleLocationChange(locationId: string) {
    setSelectedLocationId(locationId);
    setQuantity("1");
  }

  function getLocationLabel(
    location: AssetOption["stockLocations"][number]
  ) {
    if (!location.room) {
      return "Belum ditempatkan (Stok tanpa lokasi)";
    }

    return `${location.room.building.name} - ${location.room.name}`;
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
              {asset.assetCode} - {asset.name}
            </option>
          ))}
        </select>

        {assets.length === 0 && (
          <p className="text-sm text-amber-700">
            Tidak ada stok barang yang tersedia atau tercatat rusak
            untuk dilaporkan pada unit Anda.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="stockLocationId"
          className="block text-sm font-medium text-black"
        >
          Lokasi Barang <span className="text-red-600">*</span>
        </label>

        <select
          id="stockLocationId"
          name="stockLocationId"
          required
          value={selectedLocationId}
          onChange={(event) =>
            handleLocationChange(event.target.value)
          }
          disabled={!selectedAsset}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-100"
        >
          <option value="" disabled>
            {selectedAsset
              ? "Pilih lokasi barang"
              : "Pilih barang inventaris terlebih dahulu"}
          </option>

          {selectedAsset?.stockLocations.map((location) => (
            <option key={location.id} value={location.id}>
              {getLocationLabel(location)} — Tersedia:{" "}
              {location.availableQuantity}, Rusak:{" "}
              {location.damagedQuantity}
            </option>
          ))}
        </select>

        {selectedAsset &&
          selectedAsset.stockLocations.length === 0 && (
            <p className="text-sm text-amber-700">
              Tidak ada lokasi stok yang dapat digunakan untuk
              membuat laporan kerusakan.
            </p>
          )}

        {selectedLocation && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
            <p className="font-medium">
              {getLocationLabel(selectedLocation)}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-blue-600">
                  Stok tersedia
                </p>
                <p className="font-semibold">
                  {selectedLocation.availableQuantity} unit
                </p>
              </div>
              <div>
                <p className="text-xs text-blue-600">
                  Stok tercatat rusak
                </p>
                <p className="font-semibold">
                  {selectedLocation.damagedQuantity} unit
                </p>
              </div>
            </div>
          </div>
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
          disabled={!selectedLocation}
          aria-invalid={isQuantityInvalid}
          className={`w-full rounded-lg border px-3 py-2.5 text-sm text-black outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-gray-100 ${
            isIndividual
              ? "cursor-not-allowed border-gray-300 bg-gray-100 font-semibold"
              : isQuantityInvalid
                ? "border-red-500 bg-white focus:border-red-500 focus:ring-red-100"
                : "border-gray-300 bg-white focus:border-blue-500 focus:ring-blue-100"
          }`}
        />

        {isIndividual && selectedLocation ? (
          <p className="text-xs text-blue-700">
            Barang bertipe individual hanya memiliki 1 unit.
            Jumlah otomatis ditetapkan menjadi 1 dan tidak dapat
            diubah.
          </p>
        ) : selectedLocation ? (
          <>
            <p className="text-xs text-gray-500">
              Masukkan jumlah unit yang rusak. Maksimal{" "}
              <strong>{maxQuantity} unit</strong> berdasarkan stok
              tersedia dan stok rusak di lokasi yang dipilih.
            </p>

            {isExceedingStock && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <span className="font-bold">!</span>
                <span>
                  Jumlah yang dimasukkan melebihi stok di lokasi
                  tersebut. Maksimal hanya{" "}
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
            Pilih barang dan lokasi terlebih dahulu untuk mengisi
            jumlah barang rusak.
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
            !selectedLocation ||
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

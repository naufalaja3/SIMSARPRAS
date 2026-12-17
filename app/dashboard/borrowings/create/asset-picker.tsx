
"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Package,
  CheckCircle2,
  Minus,
  Plus,
  Boxes,
} from "lucide-react";

type AssetOption = {
  id: string;
  name: string;
  assetCode: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  condition: string;
  quantity: number;
  availableQuantity: number;
  category: {
    name: string;
  } | null;
};

type AssetPickerProps = {
  assets: AssetOption[];
};

const conditionLabels: Record<string, string> = {
  GOOD: "Baik",
  MINOR_DAMAGE: "Rusak Ringan",
  MAJOR_DAMAGE: "Rusak Berat",
};

export default function AssetPicker({ assets }: AssetPickerProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");

  const filteredAssets = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) {
      return assets;
    }

    return assets.filter((asset) => {
      return (
        asset.name.toLowerCase().includes(keyword) ||
        asset.assetCode.toLowerCase().includes(keyword) ||
        asset.category?.name.toLowerCase().includes(keyword)
      );
    });
  }, [assets, search]);

  const selectedUnitCount = useMemo(() => {
    return selectedIds.reduce((total, id) => {
      const asset = assets.find((item) => item.id === id);

      if (!asset) {
        return total;
      }

      if (asset.trackingType === "INDIVIDUAL") {
        return total + 1;
      }

      return total + (quantities[id] ?? 1);
    }, 0);
  }, [assets, quantities, selectedIds]);

  function toggleAsset(asset: AssetOption) {
    const isSelected = selectedIds.includes(asset.id);

    if (isSelected) {
      setSelectedIds((current) =>
        current.filter((id) => id !== asset.id),
      );

      setQuantities((current) => {
        const next = { ...current };
        delete next[asset.id];
        return next;
      });

      return;
    }

    setSelectedIds((current) => [...current, asset.id]);

    setQuantities((current) => ({
      ...current,
      [asset.id]: 1,
    }));
  }

  function updateQuantity(asset: AssetOption, value: number) {
    const safeValue = Math.max(
      1,
      Math.min(
        asset.availableQuantity,
        Number.isFinite(value) ? Math.floor(value) : 1,
      ),
    );

    setQuantities((current) => ({
      ...current,
      [asset.id]: safeValue,
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">
            Pilih Barang
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Pilih satu atau beberapa jenis barang yang akan dipinjam.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">
            {selectedIds.length} jenis dipilih
          </div>

          <div className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700">
            {selectedUnitCount} unit
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama, kode, atau kategori barang..."
          className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div className="max-h-[480px] space-y-3 overflow-y-auto rounded-lg border border-gray-200 p-3">
        {filteredAssets.length === 0 ? (
          <div className="py-10 text-center">
            <Package className="mx-auto h-8 w-8 text-gray-400" />

            <p className="mt-2 text-sm font-medium text-gray-700">
              {assets.length === 0
                ? "Belum ada barang yang tersedia untuk dipinjam."
                : "Barang tidak ditemukan."}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {assets.length === 0
                ? "Pastikan barang sudah memiliki stok tersedia dan penempatan yang sesuai."
                : "Coba gunakan kata kunci pencarian yang berbeda."}
            </p>
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const selected = selectedIds.includes(asset.id);
            const selectedQuantity = quantities[asset.id] ?? 1;
            const isQuantityAsset =
              asset.trackingType === "QUANTITY";

            return (
              <div
                key={asset.id}
                className={`rounded-lg border p-3 transition ${
                  selected
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    id={`asset-${asset.id}`}
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleAsset(asset)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />

                  <label
                    htmlFor={`asset-${asset.id}`}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">
                        {asset.name}
                      </span>

                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-blue-600" />
                      )}
                    </div>

                    <p className="mt-1 text-xs text-gray-500">
                      {asset.assetCode}
                      {" · "}
                      {asset.category?.name ?? "Tanpa kategori"}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {isQuantityAsset ? (
                        <span className="rounded-md bg-green-100 px-2 py-1 text-green-700">
                          Stok yang dipinjam: kondisi baik
                        </span>
                      ) : (
                        <span className="rounded-md bg-gray-100 px-2 py-1 text-gray-600">
                          Kondisi:{" "}
                          {conditionLabels[asset.condition] ??
                            asset.condition}
                        </span>
                      )}

                      <span className="rounded-md bg-green-100 px-2 py-1 font-medium text-green-700">
                        Tersedia: {asset.availableQuantity} unit
                      </span>

                      <span className="rounded-md bg-gray-100 px-2 py-1 text-gray-600">
                        {isQuantityAsset
                          ? "Barang berdasarkan jumlah"
                          : "Barang individual"}
                      </span>
                    </div>
                  </label>
                </div>

                {selected && isQuantityAsset && (
                  <div className="mt-3 flex flex-col gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <Boxes className="h-4 w-4 text-blue-600" />
                      <label htmlFor={`quantity-${asset.id}`}>
                        Jumlah yang dipinjam
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            asset,
                            selectedQuantity - 1,
                          )
                        }
                        disabled={selectedQuantity <= 1}
                        aria-label={`Kurangi jumlah ${asset.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <input
                        id={`quantity-${asset.id}`}
                        type="number"
                        min={1}
                        max={asset.availableQuantity}
                        value={selectedQuantity}
                        onChange={(event) =>
                          updateQuantity(
                            asset,
                            Number(event.target.value),
                          )
                        }
                        className="h-9 w-20 rounded-lg border border-gray-300 bg-white px-2 text-center text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            asset,
                            selectedQuantity + 1,
                          )
                        }
                        disabled={
                          selectedQuantity >= asset.availableQuantity
                        }
                        aria-label={`Tambah jumlah ${asset.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>

                      <span className="text-xs text-gray-500">
                        Maks. {asset.availableQuantity}
                      </span>
                    </div>
                  </div>
                )}

                {selected && !isQuantityAsset && (
                  <div className="mt-3 flex items-center gap-2 border-t border-blue-100 pt-3 text-sm text-blue-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Jumlah peminjaman: 1 unit
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Data yang dibaca oleh server action */}
      {selectedIds.map((id) => {
        const asset = assets.find((item) => item.id === id);

        if (!asset) {
          return null;
        }

        const quantity =
          asset.trackingType === "INDIVIDUAL"
            ? 1
            : quantities[id] ?? 1;

        return (
          <div key={id}>
            <input
              type="hidden"
              name="assetIds"
              value={id}
            />

            <input
              type="hidden"
              name={`quantity_${id}`}
              value={quantity}
            />
          </div>
        );
      })}

      <p className="text-xs leading-relaxed text-gray-500">
        Barang individual hanya dapat dipinjam satu unit per aset.
        Untuk barang berdasarkan jumlah, tentukan jumlah unit yang
        dibutuhkan. Peminjaman hanya menggunakan stok dalam kondisi
        baik. Stok akan diperbarui setelah transaksi berhasil disimpan.
      </p>
    </div>
  );
}

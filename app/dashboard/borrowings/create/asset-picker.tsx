
"use client";

import { useMemo, useState } from "react";
import { Search, Package, CheckCircle2 } from "lucide-react";

type AssetOption = {
  id: string;
  name: string;
  assetCode: string;
  condition: string;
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
  const [search, setSearch] = useState("");

  const filteredAssets = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return assets;

    return assets.filter((asset) => {
      return (
        asset.name.toLowerCase().includes(keyword) ||
        asset.assetCode.toLowerCase().includes(keyword) ||
        asset.category?.name.toLowerCase().includes(keyword)
      );
    });
  }, [assets, search]);

  function toggleAsset(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">
            Pilih Barang
          </h3>
          <p className="text-sm text-gray-500">
            Pilih satu atau beberapa barang yang ingin dipinjam.
          </p>
        </div>

        <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">
          {selectedIds.length} barang dipilih
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama atau kode barang..."
          className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-lg border border-gray-200 p-3">
        {filteredAssets.length === 0 ? (
          <div className="py-10 text-center">
            <Package className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-2 text-sm text-gray-500">
              {assets.length === 0
                ? "Belum ada barang yang tersedia untuk dipinjam."
                : "Barang tidak ditemukan."}
            </p>
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const selected = selectedIds.includes(asset.id);

            return (
              <label
                key={asset.id}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                  selected
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleAsset(asset.id)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {asset.name}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {asset.assetCode}
                    {" · "}
                    {asset.category?.name ?? "Tanpa kategori"}
                  </p>
                  <p className="mt-1 text-xs text-gray-600">
                    Kondisi: {conditionLabels[asset.condition] ?? asset.condition}
                  </p>
                </div>

                {selected && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600" />
                )}
              </label>
            );
          })
        )}
      </div>

      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="assetIds" value={id} />
      ))}

      <p className="text-xs text-gray-500">
        Pastikan barang yang dipilih sesuai dengan kebutuhan peminjaman.
      </p>
    </div>
  );
}


import { Suspense } from "react";
import RestoreDamagedStockForm from "./restore-damaged-stock-form";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Pencil,
  Package,
  MapPin,
  CalendarDays,
  ClipboardList,
  Boxes,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  requireAssetOwnership,
} from "@/src/lib/asset-access";

type AssetDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function AssetDetailContent({
  params,
}: AssetDetailPageProps) {
  await connection();

  const user = await requireAssetUser();
  const { id } = await params;

  // Pastikan aset berada dalam kewenangan pengguna
  await requireAssetOwnership(id, user.role);

  const asset = await prisma.asset.findUnique({
    where: {
      id,
    },
    include: {
      category: true,
      creator: {
        select: {
          name: true,
          username: true,
        },
      },
      placements: {
        orderBy: {
          startDate: "desc",
        },
        include: {
          room: {
            include: {
              building: true,
            },
          },
          assigner: {
            select: {
              name: true,
              username: true,
            },
          },
        },
      },
    },
  });

  if (!asset) {
    notFound();
  }

  const conditionLabels: Record<string, string> = {
    GOOD: "Baik",
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
  };

  const conditionColors: Record<string, string> = {
    GOOD: "bg-green-50 text-green-700",
    MINOR_DAMAGE: "bg-yellow-50 text-yellow-700",
    MAJOR_DAMAGE: "bg-red-50 text-red-700",
  };

  const statusLabels: Record<string, string> = {
    AVAILABLE: "Tersedia",
    BORROWED: "Dipinjam",
    MAINTENANCE: "Pemeliharaan",
    DISPOSED: "Dihapus",
  };

  const statusColors: Record<string, string> = {
    AVAILABLE: "bg-green-50 text-green-700",
    BORROWED: "bg-blue-50 text-blue-700",
    MAINTENANCE: "bg-yellow-50 text-yellow-700",
    DISPOSED: "bg-red-50 text-red-700",
  };

  const currentPlacement = asset.placements.find(
    (placement) => placement.endDate === null
  );

  const formatDate = (date: Date | null) => {
    if (!date) return "-";

    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(date);
  };

  const formatCurrency = (
    value: { toString(): string } | null
  ) => {
    if (value === null) return "-";

    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(value.toString()));
  };

  const creatorName =
    asset.creator.name || asset.creator.username;

  const isQuantityAsset = asset.trackingType === "QUANTITY";

  const stockItems = [
    {
      label: "Total Stok",
      value: asset.quantity,
      description: "Jumlah seluruh barang",
      color: "text-gray-900",
      background: "bg-gray-50",
    },
    {
      label: "Stok Tersedia",
      value: asset.availableQuantity,
      description: "Siap digunakan atau dipinjam",
      color: "text-green-700",
      background: "bg-green-50",
    },
    {
      label: "Sedang Dipinjam",
      value: asset.borrowedQuantity,
      description: "Barang yang belum dikembalikan",
      color: "text-blue-700",
      background: "bg-blue-50",
    },
    {
      label: "Rusak",
      value: asset.damagedQuantity,
      description: "Barang dalam kondisi rusak",
      color: "text-red-700",
      background: "bg-red-50",
    },
    {
      label: "Pemeliharaan",
      value: asset.maintenanceQuantity,
      description: "Barang dalam proses pemeliharaan",
      color: "text-yellow-700",
      background: "bg-yellow-50",
    },
    {
      label: "Dihapus",
      value: asset.disposedQuantity,
      description: "Barang yang sudah dihapus dari stok",
      color: "text-gray-600",
      background: "bg-gray-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/assets"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Kembali ke Data Inventaris
          </Link>

          <h1 className="text-2xl font-bold text-gray-900">
            Detail Inventaris
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Informasi lengkap barang inventaris sekolah.
          </p>
        </div>

        <Link
          href={`/dashboard/assets/${asset.id}/edit`}
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Pencil size={17} />
          Edit Barang
        </Link>
      </div>

      {/* INFORMASI UTAMA DAN FOTO BARANG */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="flex h-48 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 sm:w-64">
            {asset.photoUrl ? (
              <Image
                src={asset.photoUrl}
                alt={`Foto ${asset.name}`}
                width={500}
                height={400}
                className="h-full w-full object-contain"
                unoptimized
              />
            ) : (
              <div className="flex flex-col items-center text-gray-400">
                <Package size={48} />
                <span className="mt-2 text-xs">
                  Foto belum tersedia
                </span>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">
                {asset.name}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  conditionColors[asset.condition]
                }`}
              >
                {conditionLabels[asset.condition]}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  statusColors[asset.status]
                }`}
              >
                {statusLabels[asset.status]}
              </span>
            </div>

            <p className="mt-2 font-mono text-sm font-semibold text-blue-600">
              {asset.assetCode}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Kategori: {asset.category.name} ({asset.category.code})
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Tipe Pelacakan:{" "}
              {isQuantityAsset
                ? "Berdasarkan Jumlah"
                : "Per Barang"}
            </p>
          </div>
        </div>
      </div>

      {/* INFORMASI STOK BARANG QUANTITY */}
      {isQuantityAsset && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
            <Boxes size={20} className="text-blue-600" />
            <div>
              <h2 className="font-semibold text-gray-900">
                Informasi Stok Barang
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Rincian jumlah dan kondisi stok inventaris.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {asset.damagedQuantity > 0 && (
              <div className="border-t border-gray-100 p-5">
                <RestoreDamagedStockForm
                  assetId={asset.id}
                  damagedQuantity={asset.damagedQuantity}
                />
              </div>
            )}
            {stockItems.map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border border-gray-100 p-4 ${item.background}`}
              >
                <p className="text-sm font-medium text-gray-600">
                  {item.label}
                </p>

                <p
                  className={`mt-2 text-3xl font-bold tabular-nums ${item.color}`}
                >
                  {item.value.toLocaleString("id-ID")}
                  <span className="ml-1 text-sm font-medium">
                    unit
                  </span>
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 bg-gray-50 px-5 py-3">
            <p className="text-xs text-gray-500">
              Total stok merupakan keseluruhan barang, termasuk
              barang tersedia, dipinjam, rusak, pemeliharaan, dan
              yang sudah dihapus.
            </p>
          </div>
        </div>
      )}

      {/* INFORMASI BARANG DAN PEROLEHAN */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
            <Package size={19} className="text-blue-600" />
            <h2 className="font-semibold text-gray-900">
              Informasi Barang
            </h2>
          </div>

          <div className="divide-y divide-gray-100 px-5">
            {[
              ["Nama Barang", asset.name],
              ["Kode Barang", asset.assetCode],
              ["Kategori", asset.category.name],
              ["Merek", asset.brand],
              ["Model", asset.model],
              ["Nomor Seri", asset.serialNumber],
              ["Kondisi", conditionLabels[asset.condition]],
              ["Status", statusLabels[asset.status]],
              [
                "Tipe Pelacakan",
                isQuantityAsset
                  ? "Berdasarkan Jumlah"
                  : "Per Barang",
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4"
              >
                <span className="text-sm text-gray-500">
                  {label}
                </span>

                <span className="break-words text-sm font-medium text-gray-900 sm:text-right">
                  {value || "-"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
            <CalendarDays size={19} className="text-blue-600" />
            <h2 className="font-semibold text-gray-900">
              Informasi Perolehan
            </h2>
          </div>

          <div className="divide-y divide-gray-100 px-5">
            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-sm text-gray-500">
                Tanggal Perolehan
              </span>
              <span className="text-sm font-medium text-gray-900">
                {formatDate(asset.acquisitionDate)}
              </span>
            </div>

            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-sm text-gray-500">
                Sumber Perolehan
              </span>
              <span className="text-sm font-medium text-gray-900">
                {asset.acquisitionSource || "-"}
              </span>
            </div>

            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-sm text-gray-500">
                Biaya Perolehan
              </span>
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(asset.acquisitionCost)}
              </span>
            </div>

            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-sm text-gray-500">
                Dibuat Oleh
              </span>
              <span className="text-sm font-medium text-gray-900">
                {creatorName}
              </span>
            </div>

            <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-sm text-gray-500">
                Tanggal Dibuat
              </span>
              <span className="text-sm font-medium text-gray-900">
                {formatDate(asset.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* DESKRIPSI */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">
          Deskripsi Barang
        </h2>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600">
          {asset.description || "Tidak ada deskripsi barang."}
        </p>
      </div>

      {/* LOKASI SAAT INI */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
          <MapPin size={19} className="text-blue-600" />
          <h2 className="font-semibold text-gray-900">
            Lokasi Penempatan Saat Ini
          </h2>
        </div>

        <div className="p-5">
          {currentPlacement ? (
            <div className="space-y-2">
              <p className="font-semibold text-gray-900">
                {currentPlacement.room.building.name}
              </p>

              <p className="text-sm text-gray-600">
                Ruangan: {currentPlacement.room.name}
              </p>

              <p className="text-sm text-gray-500">
                Mulai ditempatkan:{" "}
                {formatDate(currentPlacement.startDate)}
              </p>

              <p className="text-sm text-gray-500">
                Petugas:{" "}
                {currentPlacement.assigner.name ||
                  currentPlacement.assigner.username}
              </p>

              {currentPlacement.notes && (
                <p className="text-sm text-gray-600">
                  Catatan: {currentPlacement.notes}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              Barang ini belum memiliki lokasi penempatan aktif.
            </p>
          )}
        </div>
      </div>

      {/* RIWAYAT PENEMPATAN */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
          <ClipboardList size={19} className="text-blue-600" />
          <div>
            <h2 className="font-semibold text-gray-900">
              Riwayat Penempatan
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Daftar perubahan lokasi barang.
            </p>
          </div>
        </div>

        {asset.placements.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-gray-500">
            Belum ada riwayat penempatan barang.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-4">No.</th>
                  <th className="px-5 py-4">Gedung</th>
                  <th className="px-5 py-4">Ruangan</th>
                  <th className="px-5 py-4">Tanggal Mulai</th>
                  <th className="px-5 py-4">Tanggal Selesai</th>
                  <th className="px-5 py-4">Petugas</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {asset.placements.map((placement, index) => (
                  <tr key={placement.id}>
                    <td className="px-5 py-4 text-gray-500">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {placement.room.building.name}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {placement.room.name}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {formatDate(placement.startDate)}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {placement.endDate
                        ? formatDate(placement.endDate)
                        : "Masih aktif"}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {placement.assigner.name ||
                        placement.assigner.username}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssetDetailPage({
  params,
}: AssetDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat detail inventaris...
        </div>
      }
    >
      <AssetDetailContent params={params} />
    </Suspense>
  );
}

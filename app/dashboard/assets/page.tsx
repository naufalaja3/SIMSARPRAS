import DisposeAssetDialog from "./dispose-asset-dialog";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Package,
  Eye,
  Pencil,
  ImageIcon,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

type RoomsManagementUnit = "LABORATORIUM" | "TU";

type AssetsPageProps = {
  searchParams: Promise<{
    search?: string;
    category?: string;
    condition?: string;
    status?: string;
  }>;
};

const allowedConditions = [
  "GOOD",
  "MINOR_DAMAGE",
  "MAJOR_DAMAGE",
];

const allowedStatuses = [
  "AVAILABLE",
  "BORROWED",
  "MAINTENANCE",
  "DISPOSED",
];

async function AssetsContent({ searchParams }: AssetsPageProps) {
  await connection();

  // Validasi akun dan role dari database
  const currentUser = await requireAssetUser();

  // Wakasek: semua aset
  // Kepala Lab: aset di ruangan Laboratorium
  // Kepala TU: aset di ruangan TU
  const assetScope = getAssetScopeWhere(currentUser.role);

  const managedUnit: RoomsManagementUnit | null =
    currentUser.role === "KEPALA_LAB"
      ? "LABORATORIUM"
      : currentUser.role === "KEPALA_TU"
        ? "TU"
        : null;

  const params = await searchParams;

  const search = params.search?.trim() ?? "";
  const categoryId = params.category ?? "";
  const condition = params.condition ?? "";
  const status = params.status ?? "";

  const validCondition = allowedConditions.includes(condition)
    ? condition
    : "";

  const validStatus = allowedStatuses.includes(status)
    ? status
    : "";

  // Filter utama inventaris
  const assetWhere = {
    ...assetScope,

    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { assetCode: { contains: search } },
            { brand: { contains: search } },
            { model: { contains: search } },
            { serialNumber: { contains: search } },
          ],
        }
      : {}),

    ...(categoryId ? { categoryId } : {}),

    ...(validCondition
      ? {
          condition: validCondition as
            | "GOOD"
            | "MINOR_DAMAGE"
            | "MAJOR_DAMAGE",
        }
      : {}),

    ...(validStatus
      ? {
          status: validStatus as
            | "AVAILABLE"
            | "BORROWED"
            | "MAINTENANCE"
            | "DISPOSED",
        }
      : {}),
  };

  // Mengambil data inventaris dan statistik
  const [
    assets,
    totalAssets,
    availableAssets,
    borrowedAssets,
    maintenanceAssets,
    categories,
  ] = await Promise.all([
    prisma.asset.findMany({
      where: assetWhere,

      orderBy: {
        createdAt: "desc",
      },

      include: {
        category: {
          select: {
            name: true,
            code: true,
          },
        },

        placements: {
          where: {
            endDate: null,
            ...(managedUnit
              ? {
                  room: {
                    managementUnit: managedUnit,
                  },
                }
              : {}),
          },
          include: {
            room: {
              include: {
                building: true,
              },
            },
          },
          take: 1,
        },
      },
    }),

    prisma.asset.count({
      where: assetScope,
    }),

    prisma.asset.count({
      where: {
        ...assetScope,
        status: "AVAILABLE",
      },
    }),

    prisma.asset.count({
      where: {
        ...assetScope,
        status: "BORROWED",
      },
    }),

    prisma.asset.count({
      where: {
        ...assetScope,
        status: "MAINTENANCE",
      },
    }),

    // Kepala Lab dan Kepala TU hanya melihat kategori
    // yang memiliki aset dalam unit pengelolaannya.
    prisma.category.findMany({
      where: managedUnit
        ? {
            assets: {
              some: assetScope,
            },
          }
        : undefined,
      orderBy: {
        name: "asc",
      },
      select: {
        id: true,
        name: true,
      },
    }),
  ]);

  const conditionLabels: Record<string, string> = {
    GOOD: "Baik",
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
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

  const conditionColors: Record<string, string> = {
    GOOD: "bg-green-50 text-green-700",
    MINOR_DAMAGE: "bg-yellow-50 text-yellow-700",
    MAJOR_DAMAGE: "bg-red-50 text-red-700",
  };

  const hasFilters = Boolean(
    search || categoryId || validCondition || validStatus
  );

  const selectedCategory = categories.find(
    (category) => category.id === categoryId
  );

  const roleDescriptions: Record<string, string> = {
    WAKASEK_SARPRAS: "Kelola seluruh inventaris barang sekolah.",
    KEPALA_LAB: "Menampilkan inventaris seluruh laboratorium.",
    KEPALA_TU: "Menampilkan inventaris unit Tata Usaha.",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Data Inventaris Barang
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {roleDescriptions[currentUser.role]}
          </p>
        </div>

        <Link
          href="/dashboard/assets/create"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Tambah Barang
        </Link>
      </div>

      {/* Statistik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Package size={24} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Total Barang
              </p>

              <p className="text-2xl font-bold text-gray-900">
                {totalAssets}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">
            Barang Tersedia
          </p>

          <p className="mt-2 text-2xl font-bold text-green-600">
            {availableAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">
            Sedang Dipinjam
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-600">
            {borrowedAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">
            Pemeliharaan
          </p>

          <p className="mt-2 text-2xl font-bold text-yellow-600">
            {maintenanceAssets}
          </p>
        </div>
      </div>

      {/* Daftar Inventaris */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Daftar Inventaris
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Barang yang dapat diakses berdasarkan unit pengelolaan.
          </p>

          {/* Search dan Filter */}
          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <form
              action="/dashboard/assets"
              method="GET"
              className="flex flex-col gap-3 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  name="search"
                  defaultValue={search}
                  placeholder="Cari nama, kode, merek, model, atau nomor seri..."
                  className="h-[52px] w-full rounded-xl border border-gray-300 bg-white px-5 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="w-full lg:w-[160px]">
                <select
                  name="category"
                  defaultValue={categoryId}
                  aria-label="Filter kategori"
                  className="h-[52px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Kategori</option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full lg:w-[145px]">
                <select
                  name="condition"
                  defaultValue={validCondition}
                  aria-label="Filter kondisi"
                  className="h-[52px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Kondisi</option>
                  <option value="GOOD">Baik</option>
                  <option value="MINOR_DAMAGE">Rusak Ringan</option>
                  <option value="MAJOR_DAMAGE">Rusak Berat</option>
                </select>
              </div>

              <div className="w-full lg:w-[145px]">
                <select
                  name="status"
                  defaultValue={validStatus}
                  aria-label="Filter status"
                  className="h-[52px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Status</option>
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="BORROWED">Dipinjam</option>
                  <option value="MAINTENANCE">Pemeliharaan</option>
                  <option value="DISPOSED">Dihapus</option>
                </select>
              </div>

              <button
                type="submit"
                className="h-[52px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Cari
              </button>

              <Link
                href="/dashboard/assets"
                className="flex h-[52px] items-center justify-center rounded-xl border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Reset
              </Link>
            </form>
          </div>

          {/* Informasi Hasil */}
          {hasFilters && (
            <div className="mt-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
              Menampilkan{" "}
              <strong>{assets.length}</strong> barang dari{" "}
              <strong>{totalAssets}</strong> total inventaris.

              {search && (
                <span>
                  {" "}Kata kunci: <strong>{search}</strong>.
                </span>
              )}

              {selectedCategory && (
                <span>
                  {" "}Kategori: <strong>{selectedCategory.name}</strong>.
                </span>
              )}

              {validCondition && (
                <span>
                  {" "}Kondisi:{" "}
                  <strong>{conditionLabels[validCondition]}</strong>.
                </span>
              )}

              {validStatus && (
                <span>
                  {" "}Status:{" "}
                  <strong>{statusLabels[validStatus]}</strong>.
                </span>
              )}
            </div>
          )}
        </div>

        {/* Tabel Inventaris */}
        <div className="overflow-x-auto">
          <table className="w-full text-center text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4 text-center">No.</th>
                <th className="px-5 py-4 text-center">Foto</th>
                <th className="px-5 py-4 text-center">Kode Barang</th>
                <th className="px-5 py-4 text-center">Nama Barang</th>
                <th className="px-5 py-4 text-center">Kategori</th>
                <th className="px-5 py-4 text-center">Lokasi</th>
                <th className="px-5 py-4 text-center">Kondisi</th>
                <th className="px-5 py-4 text-center">Status</th>
                <th className="px-5 py-4 text-center">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {assets.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-gray-500"
                  >
                    {hasFilters
                      ? "Tidak ada barang yang sesuai dengan pencarian atau filter."
                      : "Belum ada data inventaris barang."}
                  </td>
                </tr>
              ) : (
                assets.map((asset, index) => {
                  const placement = asset.placements[0];

                  const location = placement
                    ? `${placement.room.building.name} - ${placement.room.name}`
                    : "Belum ditempatkan";

                  return (
                    <tr
                      key={asset.id}
                      className="transition hover:bg-gray-50"
                    >
                      <td className="px-5 py-4 text-center text-gray-500">
                        {index + 1}
                      </td>

                      <td className="px-5 py-4">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                          {asset.photoUrl ? (
                            <Image
                              src={asset.photoUrl}
                              alt={`Foto ${asset.name}`}
                              width={100}
                              height={100}
                              className="h-full w-full object-cover"
                              unoptimized
                            />
                          ) : (
                            <ImageIcon
                              size={22}
                              className="text-gray-400"
                            />
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700">
                          {asset.assetCode}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-900">
                        {asset.name}

                        {asset.brand && (
                          <p className="mt-1 text-xs text-gray-500">
                            {asset.brand}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {asset.category.name}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {location}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-semibold ${
                            conditionColors[asset.condition]
                          }`}
                        >
                          {conditionLabels[asset.condition]}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            statusColors[asset.status]
                          }`}
                        >
                          {statusLabels[asset.status]}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <Link
                            href={`/dashboard/assets/${asset.id}`}
                            className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
                          >
                            <Eye size={14} />
                            Detail
                          </Link>

                          <Link
                            href={`/dashboard/assets/${asset.id}/edit`}
                            className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                          >
                            <Pencil size={14} />
                            Edit
                          </Link>

                          <DisposeAssetDialog
                            assetId={asset.id}
                            assetCode={asset.assetCode}
                            assetName={asset.name}
                            trackingType={asset.trackingType}
                            availableQuantity={asset.availableQuantity}
                            damagedQuantity={asset.damagedQuantity}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AssetsPage(props: AssetsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat data inventaris...
        </div>
      }
    >
      <AssetsContent searchParams={props.searchParams} />
    </Suspense>
  );
}

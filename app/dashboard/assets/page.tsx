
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
  Search,
  RotateCcw,
  SlidersHorizontal,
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
    condition?: string;
    status?: string;
    building?: string;
    room?: string;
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
];

async function AssetsContent({ searchParams }: AssetsPageProps) {
  await connection();

  const currentUser = await requireAssetUser();
  const assetScope = getAssetScopeWhere(currentUser.role);

  const managedUnit: RoomsManagementUnit | null =
    currentUser.role === "KEPALA_LAB"
      ? "LABORATORIUM"
      : currentUser.role === "KEPALA_TU"
        ? "TU"
        : null;

  const params = await searchParams;

  const search = params.search?.trim() ?? "";
  const condition = params.condition ?? "";
  const status = params.status ?? "";
  const requestedBuildingId = params.building ?? "";
  const requestedRoomId = params.room ?? "";

  const validCondition = allowedConditions.includes(condition)
    ? condition
    : "";

  const validStatus = allowedStatuses.includes(status)
    ? status
    : "";

  const buildings = await prisma.building.findMany({
    where: managedUnit
      ? {
          rooms: {
            some: {
              managementUnit: managedUnit,
            },
          },
        }
      : {},
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
    },
  });

  const validBuildingId = buildings.some(
    (building) => building.id === requestedBuildingId,
  )
    ? requestedBuildingId
    : "";

  const rooms = await prisma.room.findMany({
    where: {
      ...(validBuildingId
        ? {
            buildingId: validBuildingId,
          }
        : {}),
      ...(managedUnit
        ? {
            managementUnit: managedUnit,
          }
        : {}),
    },
    orderBy: [
      {
        building: {
          name: "asc",
        },
      },
      {
        name: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
      buildingId: true,
    },
  });

  const validRoomId = rooms.some(
    (room) => room.id === requestedRoomId,
  )
    ? requestedRoomId
    : "";

  const locationWhere =
    validBuildingId || validRoomId
      ? {
          placements: {
            some: {
              endDate: null,
              room: {
                is: {
                  ...(validBuildingId
                    ? {
                        buildingId: validBuildingId,
                      }
                    : {}),
                  ...(validRoomId
                    ? {
                        id: validRoomId,
                      }
                    : {}),
                  ...(managedUnit
                    ? {
                        managementUnit: managedUnit,
                      }
                    : {}),
                },
              },
            },
          },
        }
      : {};

  const assetWhere = {
    ...assetScope,
    ...locationWhere,

    status: {
      not: "DISPOSED" as const,
    },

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
            | "MAINTENANCE",
        }
      : {}),
  };

  const [
    assets,
    totalAssets,
    availableAssets,
    borrowedAssets,
    maintenanceAssets,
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
      where: {
        ...assetScope,
        status: { not: "DISPOSED" },
      },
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
  };

  const statusColors: Record<string, string> = {
    AVAILABLE: "bg-green-50 text-green-700",
    BORROWED: "bg-blue-50 text-blue-700",
    MAINTENANCE: "bg-yellow-50 text-yellow-700",
  };

  const conditionColors: Record<string, string> = {
    GOOD: "bg-green-50 text-green-700",
    MINOR_DAMAGE: "bg-yellow-50 text-yellow-700",
    MAJOR_DAMAGE: "bg-red-50 text-red-700",
  };

  const hasFilters = Boolean(
    search ||
      validCondition ||
      validStatus ||
      validBuildingId ||
      validRoomId,
  );

  const selectedBuilding = buildings.find(
    (building) => building.id === validBuildingId,
  );

  const selectedRoom = rooms.find(
    (room) => room.id === validRoomId,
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
              <p className="text-sm text-gray-500">Total Barang</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalAssets}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Barang Tersedia</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {availableAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Sedang Dipinjam</p>
          <p className="mt-2 text-2xl font-bold text-blue-600">
            {borrowedAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Pemeliharaan</p>
          <p className="mt-2 text-2xl font-bold text-yellow-600">
            {maintenanceAssets}
          </p>
        </div>
      </div>

      {/* Daftar Inventaris */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-5">
          <div>
            <h2 className="font-semibold text-gray-900">
              Daftar Inventaris
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Barang yang dapat diakses berdasarkan unit pengelolaan.
            </p>
          </div>

          
          
          {/* Search dan Filter */}
          <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
            <form
              action="/dashboard/assets"
              method="GET"
              className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-6"
            >
              {/* Pencarian */}
              <div className="xl:col-span-2">
                <label
                  htmlFor="asset-search"
                  className="mb-1.5 block text-xs font-semibold text-gray-600"
                >
                  Pencarian
                </label>

                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="asset-search"
                    type="text"
                    name="search"
                    defaultValue={search}
                    placeholder="Cari nama atau kode barang..."
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* Gedung */}
              <div>
                <label
                  htmlFor="asset-building"
                  className="mb-1.5 block text-xs font-semibold text-gray-600"
                >
                  Gedung
                </label>

                <select
                  id="asset-building"
                  name="building"
                  defaultValue={validBuildingId}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Gedung</option>
                  {buildings.map((building) => (
                    <option key={building.id} value={building.id}>
                      {building.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Ruangan */}
              <div>
                <label
                  htmlFor="asset-room"
                  className="mb-1.5 block text-xs font-semibold text-gray-600"
                >
                  Ruangan
                </label>

                <select
                  id="asset-room"
                  name="room"
                  defaultValue={validRoomId}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Ruangan</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Kondisi */}
              <div>
                <label
                  htmlFor="asset-condition"
                  className="mb-1.5 block text-xs font-semibold text-gray-600"
                >
                  Kondisi
                </label>

                <select
                  id="asset-condition"
                  name="condition"
                  defaultValue={validCondition}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Kondisi</option>
                  <option value="GOOD">Baik</option>
                  <option value="MINOR_DAMAGE">Rusak Ringan</option>
                  <option value="MAJOR_DAMAGE">Rusak Berat</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label
                  htmlFor="asset-status"
                  className="mb-1.5 block text-xs font-semibold text-gray-600"
                >
                  Status
                </label>

                <select
                  id="asset-status"
                  name="status"
                  defaultValue={validStatus}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Status</option>
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="BORROWED">Dipinjam</option>
                  <option value="MAINTENANCE">Pemeliharaan</option>
                </select>
              </div>

              {/* Tombol */}
              <div className="flex gap-2 sm:col-span-2 xl:col-span-6 xl:justify-end">
                <Link
                  href="/dashboard/assets"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
                >
                  <RotateCcw size={15} />
                  Reset
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Search size={16} />
                  Cari
                </button>
              </div>
            </form>
          </div>


          {/* Informasi Hasil */}
          {hasFilters && (
            <div className="mt-4 flex flex-col gap-1 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
              <span>
                Menampilkan <strong>{assets.length}</strong> barang
                dari <strong>{totalAssets}</strong> total inventaris.
              </span>

              {search && (
                <span>
                  Pencarian: <strong>{search}</strong>
                </span>
              )}

              {selectedBuilding && (
                <span>
                  Gedung: <strong>{selectedBuilding.name}</strong>
                </span>
              )}

              {selectedRoom && (
                <span>
                  Ruangan: <strong>{selectedRoom.name}</strong>
                </span>
              )}

              {validCondition && (
                <span>
                  Kondisi: <strong>{conditionLabels[validCondition]}</strong>
                </span>
              )}

              {validStatus && (
                <span>
                  Status: <strong>{statusLabels[validStatus]}</strong>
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

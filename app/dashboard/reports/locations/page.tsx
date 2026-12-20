
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  DoorOpen,
  Package,
  Search,
  MapPin,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  Download,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getManagedUnit,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

// ==========================================
// KONFIGURASI
// ==========================================

const PAGE_SIZE = 20;

const MANAGEMENT_UNITS = [
  "UMUM",
  "LABORATORIUM",
  "TU",
] as const;

type ManagementUnit = (typeof MANAGEMENT_UNITS)[number];

type LocationsPageProps = {
  searchParams: Promise<{
    search?: string;
    buildingId?: string;
    unit?: string;
    page?: string;
  }>;
};

// ==========================================
// HELPER
// ==========================================

function getUnitLabel(unit: string) {
  const labels: Record<string, string> = {
    UMUM: "Umum",
    LABORATORIUM: "Laboratorium",
    TU: "Tata Usaha",
  };

  return labels[unit] ?? unit;
}

function getUnitStyle(unit: string) {
  const styles: Record<string, string> = {
    UMUM: "bg-blue-100 text-blue-800",
    LABORATORIUM: "bg-purple-100 text-purple-800",
    TU: "bg-amber-100 text-amber-800",
  };

  return styles[unit] ?? "bg-slate-100 text-slate-700";
}

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function LocationsReportPage(
  props: LocationsPageProps
) {
  return (
    <Suspense fallback={<LocationsReportSkeleton />}>
      <LocationsReportContent {...props} />
    </Suspense>
  );
}

// ==========================================
// KONTEN LAPORAN
// ==========================================

async function LocationsReportContent({
  searchParams,
}: LocationsPageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const managedUnit = getManagedUnit(user.role);
  const assetScope = getAssetScopeWhere(user.role);

  const search = params.search?.trim() ?? "";
  const buildingId = params.buildingId ?? "";

  const selectedUnit = MANAGEMENT_UNITS.includes(
    params.unit as ManagementUnit
  )
    ? (params.unit as ManagementUnit)
    : "";

  const requestedPage = Number(params.page ?? "1");

  const currentPage =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // ==========================================
  // FILTER UNIT
  // ==========================================

  const roomUnitWhere = managedUnit
    ? { managementUnit: managedUnit }
    : selectedUnit
      ? { managementUnit: selectedUnit }
      : {};

  // ==========================================
  // FILTER GEDUNG
  // ==========================================

  const buildingWhere = {
    rooms: {
      some: {
        status: "ACTIVE" as const,
        ...roomUnitWhere,
      },
    },
  };

  // ==========================================
  // FILTER RUANGAN
  // ==========================================

  const roomWhere = {
    status: "ACTIVE" as const,

    ...roomUnitWhere,

    ...(buildingId
      ? {
          buildingId,
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              name: {
                contains: search,
              },
            },
            {
              code: {
                contains: search,
              },
            },
            {
              building: {
                is: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
            {
              building: {
                is: {
                  code: {
                    contains: search,
                  },
                },
              },
            },
            {
              stockLocations: {
                some: {
                  asset: {
                    is: {
                      ...assetScope,
                      OR: [
                        {
                          assetCode: {
                            contains: search,
                          },
                        },
                        {
                          name: {
                            contains: search,
                          },
                        },
                      ],
                    },
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ==========================================
  // AMBIL DATA GEDUNG UNTUK FILTER
  // ==========================================

  const buildings = await prisma.building.findMany({
    where: buildingWhere,

    select: {
      id: true,
      name: true,
      code: true,
    },

    orderBy: {
      name: "asc",
    },
  });

  // ==========================================
  // VALIDASI GEDUNG TERPILIH
  // ==========================================

  const validBuildingId = buildings.some(
    (building) => building.id === buildingId
  )
    ? buildingId
    : "";

  const finalRoomWhere = {
    ...roomWhere,
    ...(validBuildingId
      ? {
          buildingId: validBuildingId,
        }
      : {}),
  };

  // ==========================================
  // STATISTIK BERDASARKAN STOK LOKASI
  // ==========================================

  const [
    totalRecords,
    matchingRooms,
  ] = await Promise.all([
    prisma.room.count({
      where: finalRoomWhere,
    }),

    prisma.room.findMany({
      where: finalRoomWhere,

      select: {
        id: true,
        buildingId: true,

        stockLocations: {
          where: {
            asset: {
              is: assetScope,
            },
          },

          select: {
            assetId: true,
            availableQuantity: true,
            borrowedQuantity: true,
            damagedQuantity: true,
            maintenanceQuantity: true,
            disposedQuantity: true,
          },
        },
      },
    }),
  ]);

  const totalBuildings = new Set(
    matchingRooms.map((room) => room.buildingId)
  ).size;

  const totalRooms = totalRecords;

  const allStockLocations = matchingRooms.flatMap(
    (room) => room.stockLocations
  );

  const totalAssets = new Set(
    allStockLocations.map((location) => location.assetId)
  ).size;

  const totalPlacedQuantity = allStockLocations.reduce(
    (total, location) =>
      total +
      location.availableQuantity +
      location.borrowedQuantity +
      location.damagedQuantity +
      location.maintenanceQuantity +
      location.disposedQuantity,
    0
  );

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  // ==========================================
  // AMBIL DATA RUANGAN
  // ==========================================

  const rooms = await prisma.room.findMany({
    where: finalRoomWhere,

    include: {
      building: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },

      stockLocations: {
        where: {
          asset: {
            is: assetScope,
          },
        },

        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
            },
          },
        },

        orderBy: {
          asset: {
            name: "asc",
          },
        },
      },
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

    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  // ==========================================
  // URL PAGINATION
  // ==========================================

  function getPageUrl(page: number) {
    const query = new URLSearchParams();

    if (search) query.set("search", search);

    if (validBuildingId) {
      query.set("buildingId", validBuildingId);
    }

    if (selectedUnit && !managedUnit) {
      query.set("unit", selectedUnit);
    }

    query.set("page", String(page));

    return `/dashboard/reports/locations?${query.toString()}`;
  }

  // ==========================================
  // URL EXPORT
  // ==========================================

  function getExportUrl(format: "xlsx" | "pdf") {
    const query = new URLSearchParams();

    query.set("format", format);

    if (search) {
      query.set("search", search);
    }

    if (validBuildingId) {
      query.set("buildingId", validBuildingId);
    }

    if (selectedUnit && !managedUnit) {
      query.set("unit", selectedUnit);
    }

    return `/api/reports/locations?${query.toString()}`;
  }

  // ==========================================
  // TAMPILAN
  // ==========================================

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/dashboard/reports"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-blue-700"
          >
            <ArrowLeft size={16} />
            Kembali ke Laporan
          </Link>

          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <MapPin className="text-blue-700" size={27} />
            Laporan Lokasi Barang
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Pantau persebaran aset berdasarkan gedung dan ruangan.
          </p>

          {managedUnit && (
            <div className="mt-3 inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
              Unit: {getUnitLabel(managedUnit)}
            </div>
          )}
        </div>


        {/* EXPORT */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getExportUrl("xlsx")}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50"
          >
            <FileSpreadsheet size={17} />
            Export Excel
            <Download size={14} />
          </a>

          <a
            href={getExportUrl("pdf")}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-50"
          >
            <FileText size={17} />
            Export PDF
            <Download size={14} />
          </a>
        </div>
      </div>

      {/* STATISTIK */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Gedung"
          value={totalBuildings}
          icon={Building2}
          color="blue"
        />

        <StatCard
          title="Total Ruangan Aktif"
          value={totalRooms}
          icon={DoorOpen}
          color="indigo"
        />

        <StatCard
          title="Aset Ditempatkan"
          value={totalAssets}
          icon={Package}
          color="emerald"
        />

        <StatCard
          title="Total Jumlah Barang"
          value={totalPlacedQuantity}
          icon={FileText}
          color="amber"
        />
      </div>

      {/* FILTER */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Search size={19} className="text-slate-600" />

          <h2 className="font-semibold text-slate-900">
            Filter Lokasi
          </h2>
        </div>

        <form
          method="GET"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
        >
          <div className="xl:col-span-2">
            <label
              htmlFor="search"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Pencarian
            </label>

            <input
              id="search"
              name="search"
              type="text"
              defaultValue={search}
              placeholder="Gedung, ruangan, kode aset, nama barang..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="buildingId"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Gedung
            </label>

            <select
              id="buildingId"
              name="buildingId"
              defaultValue={validBuildingId}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Gedung</option>

              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name} ({building.code})
                </option>
              ))}
            </select>
          </div>

          {!managedUnit ? (
            <div>
              <label
                htmlFor="unit"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Unit Pengelolaan
              </label>

              <select
                id="unit"
                name="unit"
                defaultValue={selectedUnit}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Semua Unit</option>

                {MANAGEMENT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {getUnitLabel(unit)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <input
              type="hidden"
              name="unit"
              value={managedUnit}
            />
          )}

          <div className="flex flex-wrap items-center gap-2 md:col-span-2 xl:col-span-4">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <Search size={16} />
              Terapkan Filter
            </button>

            <Link
              href="/dashboard/reports/locations"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>
        </form>
      </div>

      {/* DAFTAR LOKASI */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Persebaran Aset per Ruangan
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Menampilkan {rooms.length} dari{" "}
              {formatNumber(totalRecords)} ruangan.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-500">
            <MapPin size={16} />
            Berdasarkan stok aktual per ruangan
          </div>
        </div>

        {rooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4">
              <Building2 size={30} className="text-slate-400" />
            </div>

            <h3 className="font-semibold text-slate-900">
              Data lokasi tidak ditemukan
            </h3>

            <p className="mt-1 max-w-md text-sm text-slate-500">
              Belum ada ruangan aktif yang sesuai dengan filter
              yang dipilih.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-200">
              {rooms.map((room) => {
                const stockLocations = room.stockLocations.filter(
                  (location) =>
                    location.availableQuantity +
                      location.borrowedQuantity +
                      location.damagedQuantity +
                      location.maintenanceQuantity +
                      location.disposedQuantity >
                    0
                );

                const totalQuantity = stockLocations.reduce(
                  (sum, location) =>
                    sum +
                    location.availableQuantity +
                    location.borrowedQuantity +
                    location.damagedQuantity +
                    location.maintenanceQuantity +
                    location.disposedQuantity,
                  0
                );

                const totalAvailable = stockLocations.reduce(
                  (sum, location) =>
                    sum + location.availableQuantity,
                  0
                );

                const totalBorrowed = stockLocations.reduce(
                  (sum, location) =>
                    sum + location.borrowedQuantity,
                  0
                );

                const totalDamaged = stockLocations.reduce(
                  (sum, location) =>
                    sum + location.damagedQuantity,
                  0
                );

                const totalMaintenance = stockLocations.reduce(
                  (sum, location) =>
                    sum + location.maintenanceQuantity,
                  0
                );

                const totalDisposed = stockLocations.reduce(
                  (sum, location) =>
                    sum + location.disposedQuantity,
                  0
                );

                return (
                  <div
                    key={room.id}
                    className="p-5 transition hover:bg-slate-50"
                  >
                    {/* INFORMASI RUANGAN */}
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="rounded-lg bg-blue-50 p-3 text-blue-700">
                          <DoorOpen size={22} />
                        </div>

                        <div>
                          <h3 className="font-semibold text-slate-900">
                            {room.name}
                          </h3>

                          <p className="mt-1 text-sm text-slate-500">
                            Kode ruangan: {room.code}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                              <Building2 size={13} />
                              {room.building.name}
                            </span>

                            <span className="text-xs text-slate-400">
                              ({room.building.code})
                            </span>

                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getUnitStyle(
                                room.managementUnit
                              )}`}
                            >
                              {getUnitLabel(room.managementUnit)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* RINGKASAN RUANGAN */}
                      <div className="grid grid-cols-3 gap-3 sm:min-w-[360px]">
                        <MiniStat
                          title="Jenis Aset"
                          value={stockLocations.length}
                        />

                        <MiniStat
                          title="Total Barang"
                          value={totalQuantity}
                        />

                        <MiniStat
                          title="Tersedia"
                          value={totalAvailable}
                        />
                      </div>
                    </div>

                    {/* RINGKASAN STATUS STOK */}
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <StockSummary
                        title="Dipinjam"
                        value={totalBorrowed}
                        color="amber"
                      />

                      <StockSummary
                        title="Rusak"
                        value={totalDamaged}
                        color="red"
                      />

                      <StockSummary
                        title="Pemeliharaan"
                        value={totalMaintenance}
                        color="orange"
                      />

                      <StockSummary
                        title="Dihapuskan"
                        value={totalDisposed}
                        color="slate"
                      />
                    </div>

                    {/* DAFTAR ASET */}
                    <div className="mt-5">
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                          <Package size={16} />
                          Daftar Aset
                        </h4>

                        <span className="text-xs text-slate-500">
                          {stockLocations.length} jenis
                        </span>
                      </div>

                      {stockLocations.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
                          <p className="text-sm text-slate-500">
                            Belum ada stok aset di ruangan ini.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full min-w-[1050px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                              <tr>
                                <th className="px-4 py-3 font-semibold">
                                  Kode Aset
                                </th>
                                <th className="px-4 py-3 font-semibold">
                                  Nama Barang
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Total
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Tersedia
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Dipinjam
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Rusak
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Pemeliharaan
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  Dihapuskan
                                </th>
                              </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                              {stockLocations.map((location) => {
                                const assetTotal =
                                  location.availableQuantity +
                                  location.borrowedQuantity +
                                  location.damagedQuantity +
                                  location.maintenanceQuantity +
                                  location.disposedQuantity;

                                return (
                                  <tr
                                    key={location.id}
                                    className="hover:bg-slate-50"
                                  >
                                    <td className="px-4 py-3">
                                      <span className="font-medium text-slate-700">
                                        {location.asset.assetCode}
                                      </span>
                                    </td>

                                    <td className="px-4 py-3">
                                      <Link
                                        href={`/dashboard/assets/${location.asset.id}`}
                                        className="font-medium text-blue-700 hover:text-blue-900 hover:underline"
                                      >
                                        {location.asset.name}
                                      </Link>
                                    </td>

                                    <td className="px-4 py-3 text-center font-semibold text-slate-900">
                                      {formatNumber(assetTotal)}
                                    </td>

                                    <td className="px-4 py-3 text-center text-emerald-700">
                                      {formatNumber(
                                        location.availableQuantity
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-center text-amber-700">
                                      {formatNumber(
                                        location.borrowedQuantity
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-center text-red-700">
                                      {formatNumber(
                                        location.damagedQuantity
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-center text-orange-700">
                                      {formatNumber(
                                        location.maintenanceQuantity
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-center text-slate-600">
                                      {formatNumber(
                                        location.disposedQuantity
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {totalBorrowed > 0 && (
                      <p className="mt-3 text-xs text-slate-500">
                        Total barang yang sedang dipinjam dari
                        ruangan ini:{" "}
                        <span className="font-semibold text-amber-700">
                          {formatNumber(totalBorrowed)} unit
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-600">
                Halaman {safePage} dari {totalPages}
              </p>

              <div className="flex items-center gap-2">
                <Link
                  href={getPageUrl(Math.max(1, safePage - 1))}
                  aria-disabled={safePage <= 1}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium ${
                    safePage <= 1
                      ? "pointer-events-none border-slate-200 text-slate-300"
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <ChevronLeft size={16} />
                  Sebelumnya
                </Link>

                <Link
                  href={getPageUrl(
                    Math.min(totalPages, safePage + 1)
                  )}
                  aria-disabled={safePage >= totalPages}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium ${
                    safePage >= totalPages
                      ? "pointer-events-none border-slate-200 text-slate-300"
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Berikutnya
                  <ChevronRight size={16} />
                </Link>
              </div>
            </div>
          </>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Catatan: Jumlah dan kondisi stok dihitung berdasarkan
        AssetStockLocation pada setiap ruangan. Aset tanpa stok
        pada ruangan tersebut tidak dimasukkan dalam daftar.
        Export mencakup seluruh data sesuai filter, bukan hanya
        data pada halaman pagination yang sedang dibuka.
      </p>
    </div>
  );
}

// ==========================================
// KOMPONEN STATISTIK
// ==========================================

function StatCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: "blue" | "indigo" | "emerald" | "amber";
}) {
  const colorStyles = {
    blue: "bg-blue-50 text-blue-700",
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">
          {title}
        </p>

        <div className={`rounded-lg p-2.5 ${colorStyles[color]}`}>
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-slate-900">
        {formatNumber(value)}
      </p>
    </div>
  );
}

// ==========================================
// KOMPONEN STATISTIK KECIL
// ==========================================

function MiniStat({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{title}</p>

      <p className="mt-1 text-lg font-bold text-slate-900">
        {formatNumber(value)}
      </p>
    </div>
  );
}

// ==========================================
// KOMPONEN RINGKASAN STOK
// ==========================================

function StockSummary({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: "amber" | "red" | "orange" | "slate";
}) {
  const styles = {
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    red: "border-red-200 bg-red-50 text-red-800",
    orange: "border-orange-200 bg-orange-50 text-orange-800",
    slate: "border-slate-200 bg-slate-50 text-slate-700",
  };

  return (
    <div className={`rounded-lg border px-3 py-2 ${styles[color]}`}>
      <p className="text-xs opacity-80">{title}</p>
      <p className="mt-1 text-base font-bold">
        {formatNumber(value)}
      </p>
    </div>
  );
}

// ==========================================
// SKELETON
// ==========================================

function LocationsReportSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-20 rounded-xl bg-slate-200" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-xl bg-slate-200"
          />
        ))}
      </div>

      <div className="h-36 rounded-xl bg-slate-200" />
      <div className="h-96 rounded-xl bg-slate-200" />
    </div>
  );
}

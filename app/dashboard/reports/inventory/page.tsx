
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Package,
  Search,
  Filter,
  MapPin,
  Building2,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Eye,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

const PAGE_SIZE = 20;

const conditions = [
  { value: "GOOD", label: "Baik" },
  { value: "MINOR_DAMAGE", label: "Rusak Ringan" },
  { value: "MAJOR_DAMAGE", label: "Rusak Berat" },
];

const statuses = [
  { value: "AVAILABLE", label: "Tersedia" },
  { value: "BORROWED", label: "Dipinjam" },
  { value: "MAINTENANCE", label: "Pemeliharaan" },
  { value: "DISPOSED", label: "Dihapus" },
];

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

function getConditionLabel(condition: string) {
  switch (condition) {
    case "GOOD":
      return "Baik";
    case "MINOR_DAMAGE":
      return "Rusak Ringan";
    case "MAJOR_DAMAGE":
      return "Rusak Berat";
    default:
      return condition;
  }
}

function getConditionStyle(condition: string) {
  switch (condition) {
    case "GOOD":
      return "bg-emerald-50 text-emerald-700";
    case "MINOR_DAMAGE":
      return "bg-amber-50 text-amber-700";
    case "MAJOR_DAMAGE":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case "AVAILABLE":
      return "Tersedia";
    case "BORROWED":
      return "Dipinjam";
    case "MAINTENANCE":
      return "Pemeliharaan";
    case "DISPOSED":
      return "Dihapus";
    default:
      return status;
  }
}

function getStatusStyle(status: string) {
  switch (status) {
    case "AVAILABLE":
      return "bg-emerald-50 text-emerald-700";
    case "BORROWED":
      return "bg-blue-50 text-blue-700";
    case "MAINTENANCE":
      return "bg-amber-50 text-amber-700";
    case "DISPOSED":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function getUnitLabel(unit: string | null) {
  switch (unit) {
    case "LABORATORIUM":
      return "Laboratorium";
    case "TU":
      return "Tata Usaha";
    default:
      return "Seluruh Unit";
  }
}

function buildPageHref(
  page: number,
  search: string,
  condition: string,
  status: string,
) {
  const params = new URLSearchParams();

  if (search) params.set("search", search);
  if (condition) params.set("condition", condition);
  if (status) params.set("status", status);

  params.set("page", String(page));

  return `/dashboard/reports/inventory?${params.toString()}`;
}

type InventoryPageProps = {
  searchParams: Promise<{
    search?: string;
    condition?: string;
    status?: string;
    page?: string;
  }>;
};

type StockTotals = {
  quantity: number;
  available: number;
  borrowed: number;
  damaged: number;
  maintenance: number;
  disposed: number;
};

const emptyStockTotals = (): StockTotals => ({
  quantity: 0,
  available: 0,
  borrowed: 0,
  damaged: 0,
  maintenance: 0,
  disposed: 0,
});

function addStock(
  totals: StockTotals,
  location: {
    availableQuantity: number;
    borrowedQuantity: number;
    damagedQuantity: number;
    maintenanceQuantity: number;
    disposedQuantity: number;
  },
) {
  totals.available += location.availableQuantity;
  totals.borrowed += location.borrowedQuantity;
  totals.damaged += location.damagedQuantity;
  totals.maintenance += location.maintenanceQuantity;
  totals.disposed += location.disposedQuantity;

  totals.quantity +=
    location.availableQuantity +
    location.borrowedQuantity +
    location.damagedQuantity +
    location.maintenanceQuantity +
    location.disposedQuantity;
}

async function InventoryContent({
  searchParams,
}: InventoryPageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  const search = params.search?.trim() ?? "";

  const selectedCondition = conditions.some(
    (item) => item.value === params.condition,
  )
    ? params.condition!
    : "";

  const selectedStatus = statuses.some(
    (item) => item.value === params.status,
  )
    ? params.status!
    : "";

  const requestedPage = Number(params.page);

  const safeRequestedPage =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // Kepala unit hanya mengambil stok dari ruangan unitnya.
  // WAKASEK mengambil seluruh lokasi termasuk UNASSIGNED.
  const stockLocationWhere = managedUnit
    ? {
        room: {
          managementUnit: managedUnit,
        },
      }
    : {};

  const where = {
    ...assetScope,

    ...(selectedCondition
      ? {
          condition: selectedCondition as
            | "GOOD"
            | "MINOR_DAMAGE"
            | "MAJOR_DAMAGE",
        }
      : {}),

    ...(selectedStatus
      ? {
          status: selectedStatus as
            | "AVAILABLE"
            | "BORROWED"
            | "MAINTENANCE"
            | "DISPOSED",
        }
      : {}),

    ...(search
      ? {
          OR: [
            { assetCode: { contains: search } },
            { name: { contains: search } },
            { brand: { contains: search } },
            { model: { contains: search } },
            {
              category: {
                is: {
                  name: { contains: search },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ========================================
  // JUMLAH ASET
  // ========================================

  const totalRecords = await prisma.asset.count({
    where,
  });

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE),
  );

  const currentPage = Math.min(
    safeRequestedPage,
    totalPages,
  );

  // ========================================
  // RINGKASAN STOK SESUAI UNIT
  // ========================================

  // Hanya mengambil kolom yang diperlukan untuk perhitungan.
  // Tidak menggunakan agregat stok dari tabel Asset.
  const summaryAssets = await prisma.asset.findMany({
    where,
    select: {
      stockLocations: {
        where: stockLocationWhere,
        select: {
          availableQuantity: true,
          borrowedQuantity: true,
          damagedQuantity: true,
          maintenanceQuantity: true,
          disposedQuantity: true,
        },
      },
    },
  });

  const stockSummary = emptyStockTotals();

  for (const asset of summaryAssets) {
    for (const location of asset.stockLocations) {
      addStock(stockSummary, location);
    }
  }

  // ========================================
  // DATA INVENTARIS HALAMAN AKTIF
  // ========================================

  const assets = await prisma.asset.findMany({
    where,

    include: {
      category: {
        select: {
          name: true,
          code: true,
        },
      },

      stockLocations: {
        where: stockLocationWhere,

        include: {
          room: {
            include: {
              building: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },
        },

        orderBy: {
          locationKey: "asc",
        },
      },
    },

    orderBy: [
      { name: "asc" },
      { assetCode: "asc" },
    ],

    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const summaryCards = [
    {
      label: "Jenis Aset",
      value: totalRecords,
      icon: Package,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Total Barang",
      value: stockSummary.quantity,
      icon: Boxes,
      color: "text-violet-600",
      bg: "bg-violet-50",
    },
    {
      label: "Barang Tersedia",
      value: stockSummary.available,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Barang Rusak",
      value: stockSummary.damaged,
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <section>
        <Link
          href="/dashboard/reports"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Laporan
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
              <Package size={15} />
              <span>LAPORAN / INVENTARIS</span>
            </div>

            <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
              Laporan Inventaris
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Rincian aset dan stok berdasarkan lokasi pengelolaan.
            </p>
          </div>

          <div className="w-fit rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-500">
              Unit Pengelolaan
            </p>

            <p className="mt-1 text-sm font-bold text-blue-800">
              {getUnitLabel(managedUnit)}
            </p>
          </div>
        </div>
      </section>

      {/* SUMMARY */}
      <section>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.bg} ${item.color}`}
                >
                  <Icon size={22} />
                </div>

                <p className="mt-4 text-sm font-medium text-slate-500">
                  {item.label}
                </p>

                <p className="mt-1 text-3xl font-extrabold text-slate-900">
                  {formatNumber(item.value)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* STOCK SUMMARY */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Boxes size={20} />
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Rincian Stok Barang
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Akumulasi stok dari lokasi yang dapat diakses akun.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            {
              label: "Tersedia",
              value: stockSummary.available,
              color: "text-emerald-700",
              bg: "bg-emerald-50",
            },
            {
              label: "Dipinjam",
              value: stockSummary.borrowed,
              color: "text-blue-700",
              bg: "bg-blue-50",
            },
            {
              label: "Rusak",
              value: stockSummary.damaged,
              color: "text-red-700",
              bg: "bg-red-50",
            },
            {
              label: "Pemeliharaan",
              value: stockSummary.maintenance,
              color: "text-amber-700",
              bg: "bg-amber-50",
            },
            {
              label: "Dihapus",
              value: stockSummary.disposed,
              color: "text-slate-700",
              bg: "bg-slate-100",
            },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-xl p-3 ${item.bg}`}
            >
              <p className={`text-xs font-semibold ${item.color}`}>
                {item.label}
              </p>

              <p className="mt-2 text-xl font-extrabold text-slate-900">
                {formatNumber(item.value)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Total seluruh unit barang sesuai akses
            </p>

            <p className="text-sm font-bold text-slate-800">
              {formatNumber(stockSummary.quantity)} unit
            </p>
          </div>
        </div>
      </section>

      {/* FILTER */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={18} className="text-blue-600" />

          <h2 className="text-sm font-bold text-slate-800">
            Filter Inventaris
          </h2>
        </div>

        <form
          method="GET"
          action="/dashboard/reports/inventory"
          className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
        >
          <div className="xl:col-span-2">
            <label
              htmlFor="search"
              className="mb-2 block text-xs font-semibold text-slate-600"
            >
              Pencarian
            </label>

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="search"
                type="text"
                name="search"
                defaultValue={search}
                placeholder="Cari kode, nama, kategori, merek..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="condition"
              className="mb-2 block text-xs font-semibold text-slate-600"
            >
              Kondisi
            </label>

            <select
              id="condition"
              name="condition"
              defaultValue={selectedCondition}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Kondisi</option>

              {conditions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-2 block text-xs font-semibold text-slate-600"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              defaultValue={selectedStatus}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Status</option>

              {statuses.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-4">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Search size={16} />
              Terapkan Filter
            </button>

            <Link
              href="/dashboard/reports/inventory"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RotateCcw size={16} />
              Reset
            </Link>
          </div>
        </form>
      </section>

      {/* TABLE */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Data Inventaris
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Menampilkan {assets.length} dari{" "}
              {formatNumber(totalRecords)} data aset.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
              Halaman {currentPage} dari {totalPages}
            </span>

            <a
              href={`/api/reports/inventory?format=xlsx&${new URLSearchParams({
                ...(search ? { search } : {}),
                ...(selectedCondition
                  ? { condition: selectedCondition }
                  : {}),
                ...(selectedStatus
                  ? { status: selectedStatus }
                  : {}),
              }).toString()}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              <span className="text-sm">XLSX</span>
              Export Excel
            </a>

            <a
              href={`/api/reports/inventory?format=pdf&${new URLSearchParams({
                ...(search ? { search } : {}),
                ...(selectedCondition
                  ? { condition: selectedCondition }
                  : {}),
                ...(selectedStatus
                  ? { status: selectedStatus }
                  : {}),
              }).toString()}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
            >
              <span className="text-sm">PDF</span>
              Export PDF
            </a>
          </div>
        </div>

        {assets.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">
                      Informasi Aset
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      Kategori
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      Lokasi Stok
                    </th>
                    <th className="px-5 py-4 text-center font-semibold">
                      Jumlah
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      Kondisi
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      Status
                    </th>
                    <th className="px-5 py-4 text-center font-semibold">
                      Detail
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {assets.map((asset) => {
                    const totals = emptyStockTotals();

                    for (const location of asset.stockLocations) {
                      addStock(totals, location);
                    }

                    const locations = asset.stockLocations.filter(
                      (location) =>
                        location.availableQuantity +
                          location.borrowedQuantity +
                          location.damagedQuantity +
                          location.maintenanceQuantity +
                          location.disposedQuantity >
                        0,
                    );

                    return (
                      <tr
                        key={asset.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-800">
                            {asset.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {asset.assetCode}
                          </p>

                          <p className="mt-1 text-[11px] text-slate-400">
                            {asset.brand || asset.model
                              ? [asset.brand, asset.model]
                                  .filter(Boolean)
                                  .join(" ")
                              : "Merek/model tidak dicantumkan"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-700">
                            {asset.category.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {asset.category.code}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          {locations.length > 0 ? (
                            <div className="space-y-2">
                              {locations.map((location) => {
                                const room = location.room;

                                const locationQuantity =
                                  location.availableQuantity +
                                  location.borrowedQuantity +
                                  location.damagedQuantity +
                                  location.maintenanceQuantity +
                                  location.disposedQuantity;

                                return (
                                  <div
                                    key={location.id}
                                    className="flex items-start gap-2"
                                  >
                                    <MapPin
                                      size={14}
                                      className="mt-0.5 shrink-0 text-slate-400"
                                    />

                                    <div>
                                      <p className="font-medium text-slate-700">
                                        {room?.name ?? "Belum ditempatkan"}
                                      </p>

                                      <p className="mt-0.5 text-xs text-slate-400">
                                        {room?.building.name ?? "Lokasi belum ditentukan"}
                                        {" · "}
                                        {formatNumber(locationQuantity)} unit
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Tidak ada stok di lokasi ini
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-center">
                          <p className="font-bold text-slate-800">
                            {formatNumber(totals.quantity)}
                          </p>

                          <p className="mt-1 text-[11px] text-slate-400">
                            {asset.trackingType === "INDIVIDUAL"
                              ? "Individual"
                              : "Kuantitas"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${getConditionStyle(asset.condition)}`}
                          >
                            {getConditionLabel(asset.condition)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${getStatusStyle(asset.status)}`}
                          >
                            {getStatusLabel(asset.status)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-center">
                          <Link
                            href={`/dashboard/assets/${asset.id}`}
                            title="Lihat detail aset"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Eye size={17} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                Menampilkan halaman {currentPage} dari {totalPages}
              </p>

              <div className="flex items-center gap-2">
                {currentPage > 1 ? (
                  <Link
                    href={buildPageHref(
                      currentPage - 1,
                      search,
                      selectedCondition,
                      selectedStatus,
                    )}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    <ArrowLeft size={14} />
                    Sebelumnya
                  </Link>
                ) : (
                  <span className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs font-semibold text-slate-300">
                    <ArrowLeft size={14} />
                    Sebelumnya
                  </span>
                )}

                {currentPage < totalPages ? (
                  <Link
                    href={buildPageHref(
                      currentPage + 1,
                      search,
                      selectedCondition,
                      selectedStatus,
                    )}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Berikutnya
                    <ArrowRight size={14} />
                  </Link>
                ) : (
                  <span className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs font-semibold text-slate-300">
                    Berikutnya
                    <ArrowRight size={14} />
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Package size={27} />
            </div>

            <h3 className="mt-4 text-sm font-bold text-slate-700">
              Data inventaris tidak ditemukan
            </h3>

            <p className="mt-2 text-xs text-slate-400">
              Tidak ada aset yang sesuai dengan pencarian atau filter.
            </p>

            <Link
              href="/dashboard/reports/inventory"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <RotateCcw size={14} />
              Reset Filter
            </Link>
          </div>
        )}
      </section>

      {/* FOOTNOTE */}
      <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
        <div className="flex items-start gap-3">
          <Building2
            size={18}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <p className="text-xs leading-5 text-blue-800/80">
            Laporan ini menghitung jumlah barang berdasarkan
            lokasi stok yang dapat diakses akun. Data lokasi
            bersumber dari catatan stok setiap ruangan, bukan
            riwayat penempatan aset.
          </p>
        </div>
      </section>
    </div>
  );
}

function InventorySkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-3">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 rounded-2xl bg-slate-200"
          />
        ))}
      </div>

      <div className="h-48 rounded-2xl bg-slate-200" />
      <div className="h-40 rounded-2xl bg-slate-200" />
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

export default function InventoryReportPage(
  props: InventoryPageProps,
) {
  return (
    <Suspense fallback={<InventorySkeleton />}>
      <InventoryContent searchParams={props.searchParams} />
    </Suspense>
  );
}

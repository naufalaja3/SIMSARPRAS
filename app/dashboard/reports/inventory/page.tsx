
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

// ==========================================
// KONFIGURASI
// ==========================================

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

// ==========================================
// HELPER
// ==========================================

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
  status: string
) {
  const params = new URLSearchParams();

  if (search) params.set("search", search);
  if (condition) params.set("condition", condition);
  if (status) params.set("status", status);

  params.set("page", String(page));

  return `/dashboard/reports/inventory?${params.toString()}`;
}

// ==========================================
// PAGE CONTENT
// ==========================================

type InventoryPageProps = {
  searchParams: Promise<{
    search?: string;
    condition?: string;
    status?: string;
    page?: string;
  }>;
};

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
    (item) => item.value === params.condition
  )
    ? params.condition!
    : "";

  const selectedStatus = statuses.some(
    (item) => item.value === params.status
  )
    ? params.status!
    : "";

  const requestedPage = Number(params.page);
  const safeRequestedPage =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // ========================================
  // FILTER DATABASE
  // ========================================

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
            {
              brand: {
                contains: search,
              },
            },
            {
              model: {
                contains: search,
              },
            },
            {
              category: {
                is: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ========================================
  // HITUNG JUMLAH DATA
  // ========================================

  const [totalRecords, stockSummary] = await Promise.all([
    prisma.asset.count({
      where,
    }),

    prisma.asset.aggregate({
      where,
      _sum: {
        quantity: true,
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    }),
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE)
  );

  const currentPage = Math.min(
    safeRequestedPage,
    totalPages
  );

  // ========================================
  // AMBIL DATA INVENTARIS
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

      placements: {
        where: {
          endDate: null,
        },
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
          startDate: "desc",
        },
        take: 1,
      },
    },

    orderBy: [
      {
        name: "asc",
      },
      {
        assetCode: "asc",
      },
    ],

    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  // ========================================
  // RINGKASAN
  // ========================================

  const totalQuantity = stockSummary._sum.quantity ?? 0;
  const availableQuantity =
    stockSummary._sum.availableQuantity ?? 0;
  const borrowedQuantity =
    stockSummary._sum.borrowedQuantity ?? 0;
  const damagedQuantity =
    stockSummary._sum.damagedQuantity ?? 0;
  const maintenanceQuantity =
    stockSummary._sum.maintenanceQuantity ?? 0;
  const disposedQuantity =
    stockSummary._sum.disposedQuantity ?? 0;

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
      value: totalQuantity,
      icon: Boxes,
      color: "text-violet-600",
      bg: "bg-violet-50",
    },
    {
      label: "Barang Tersedia",
      value: availableQuantity,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Barang Rusak",
      value: damagedQuantity,
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  // ========================================
  // TAMPILAN
  // ========================================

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
              Rincian data aset dan persediaan barang.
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
              Akumulasi stok sesuai filter yang digunakan.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            {
              label: "Tersedia",
              value: availableQuantity,
              color: "text-emerald-700",
              bg: "bg-emerald-50",
            },
            {
              label: "Dipinjam",
              value: borrowedQuantity,
              color: "text-blue-700",
              bg: "bg-blue-50",
            },
            {
              label: "Rusak",
              value: damagedQuantity,
              color: "text-red-700",
              bg: "bg-red-50",
            },
            {
              label: "Pemeliharaan",
              value: maintenanceQuantity,
              color: "text-amber-700",
              bg: "bg-amber-50",
            },
            {
              label: "Dihapus",
              value: disposedQuantity,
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
              Total seluruh unit barang
            </p>
            <p className="text-sm font-bold text-slate-800">
              {formatNumber(totalQuantity)} unit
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
                      Lokasi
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
                    const placement = asset.placements[0];
                    const room = placement?.room;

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
                          {room ? (
                            <div className="flex items-start gap-2">
                              <MapPin
                                size={15}
                                className="mt-0.5 shrink-0 text-slate-400"
                              />

                              <div>
                                <p className="font-medium text-slate-700">
                                  {room.name}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                  {room.building.name}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-amber-600">
                              Belum ditempatkan
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-center">
                          <p className="font-bold text-slate-800">
                            {formatNumber(asset.quantity)}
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
                      selectedStatus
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
                      selectedStatus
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
            Laporan ini menampilkan data sesuai unit pengelolaan
            akun. Lokasi aset menggunakan penempatan aktif. Aset
            yang belum memiliki penempatan aktif hanya dapat
            terlihat oleh Wakasek Sarpras.
          </p>
        </div>
      </section>
    </div>
  );
}

// ==========================================
// SKELETON
// ==========================================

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

// ==========================================
// MAIN PAGE
// ==========================================

export default function InventoryReportPage(
  props: InventoryPageProps
) {
  return (
    <Suspense fallback={<InventorySkeleton />}>
      <InventoryContent searchParams={props.searchParams} />
    </Suspense>
  );
}


import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  Wrench,
  Search,
  CalendarDays,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Package,
  MapPin,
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

const MAINTENANCE_STATUSES = [
  "REPORTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

const MAINTENANCE_SEVERITIES = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
] as const;

type MaintenanceStatus =
  (typeof MAINTENANCE_STATUSES)[number];

type MaintenanceSeverity =
  (typeof MAINTENANCE_SEVERITIES)[number];

type MaintenancePageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
    severity?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
};

// ==========================================
// HELPER
// ==========================================

function formatDate(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    REPORTED: "Dilaporkan",
    IN_PROGRESS: "Sedang Dikerjakan",
    COMPLETED: "Selesai",
    CANCELLED: "Dibatalkan",
  };

  return labels[status] ?? status;
}

function getStatusStyle(status: string) {
  const styles: Record<string, string> = {
    REPORTED: "bg-amber-100 text-amber-800",
    IN_PROGRESS: "bg-blue-100 text-blue-800",
    COMPLETED: "bg-emerald-100 text-emerald-800",
    CANCELLED: "bg-slate-100 text-slate-700",
  };

  return styles[status] ?? "bg-slate-100 text-slate-700";
}

function getSeverityLabel(severity: string) {
  const labels: Record<string, string> = {
    LOW: "Rendah",
    MEDIUM: "Sedang",
    HIGH: "Tinggi",
    CRITICAL: "Kritis",
  };

  return labels[severity] ?? severity;
}

function getSeverityStyle(severity: string) {
  const styles: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-700",
    MEDIUM: "bg-amber-100 text-amber-800",
    HIGH: "bg-orange-100 text-orange-800",
    CRITICAL: "bg-red-100 text-red-800",
  };

  return styles[severity] ?? "bg-slate-100 text-slate-700";
}

function parseDate(value?: string, endOfDay = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(
    `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`
  );

  if (Number.isNaN(date.getTime())) return undefined;

  if (date.toISOString().slice(0, 10) !== value) {
    return undefined;
  }

  return date;
}

function getAssetConditionLabel(condition: string) {
  const labels: Record<string, string> = {
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
  };

  return labels[condition] ?? condition;
}

function getAssetConditionStyle(condition: string) {
  if (condition === "MAJOR_DAMAGE") {
    return "bg-red-100 text-red-800";
  }

  return "bg-amber-100 text-amber-800";
}

function getAssetStatusLabel(status: string) {
  const labels: Record<string, string> = {
    AVAILABLE: "Tersedia",
    BORROWED: "Dipinjam",
    MAINTENANCE: "Pemeliharaan",
    DISPOSED: "Dihapus",
  };

  return labels[status] ?? status;
}

function getAssetStatusStyle(status: string) {
  const styles: Record<string, string> = {
    AVAILABLE: "bg-emerald-100 text-emerald-800",
    BORROWED: "bg-blue-100 text-blue-800",
    MAINTENANCE: "bg-amber-100 text-amber-800",
    DISPOSED: "bg-slate-100 text-slate-700",
  };

  return styles[status] ?? "bg-slate-100 text-slate-700";
}

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function MaintenanceReportPage(
  props: MaintenancePageProps
) {
  return (
    <Suspense fallback={<MaintenanceReportSkeleton />}>
      <MaintenanceReportContent {...props} />
    </Suspense>
  );
}

// ==========================================
// KONTEN LAPORAN
// ==========================================

async function MaintenanceReportContent({
  searchParams,
}: MaintenancePageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  const search = params.search?.trim() ?? "";

  const selectedStatus = MAINTENANCE_STATUSES.includes(
    params.status as MaintenanceStatus
  )
    ? (params.status as MaintenanceStatus)
    : "";

  const selectedSeverity = MAINTENANCE_SEVERITIES.includes(
    params.severity as MaintenanceSeverity
  )
    ? (params.severity as MaintenanceSeverity)
    : "";

  const from = params.from ?? "";
  const to = params.to ?? "";

  const startDate = parseDate(from);
  const endDate = parseDate(to, true);

  const requestedPage = Number(params.page ?? "1");

  const currentPage =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // ==========================================
  // FILTER LAPORAN PEMELIHARAAN
  // ==========================================

  const where = {
    asset: {
      is: assetScope,
    },

    ...(selectedStatus
      ? {
          status: selectedStatus,
        }
      : {}),

    ...(selectedSeverity
      ? {
          severity: selectedSeverity,
        }
      : {}),

    ...(startDate || endDate
      ? {
          reportedAt: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              reportCode: {
                contains: search,
              },
            },
            {
              description: {
                contains: search,
              },
            },
            {
              asset: {
                is: {
                  assetCode: {
                    contains: search,
                  },
                },
              },
            },
            {
              asset: {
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

  // ==========================================
  // DAFTAR SELURUH ASET RUSAK
  // ==========================================

  const damagedAssets = await prisma.asset.findMany({
    where: {
      ...assetScope,

      condition: {
        in: ["MINOR_DAMAGE", "MAJOR_DAMAGE"],
      },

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
            ],
          }
        : {}),
    },

    include: {
      placements: {
        where: {
          endDate: null,
        },
        take: 1,
        orderBy: {
          startDate: "desc",
        },
        include: {
          room: {
            include: {
              building: true,
            },
          },
        },
      },
    },

    orderBy: [
      {
        condition: "desc",
      },
      {
        name: "asc",
      },
    ],
  });

  // ==========================================
  // AMBIL DATA LAPORAN
  // ==========================================

  const totalRecords = await prisma.maintenanceReport.count({
    where,
  });

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const reports = await prisma.maintenanceReport.findMany({
    where,

    include: {
      asset: {
        select: {
          id: true,
          assetCode: true,
          name: true,
          trackingType: true,
          status: true,
        },
      },

      reporter: {
        select: {
          id: true,
          name: true,
        },
      },

      histories: {
        orderBy: {
          performedAt: "desc",
        },
        include: {
          performer: {
            select: {
              id: true,
              name: true,
            },
          },
          vendor: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },

    orderBy: {
      reportedAt: "desc",
    },

    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  // ==========================================
  // STATISTIK
  // ==========================================

  const [
    totalReports,
    reportedCount,
    inProgressCount,
    completedCount,
    cancelledCount,
    lowCount,
    mediumCount,
    highCount,
    criticalCount,
  ] = await Promise.all([
    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        status: "REPORTED",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        status: "IN_PROGRESS",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        status: "COMPLETED",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        status: "CANCELLED",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        severity: "LOW",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        severity: "MEDIUM",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        severity: "HIGH",
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        asset: {
          is: assetScope,
        },
        severity: "CRITICAL",
      },
    }),
  ]);

  // ==========================================
  // URL PAGINATION
  // ==========================================

  function getPageUrl(page: number) {
    const query = new URLSearchParams();

    if (search) query.set("search", search);
    if (selectedStatus) query.set("status", selectedStatus);

    if (selectedSeverity) {
      query.set("severity", selectedSeverity);
    }

    if (from) query.set("from", from);
    if (to) query.set("to", to);

    query.set("page", String(page));

    return `/dashboard/reports/maintenance?${query.toString()}`;
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/reports"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-blue-700"
          >
            <ArrowLeft size={16} />
            Kembali ke Laporan
          </Link>

          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Wrench className="text-blue-700" size={27} />
            Laporan Kerusakan dan Pemeliharaan
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Pantau kondisi aset, laporan kerusakan, dan proses pemeliharaan.
          </p>
        </div>

        {managedUnit && (
          <div className="inline-flex w-fit items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
            Unit:{" "}
            {managedUnit === "LABORATORIUM"
              ? "Laboratorium"
              : "TU"}
          </div>
        )}
      </div>

      {/* STATISTIK STATUS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Laporan"
          value={totalReports}
          icon={FileText}
          color="blue"
        />

        <StatCard
          title="Baru Dilaporkan"
          value={reportedCount}
          icon={Clock}
          color="amber"
        />

        <StatCard
          title="Sedang Dikerjakan"
          value={inProgressCount}
          icon={Wrench}
          color="indigo"
        />

        <StatCard
          title="Selesai"
          value={completedCount}
          icon={CheckCircle2}
          color="emerald"
        />

        <StatCard
          title="Dibatalkan"
          value={cancelledCount}
          icon={XCircle}
          color="slate"
        />
      </div>

      {/* STATISTIK TINGKAT KERUSAKAN */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-semibold text-slate-900">
          Tingkat Keparahan Kerusakan
        </h2>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <SeverityCard
            title="Rendah"
            value={lowCount}
            color="slate"
          />

          <SeverityCard
            title="Sedang"
            value={mediumCount}
            color="amber"
          />

          <SeverityCard
            title="Tinggi"
            value={highCount}
            color="orange"
          />

          <SeverityCard
            title="Kritis"
            value={criticalCount}
            color="red"
          />
        </div>
      </div>

      {/* DAFTAR BARANG RUSAK */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <AlertTriangle size={19} className="text-red-600" />
              Daftar Barang Rusak
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Seluruh aset dengan kondisi rusak ringan maupun rusak berat.
            </p>
          </div>

          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
            {damagedAssets.length.toLocaleString("id-ID")} Barang Rusak
          </div>
        </div>

        {damagedAssets.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
            <div className="mb-3 rounded-full bg-emerald-50 p-4">
              <CheckCircle2
                size={28}
                className="text-emerald-600"
              />
            </div>

            <h3 className="font-semibold text-slate-900">
              Tidak Ada Barang Rusak
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Tidak ditemukan aset rusak yang sesuai dengan pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">
                    Barang
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    Lokasi
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    Kondisi
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    Status Aset
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    Keterangan
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {damagedAssets.map((asset) => {
                  const placement = asset.placements[0];
                  const room = placement?.room;

                  return (
                    <tr
                      key={asset.id}
                      className="align-top transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/assets/${asset.id}`}
                          className="font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                        >
                          {asset.name}
                        </Link>

                        <p className="mt-1 text-xs text-slate-500">
                          {asset.assetCode}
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
                              <p className="font-medium text-slate-800">
                                {room.name}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {room.building.name}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            Belum ditempatkan
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getAssetConditionStyle(
                            asset.condition
                          )}`}
                        >
                          {getAssetConditionLabel(asset.condition)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getAssetStatusStyle(
                            asset.status
                          )}`}
                        >
                          {getAssetStatusLabel(asset.status)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/assets/${asset.id}`}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:text-blue-900"
                        >
                          <Package size={15} />
                          Lihat Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* FILTER */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Search size={19} className="text-slate-600" />
          <h2 className="font-semibold text-slate-900">
            Filter Laporan
          </h2>
        </div>

        <form
          method="GET"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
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
              placeholder="Kode laporan, kode aset, nama barang..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              defaultValue={selectedStatus}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Status</option>

              {MAINTENANCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {getStatusLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="severity"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Tingkat Kerusakan
            </label>

            <select
              id="severity"
              name="severity"
              defaultValue={selectedSeverity}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Tingkat</option>

              {MAINTENANCE_SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {getSeverityLabel(severity)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="from"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Dari Tanggal
            </label>

            <input
              id="from"
              name="from"
              type="date"
              defaultValue={from}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="to"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Sampai Tanggal
            </label>

            <input
              id="to"
              name="to"
              type="date"
              defaultValue={to}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-2 xl:col-span-5">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <Search size={16} />
              Terapkan Filter
            </button>

            <Link
              href="/dashboard/reports/maintenance"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>
        </form>
      </div>

      {/* TABEL LAPORAN */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Riwayat Kerusakan dan Pemeliharaan
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Menampilkan {reports.length} dari{" "}
              {totalRecords.toLocaleString("id-ID")} laporan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-2 flex items-center gap-2 text-sm text-slate-500">
              <CalendarDays size={16} />
              Berdasarkan tanggal pelaporan
            </div>

            <a
              href={`/api/reports/maintenance?${new URLSearchParams({
                format: "xlsx",
                ...(search ? { search } : {}),
                ...(selectedStatus ? { status: selectedStatus } : {}),
                ...(selectedSeverity ? { severity: selectedSeverity } : {}),
                ...(from ? { from } : {}),
                ...(to ? { to } : {}),
              }).toString()}`}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileText size={16} />
              Export Excel
            </a>

            <a
              href={`/api/reports/maintenance?${new URLSearchParams({
                format: "pdf",
                ...(search ? { search } : {}),
                ...(selectedStatus ? { status: selectedStatus } : {}),
                ...(selectedSeverity ? { severity: selectedSeverity } : {}),
                ...(from ? { from } : {}),
                ...(to ? { to } : {}),
              }).toString()}`}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
            >
              <FileText size={16} />
              Export PDF
            </a>
          </div>
        </div>

        {reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4">
              <FileText size={30} className="text-slate-400" />
            </div>

            <h3 className="font-semibold text-slate-900">
              Data tidak ditemukan
            </h3>

            <p className="mt-1 max-w-md text-sm text-slate-500">
              Belum ada laporan kerusakan yang sesuai dengan filter
              yang dipilih.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-semibold">
                      Laporan
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Barang
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Pelapor
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Kerusakan
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Tanggal
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Status
                    </th>
                    <th className="px-5 py-3 font-semibold">
                      Riwayat
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {reports.map((report) => (
                    <tr
                      key={report.id}
                      className="align-top transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {report.reportCode}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(report.reportedAt)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/assets/${report.asset.id}`}
                          className="font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                        >
                          {report.asset.name}
                        </Link>

                        <p className="mt-1 text-xs text-slate-500">
                          {report.asset.assetCode}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {report.reporter.name}
                        </p>
                      </td>

                      <td className="max-w-[280px] px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getSeverityStyle(
                            report.severity
                          )}`}
                        >
                          {getSeverityLabel(report.severity)}
                        </span>

                        <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                          {report.description}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-slate-700">
                          {formatDate(report.reportedAt)}
                        </p>

                        {report.completedAt && (
                          <p className="mt-1 text-xs text-emerald-700">
                            Selesai: {formatDate(report.completedAt)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                            report.status
                          )}`}
                        >
                          {report.status === "COMPLETED" ? (
                            <CheckCircle2 size={13} />
                          ) : report.status === "CANCELLED" ? (
                            <XCircle size={13} />
                          ) : report.status === "IN_PROGRESS" ? (
                            <Wrench size={13} />
                          ) : (
                            <Clock size={13} />
                          )}

                          {getStatusLabel(report.status)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {report.histories.length} tindakan
                        </p>

                        {report.histories.length > 0 ? (
                          <div className="mt-2 space-y-2">
                            {report.histories.slice(0, 2).map((history) => (
                              <div
                                key={history.id}
                                className="border-l-2 border-blue-200 pl-2"
                              >
                                <p className="line-clamp-2 text-xs font-medium text-slate-700">
                                  {history.action}
                                </p>

                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDate(history.performedAt)}
                                </p>
                              </div>
                            ))}

                            {report.histories.length > 2 && (
                              <p className="text-xs text-blue-700">
                                +{report.histories.length - 2} tindakan lainnya
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 text-xs text-slate-400">
                            Belum ada tindakan
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                  href={getPageUrl(Math.min(totalPages, safePage + 1))}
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
        Catatan: Daftar barang rusak menampilkan aset dengan kondisi
        rusak ringan dan rusak berat sesuai cakupan unit pengguna.
        Riwayat tindakan diambil dari data pemeliharaan yang tercatat
        pada setiap laporan.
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
  color: "blue" | "amber" | "indigo" | "emerald" | "slate";
}) {
  const colorStyles = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    slate: "bg-slate-100 text-slate-700",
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
        {value.toLocaleString("id-ID")}
      </p>
    </div>
  );
}

// ==========================================
// KOMPONEN TINGKAT KERUSAKAN
// ==========================================

function SeverityCard({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: "slate" | "amber" | "orange" | "red";
}) {
  const colorStyles = {
    slate: "border-slate-200 bg-slate-50 text-slate-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    orange: "border-orange-200 bg-orange-50 text-orange-800",
    red: "border-red-200 bg-red-50 text-red-800",
  };

  return (
    <div className={`rounded-lg border p-4 ${colorStyles[color]}`}>
      <p className="text-sm font-medium">{title}</p>

      <p className="mt-2 text-2xl font-bold">
        {value.toLocaleString("id-ID")}
      </p>
    </div>
  );
}

// ==========================================
// SKELETON
// ==========================================

function MaintenanceReportSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-20 rounded-xl bg-slate-200" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-xl bg-slate-200"
          />
        ))}
      </div>

      <div className="h-36 rounded-xl bg-slate-200" />
      <div className="h-64 rounded-xl bg-slate-200" />
      <div className="h-40 rounded-xl bg-slate-200" />
      <div className="h-96 rounded-xl bg-slate-200" />
    </div>
  );
}

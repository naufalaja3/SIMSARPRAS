
import { Suspense } from "react";
import Link from "next/link";
import {
  Plus,
  ClipboardList,
  Search,
  Clock,
  CheckCircle2,
  Wrench,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

const statusLabels = {
  REPORTED: "Dilaporkan",
  IN_PROGRESS: "Sedang Diperbaiki",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
} as const;

const severityLabels = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  CRITICAL: "Kritis",
} as const;

function getStatusStyle(status: keyof typeof statusLabels) {
  switch (status) {
    case "REPORTED":
      return "bg-blue-50 text-blue-700";
    case "IN_PROGRESS":
      return "bg-amber-50 text-amber-700";
    case "COMPLETED":
      return "bg-green-50 text-green-700";
    case "CANCELLED":
      return "bg-red-50 text-red-700";
  }
}

function getSeverityStyle(severity: keyof typeof severityLabels) {
  switch (severity) {
    case "LOW":
      return "bg-gray-100 text-gray-700";
    case "MEDIUM":
      return "bg-yellow-50 text-yellow-700";
    case "HIGH":
      return "bg-orange-50 text-orange-700";
    case "CRITICAL":
      return "bg-red-50 text-red-700";
  }
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

type MaintenancePageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
    search?: string;
    status?: string;
  }>;
};

function MaintenanceLoading() {
  return (
    <main className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded bg-gray-200" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-gray-100" />
        </div>
        <div className="h-10 w-36 animate-pulse rounded-lg bg-gray-200" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white"
          />
        ))}
      </div>

      <div className="h-96 animate-pulse rounded-xl border border-gray-200 bg-white" />
    </main>
  );
}

async function MaintenanceContent({
  searchParams,
}: MaintenancePageProps) {
  const user = await requireAssetUser();
  const params = await searchParams;

  const search = (params.search ?? "").trim();
  const status = params.status ?? "";

  const validStatuses = [
    "REPORTED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ] as const;

  const selectedStatus = validStatuses.includes(
    status as (typeof validStatuses)[number]
  )
    ? (status as (typeof validStatuses)[number])
    : undefined;

  const assetScope = getAssetScopeWhere(user.role);

  const reports = await prisma.maintenanceReport.findMany({
    where: {
      ...(selectedStatus ? { status: selectedStatus } : {}),
      asset: {
        ...assetScope,
        ...(search
          ? {
              OR: [
                {
                  name: {
                    contains: search,
                  },
                },
                {
                  assetCode: {
                    contains: search,
                  },
                },
              ],
            }
          : {}),
      },
    },
    include: {
      asset: {
        select: {
          id: true,
          assetCode: true,
          name: true,
          trackingType: true,
        },
      },
      reporter: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      reportedAt: "desc",
    },
  });

  const [
    totalReports,
    reportedCount,
    inProgressCount,
    completedCount,
  ] = await Promise.all([
    prisma.maintenanceReport.count({
      where: {
        asset: assetScope,
      },
    }),
    prisma.maintenanceReport.count({
      where: {
        status: "REPORTED",
        asset: assetScope,
      },
    }),
    prisma.maintenanceReport.count({
      where: {
        status: "IN_PROGRESS",
        asset: assetScope,
      },
    }),
    prisma.maintenanceReport.count({
      where: {
        status: "COMPLETED",
        asset: assetScope,
      },
    }),
  ]);

  const errorMessages: Record<string, string> = {
    asset_required: "Silakan pilih barang inventaris.",
    description_invalid: "Deskripsi kerusakan minimal 5 karakter.",
    description_too_long: "Deskripsi terlalu panjang.",
    severity_invalid: "Tingkat kerusakan tidak valid.",
    quantity_invalid: "Jumlah barang rusak tidak valid.",
    insufficient_stock: "Stok tersedia tidak mencukupi.",
    stock_invalid: "Pembagian stok barang tidak valid.",
    create_failed: "Gagal membuat laporan. Silakan coba kembali.",
  };

  return (
    <main className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-black">
            Pemeliharaan Barang
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Kelola laporan kerusakan dan riwayat pemeliharaan barang.
          </p>
        </div>

        <Link
          href="/dashboard/maintenance/create"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Buat Laporan
        </Link>
      </div>

      {params.success === "created" && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Laporan kerusakan berhasil dibuat.
        </div>
      )}

      {params.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMessages[params.error] ??
            "Terjadi kesalahan. Silakan coba kembali."}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">Total Laporan</p>
            <ClipboardList className="text-blue-600" size={21} />
          </div>
          <p className="mt-3 text-2xl font-bold text-black">
            {totalReports}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">Menunggu</p>
            <Clock className="text-blue-600" size={21} />
          </div>
          <p className="mt-3 text-2xl font-bold text-black">
            {reportedCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">Dalam Perbaikan</p>
            <Wrench className="text-amber-600" size={21} />
          </div>
          <p className="mt-3 text-2xl font-bold text-black">
            {inProgressCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">Selesai</p>
            <CheckCircle2 className="text-green-600" size={21} />
          </div>
          <p className="mt-3 text-2xl font-bold text-black">
            {completedCount}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-5">
          <h2 className="font-semibold text-black">
            Daftar Laporan Kerusakan
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Semua laporan kerusakan barang sesuai unit pengelolaan.
          </p>
        </div>

        <form
          method="GET"
          className="flex flex-col gap-3 border-b border-gray-200 p-5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              name="search"
              defaultValue={search}
              placeholder="Cari kode atau nama barang..."
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm text-black outline-none focus:border-blue-500"
            />
          </div>

          <select
            name="status"
            defaultValue={status}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-blue-500"
          >
            <option value="">Semua Status</option>
            <option value="REPORTED">Dilaporkan</option>
            <option value="IN_PROGRESS">Sedang Diperbaiki</option>
            <option value="COMPLETED">Selesai</option>
            <option value="CANCELLED">Dibatalkan</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Filter
          </button>
        </form>

        {reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="rounded-full bg-gray-100 p-4">
              <ClipboardList size={30} className="text-gray-400" />
            </div>
            <h3 className="mt-4 font-semibold text-black">
              Belum Ada Laporan
            </h3>
            <p className="mt-1 max-w-md text-sm text-gray-500">
              Belum ada laporan kerusakan yang sesuai dengan pencarian atau filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                <tr>
                  <th className="px-5 py-4 font-semibold">Kode Laporan</th>
                  <th className="px-5 py-4 font-semibold">Barang</th>
                  <th className="px-5 py-4 text-center font-semibold">
                    Jumlah
                  </th>
                  <th className="px-5 py-4 font-semibold">Tingkat</th>
                  <th className="px-5 py-4 font-semibold">Pelapor</th>
                  <th className="px-5 py-4 font-semibold">Tanggal</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Aksi
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-5 py-4 font-medium text-black">
                      {report.reportCode}
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-black">
                        {report.asset.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {report.asset.assetCode}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-center text-black">
                      {report.quantity}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getSeverityStyle(report.severity)}`}
                      >
                        {severityLabels[report.severity]}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {report.reporter.name}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {formatDate(report.reportedAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyle(report.status)}`}
                      >
                        {statusLabels[report.status]}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/maintenance/${report.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function MaintenancePage({
  searchParams,
}: MaintenancePageProps) {
  return (
    <Suspense fallback={<MaintenanceLoading />}>
      <MaintenanceContent searchParams={searchParams} />
    </Suspense>
  );
}

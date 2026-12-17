
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Package,
  CalendarDays,
  User,
  ClipboardList,
  Wrench,
  Clock,
  CheckCircle2,
  Building2,
  Play,
  Plus,
  Check,
  AlertCircle,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

import {
  startMaintenance,
  addMaintenanceHistory,
  completeMaintenance,
} from "../actions";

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

function statusStyle(status: keyof typeof statusLabels) {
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

function severityStyle(severity: keyof typeof severityLabels) {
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
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatCurrency(value: unknown) {
  if (value === null || value === undefined) {
    return "—";
  }

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

type MaintenanceDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function MaintenanceLoading() {
  return (
    <main className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse rounded-lg bg-gray-200" />

        <div className="space-y-2">
          <div className="h-6 w-64 animate-pulse rounded bg-gray-200" />
          <div className="h-4 w-48 animate-pulse rounded bg-gray-100" />
        </div>
      </div>

      <div className="h-28 animate-pulse rounded-xl bg-gray-100" />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="h-72 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-72 animate-pulse rounded-xl bg-gray-100" />
      </div>
    </main>
  );
}

export default function MaintenanceDetailPage({
  params,
  searchParams,
}: MaintenanceDetailPageProps) {
  return (
    <Suspense fallback={<MaintenanceLoading />}>
      <MaintenanceDetailContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

async function MaintenanceDetailContent({
  params,
  searchParams,
}: MaintenanceDetailPageProps) {
  const user = await requireAssetUser();
  const { id } = await params;
  const query = await searchParams;

  const report = await prisma.maintenanceReport.findFirst({
    where: {
      id,
      asset: getAssetScopeWhere(user.role),
    },
    include: {
      asset: {
        include: {
          placements: {
            where: {
              endDate: null,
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
      },
      reporter: {
        select: {
          id: true,
          name: true,
        },
      },
      histories: {
        include: {
          performer: {
            select: {
              name: true,
            },
          },
          vendor: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          performedAt: "desc",
        },
      },
    },
  });

  if (!report) {
    notFound();
  }

  const vendors =
    report.status === "IN_PROGRESS"
      ? await prisma.vendor.findMany({
          select: {
            id: true,
            name: true,
          },
          orderBy: {
            name: "asc",
          },
        })
      : [];

  const placement = report.asset.placements[0];
  const room = placement?.room;

  const successMessages: Record<string, string> = {
    started: "Proses perbaikan berhasil dimulai.",
    history_added: "Riwayat pemeliharaan berhasil ditambahkan.",
    completed: "Perbaikan berhasil diselesaikan.",
  };

  const errorMessages: Record<string, string> = {
    invalid: "Data yang dimasukkan tidak valid.",
    failed: "Terjadi kesalahan. Silakan coba kembali.",
    notfound: "Laporan atau barang tidak ditemukan.",
    stock: "Jumlah stok tidak mencukupi untuk proses ini.",
  };

  return (
    <main className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/maintenance"
          className="rounded-lg border border-gray-300 p-2 text-gray-700 transition hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-black">
            Detail Laporan Pemeliharaan
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Informasi lengkap laporan kerusakan barang.
          </p>
        </div>
      </div>

      {query.success && successMessages[query.success] && (
        <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
          <CheckCircle2 size={20} className="mt-0.5 text-green-600" />
          <p className="text-sm font-medium text-green-800">
            {successMessages[query.success]}
          </p>
        </div>
      )}

      {query.error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
          <AlertCircle size={20} className="mt-0.5 text-red-600" />
          <p className="text-sm font-medium text-red-800">
            {errorMessages[query.error] ??
              "Terjadi kesalahan saat memproses laporan."}
          </p>
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm text-gray-500">Kode Laporan</p>
            <h2 className="mt-1 text-xl font-bold text-black">
              {report.reportCode}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Dilaporkan pada {formatDate(report.reportedAt)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${severityStyle(report.severity)}`}
            >
              {severityLabels[report.severity]}
            </span>

            <span
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(report.status)}`}
            >
              {statusLabels[report.status]}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-4">
            <Package size={20} className="text-blue-600" />
            <h2 className="font-semibold text-black">
              Informasi Barang
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs text-gray-500">Nama Barang</p>
              <p className="mt-1 font-medium text-black">
                {report.asset.name}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Kode Inventaris</p>
              <p className="mt-1 font-medium text-black">
                {report.asset.assetCode}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Jenis Pencatatan</p>
              <p className="mt-1 font-medium text-black">
                {report.asset.trackingType === "INDIVIDUAL"
                  ? "Individual"
                  : "Jumlah / Kuantitas"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">
                Jumlah Unit Dilaporkan Rusak
              </p>
              <p className="mt-1 text-lg font-bold text-black">
                {report.quantity} unit
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Lokasi Barang</p>
              <div className="mt-1 flex items-start gap-2 text-sm text-black">
                <Building2
                  size={17}
                  className="mt-0.5 shrink-0 text-gray-500"
                />
                <span>
                  {room
                    ? `${room.name} - ${room.building.name}`
                    : "Lokasi belum tersedia"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-4">
            <ClipboardList size={20} className="text-blue-600" />
            <h2 className="font-semibold text-black">
              Informasi Laporan
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs text-gray-500">Pelapor</p>
              <div className="mt-1 flex items-center gap-2 text-sm font-medium text-black">
                <User size={17} className="text-gray-500" />
                {report.reporter.name}
              </div>
            </div>

            <div>
              <p className="text-xs text-gray-500">Tanggal Laporan</p>
              <div className="mt-1 flex items-center gap-2 text-sm text-black">
                <CalendarDays size={17} className="text-gray-500" />
                {formatDate(report.reportedAt)}
              </div>
            </div>

            <div>
              <p className="text-xs text-gray-500">Tingkat Kerusakan</p>
              <p className="mt-1 font-medium text-black">
                {severityLabels[report.severity]}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Deskripsi Kerusakan</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                {report.description}
              </p>
            </div>
          </div>
        </section>
      </div>

      {report.status === "REPORTED" && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-blue-100 p-2">
              <Play size={20} className="text-blue-700" />
            </div>

            <div className="flex-1">
              <h2 className="font-semibold text-black">
                Mulai Proses Perbaikan
              </h2>
              <p className="mt-1 text-sm text-gray-700">
                Stok barang yang dilaporkan akan dipindahkan dari kondisi
                rusak ke dalam proses pemeliharaan.
              </p>

              <form
                action={startMaintenance.bind(null, report.id)}
                className="mt-4"
              >
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Play size={16} />
                  Mulai Perbaikan
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {report.status === "IN_PROGRESS" && (
        <section className="space-y-5 rounded-xl border border-amber-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-gray-200 pb-4">
            <Wrench size={20} className="text-amber-600" />
            <div>
              <h2 className="font-semibold text-black">
                Proses Pemeliharaan
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Catat setiap tindakan yang dilakukan selama perbaikan.
              </p>
            </div>
          </div>

          <form
            action={addMaintenanceHistory.bind(null, report.id)}
            className="space-y-4"
          >
            <h3 className="font-semibold text-black">
              Tambahkan Riwayat Perbaikan
            </h3>

            <div>
              <label
                htmlFor="action"
                className="mb-1.5 block text-sm font-medium text-black"
              >
                Tindakan Perbaikan
              </label>
              <textarea
                id="action"
                name="action"
                required
                rows={3}
                placeholder="Contoh: Pemeriksaan kondisi perangkat dan penggantian komponen..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="vendorId"
                  className="mb-1.5 block text-sm font-medium text-black"
                >
                  Vendor / Penyedia Jasa
                </label>
                <select
                  id="vendorId"
                  name="vendorId"
                  defaultValue=""
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-blue-500"
                >
                  <option value="">Internal / Tanpa Vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cost"
                  className="mb-1.5 block text-sm font-medium text-black"
                >
                  Biaya Perbaikan (Rp)
                </label>
                <input
                  id="cost"
                  name="cost"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Contoh: 150000"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="performedAt"
                className="mb-1.5 block text-sm font-medium text-black"
              >
                Tanggal Tindakan
              </label>
              <input
                id="performedAt"
                name="performedAt"
                type="datetime-local"
                required
                defaultValue={new Date().toISOString().slice(0, 16)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-blue-500 sm:max-w-sm"
              />
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-1.5 block text-sm font-medium text-black"
              >
                Catatan Tambahan
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                placeholder="Catatan tambahan (opsional)..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Simpan Riwayat
            </button>
          </form>

          <div className="border-t border-gray-200 pt-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-green-100 p-2">
                <Check size={20} className="text-green-700" />
              </div>

              <div className="flex-1">
                <h3 className="font-semibold text-black">
                  Selesaikan Perbaikan
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Gunakan tindakan ini setelah seluruh unit yang dilaporkan
                  selesai diperbaiki. Stok akan dikembalikan ke barang
                  tersedia.
                </p>

                <form
                  action={completeMaintenance.bind(null, report.id)}
                  className="mt-4"
                >
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700"
                  >
                    <CheckCircle2 size={17} />
                    Selesaikan Perbaikan
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-4">
          <Wrench size={20} className="text-blue-600" />
          <div>
            <h2 className="font-semibold text-black">
              Riwayat Pemeliharaan
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Catatan tindakan yang dilakukan terhadap barang.
            </p>
          </div>
        </div>

        {report.histories.length === 0 ? (
          <div className="py-10 text-center">
            <Clock size={30} className="mx-auto text-gray-400" />
            <p className="mt-3 font-medium text-black">
              Belum Ada Riwayat Pemeliharaan
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Tindakan perbaikan belum dicatat untuk laporan ini.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {report.histories.map((history) => (
              <div
                key={history.id}
                className="relative border-l-2 border-blue-200 pb-2 pl-5 last:pb-0"
              >
                <div className="absolute -left-[9px] top-0 rounded-full border-2 border-white bg-blue-600 p-1">
                  <CheckCircle2 size={12} className="text-white" />
                </div>

                <div className="flex flex-col justify-between gap-2 sm:flex-row">
                  <div>
                    <p className="font-semibold text-black">
                      {history.action}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {formatDate(history.performedAt)}
                    </p>
                  </div>

                  <p className="text-sm font-medium text-black">
                    {formatCurrency(history.cost)}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">Dilakukan oleh</p>
                    <p className="mt-1 text-sm text-black">
                      {history.performer.name}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Vendor</p>
                    <p className="mt-1 text-sm text-black">
                      {history.vendor?.name ?? "Internal"}
                    </p>
                  </div>
                </div>

                {history.notes && (
                  <div className="mt-3 rounded-lg bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">Catatan</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
                      {history.notes}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {report.completedAt && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
          <p className="text-sm font-semibold text-green-800">
            Pemeliharaan selesai
          </p>
          <p className="mt-1 text-sm text-green-700">
            Diselesaikan pada {formatDate(report.completedAt)}.
          </p>
        </div>
      )}
    </main>
  );
}

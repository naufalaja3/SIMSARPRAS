
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  Search,
  CalendarDays,
  Package,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
  type AppUserRole,
} from "@/src/lib/asset-access";

// ==========================================
// KONFIGURASI
// ==========================================

const PAGE_SIZE = 20;

const BORROWING_STATUSES = [
  "PENDING",
  "APPROVED",
  "BORROWED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
  "OVERDUE",
] as const;

type BorrowingStatus = (typeof BORROWING_STATUSES)[number];

type BorrowingsPageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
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
    PENDING: "Menunggu Persetujuan",
    APPROVED: "Disetujui",
    BORROWED: "Sedang Dipinjam",
    RETURNED: "Dikembalikan",
    REJECTED: "Ditolak",
    CANCELLED: "Dibatalkan",
    OVERDUE: "Terlambat",
  };

  return labels[status] ?? status;
}

function getStatusStyle(status: string) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800",
    APPROVED: "bg-blue-100 text-blue-800",
    BORROWED: "bg-indigo-100 text-indigo-800",
    RETURNED: "bg-emerald-100 text-emerald-800",
    REJECTED: "bg-red-100 text-red-800",
    CANCELLED: "bg-slate-100 text-slate-700",
    OVERDUE: "bg-orange-100 text-orange-800",
  };

  return styles[status] ?? "bg-slate-100 text-slate-700";
}

function getStatusIcon(status: string) {
  switch (status) {
    case "RETURNED":
      return CheckCircle2;
    case "PENDING":
    case "APPROVED":
      return Clock;
    case "OVERDUE":
      return AlertCircle;
    case "REJECTED":
    case "CANCELLED":
      return XCircle;
    default:
      return Package;
  }
}

function parseDate(value?: string, endOfDay = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(
    `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`
  );

  if (Number.isNaN(date.getTime())) return undefined;

  // Memastikan tanggal benar-benar valid, bukan hasil normalisasi.
  if (date.toISOString().slice(0, 10) !== value) {
    return undefined;
  }

  return date;
}

// ==========================================
// SCOPE PEMINJAMAN
// ==========================================

function getBorrowingScope(role: AppUserRole) {
  const assetScope = getAssetScopeWhere(role);

  // Wakasek dapat melihat seluruh peminjaman.
  if (Object.keys(assetScope).length === 0) {
    return {};
  }

  // Kepala Lab dan Kepala TU hanya dapat melihat
  // peminjaman yang seluruh barangnya berada di unit mereka.
  return {
    items: {
      some: {
        asset: {
          is: assetScope,
        },
      },
      every: {
        asset: {
          is: assetScope,
        },
      },
    },
  };
}

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function BorrowingsReportPage(
  props: BorrowingsPageProps
) {
  return (
    <Suspense fallback={<BorrowingsReportSkeleton />}>
      <BorrowingsReportContent {...props} />
    </Suspense>
  );
}

// ==========================================
// KONTEN LAPORAN
// ==========================================

async function BorrowingsReportContent({
  searchParams,
}: BorrowingsPageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  const search = params.search?.trim() ?? "";

  const selectedStatus = BORROWING_STATUSES.includes(
    params.status as BorrowingStatus
  )
    ? (params.status as BorrowingStatus)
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
  // FILTER DATA
  // ==========================================

  const borrowingScope = getBorrowingScope(user.role);

  const where = {
    ...borrowingScope,

    ...(selectedStatus
      ? {
          status: selectedStatus,
        }
      : {}),

    ...(startDate || endDate
      ? {
          borrowDate: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              borrowingCode: {
                contains: search,
              },
            },
            {
              borrowerName: {
                contains: search,
              },
            },
            {
              borrowerInstitution: {
                contains: search,
              },
            },
            {
              purpose: {
                contains: search,
              },
            },
          ],
        }
      : {}),
  };

  // ==========================================
  // AMBIL DATA
  // ==========================================

  const totalRecords = await prisma.borrowing.count({
    where,
  });

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const borrowings = await prisma.borrowing.findMany({
    where,

    include: {
      items: {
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
              trackingType: true,
            },
          },
        },
      },
    },

    orderBy: {
      borrowDate: "desc",
    },

    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  // ==========================================
  // STATISTIK LAPORAN
  // ==========================================

  const [
    totalBorrowings,
    pendingBorrowings,
    activeBorrowings,
    returnedBorrowings,
    overdueBorrowings,
  ] = await Promise.all([
    prisma.borrowing.count({
      where: borrowingScope,
    }),

    prisma.borrowing.count({
      where: {
        ...borrowingScope,
        status: "PENDING",
      },
    }),

    prisma.borrowing.count({
      where: {
        ...borrowingScope,
        status: {
          in: ["APPROVED", "BORROWED", "OVERDUE"],
        },
      },
    }),

    prisma.borrowing.count({
      where: {
        ...borrowingScope,
        status: "RETURNED",
      },
    }),

    prisma.borrowing.count({
      where: {
        ...borrowingScope,
        status: "OVERDUE",
      },
    }),
  ]);

  const totalItems = borrowings.reduce(
    (total, borrowing) =>
      total +
      borrowing.items.reduce(
        (sum, item) => sum + item.quantity,
        0
      ),
    0
  );

  const totalReturned = borrowings.reduce(
    (total, borrowing) =>
      total +
      borrowing.items.reduce(
        (sum, item) => sum + item.returnedQuantity,
        0
      ),
    0
  );

  // ==========================================
  // URL PAGINATION
  // ==========================================

  function getPageUrl(page: number) {
    const query = new URLSearchParams();

    if (search) query.set("search", search);
    if (selectedStatus) query.set("status", selectedStatus);
    if (from) query.set("from", from);
    if (to) query.set("to", to);

    query.set("page", String(page));

    return `/dashboard/reports/borrowings?${query.toString()}`;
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
            <ClipboardList className="text-blue-700" size={27} />
            Laporan Peminjaman
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Laporan riwayat peminjaman dan pengembalian barang.
          </p>
        </div>

        {managedUnit && (
          <div className="inline-flex w-fit items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
            Unit: {managedUnit === "LABORATORIUM" ? "Laboratorium" : "TU"}
          </div>
        )}
      </div>

      {/* STATISTIK */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Peminjaman"
          value={totalBorrowings}
          icon={ClipboardList}
          color="blue"
        />

        <StatCard
          title="Menunggu Persetujuan"
          value={pendingBorrowings}
          icon={Clock}
          color="amber"
        />

        <StatCard
          title="Masih Berlangsung"
          value={activeBorrowings}
          icon={Package}
          color="indigo"
        />

        <StatCard
          title="Sudah Dikembalikan"
          value={returnedBorrowings}
          icon={CheckCircle2}
          color="emerald"
        />

        <StatCard
          title="Terlambat"
          value={overdueBorrowings}
          icon={AlertCircle}
          color="red"
        />
      </div>

      {/* RINGKASAN DATA */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-3 text-blue-700">
              <Package size={21} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Barang pada halaman ini
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {totalItems.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-50 p-3 text-emerald-700">
              <CheckCircle2 size={21} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Barang dikembalikan pada halaman ini
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {totalReturned.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </div>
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
              placeholder="Kode, nama peminjam, instansi..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
              {BORROWING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {getStatusLabel(status)}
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
              href="/dashboard/reports/borrowings"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </Link>
          </div>
        </form>
      </div>

      {/* TABEL */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
            <h2 className="font-semibold text-slate-900">
            Riwayat Peminjaman
            </h2>
            <p className="mt-1 text-sm text-slate-500">
            Menampilkan {borrowings.length} dari{" "}
            {totalRecords.toLocaleString("id-ID")} transaksi.
            </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
            <div className="mr-2 flex items-center gap-2 text-sm text-slate-500">
            <CalendarDays size={16} />
            Berdasarkan tanggal peminjaman
            </div>

            <a
            href={`/api/reports/borrowings?${new URLSearchParams({
                format: "xlsx",
                ...(search ? { search } : {}),
                ...(selectedStatus ? { status: selectedStatus } : {}),
                ...(from ? { from } : {}),
                ...(to ? { to } : {}),
            }).toString()}`}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
            <FileText size={16} />
            Export Excel
            </a>

            <a
            href={`/api/reports/borrowings?${new URLSearchParams({
                format: "pdf",
                ...(search ? { search } : {}),
                ...(selectedStatus ? { status: selectedStatus } : {}),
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


        {borrowings.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4">
              <FileText size={30} className="text-slate-400" />
            </div>

            <h3 className="font-semibold text-slate-900">
              Data tidak ditemukan
            </h3>

            <p className="mt-1 max-w-md text-sm text-slate-500">
              Belum ada transaksi peminjaman yang sesuai dengan filter
              yang dipilih.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Transaksi</th>
                    <th className="px-5 py-3 font-semibold">Peminjam</th>
                    <th className="px-5 py-3 font-semibold">Tanggal</th>
                    <th className="px-5 py-3 font-semibold">Barang</th>
                    <th className="px-5 py-3 font-semibold">Pengembalian</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Detail
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {borrowings.map((borrowing) => {
                    const itemQuantity = borrowing.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0
                    );

                    const returnedQuantity = borrowing.items.reduce(
                      (sum, item) => sum + item.returnedQuantity,
                      0
                    );

                    const StatusIcon = getStatusIcon(borrowing.status);

                    return (
                      <tr
                        key={borrowing.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {borrowing.borrowingCode}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatDateTime(borrowing.borrowDate)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {borrowing.borrowerName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {borrowing.borrowerInstitution || "Umum"}
                          </p>
                          <p className="mt-1 max-w-[220px] truncate text-xs text-slate-500">
                            {borrowing.purpose}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-slate-700">
                            Pinjam: {formatDate(borrowing.borrowDate)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Batas: {formatDate(borrowing.expectedReturnDate)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {itemQuantity.toLocaleString("id-ID")} unit
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {borrowing.items.length} jenis barang
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {returnedQuantity.toLocaleString("id-ID")} /{" "}
                            {itemQuantity.toLocaleString("id-ID")}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Unit dikembalikan
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                              borrowing.status
                            )}`}
                          >
                            <StatusIcon size={13} />
                            {getStatusLabel(borrowing.status)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/dashboard/borrowings/${borrowing.id}`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                          >
                            Lihat Detail
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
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
        Catatan: Statistik menunjukkan seluruh transaksi sesuai unit
        pengguna. Ringkasan jumlah barang di atas mengikuti data pada
        halaman aktif setelah filter diterapkan.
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
  color: "blue" | "amber" | "indigo" | "emerald" | "red";
}) {
  const colorStyles = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{title}</p>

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
// SKELETON
// ==========================================

function BorrowingsReportSkeleton() {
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
      <div className="h-96 rounded-xl bg-slate-200" />
    </div>
  );
}

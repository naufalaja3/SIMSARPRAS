
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ClipboardList,
  Plus,
  Search,
  Package,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import { updateOverdueBorrowings } from "@/src/lib/borrowing-overdue";
import {
  requireAssetUser,
  getAssetScopeWhere,
  type AppUserRole,
} from "@/src/lib/asset-access";

type BorrowingsPageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
  }>;
};

const statusOptions = [
  { value: "BORROWED", label: "Sedang Dipinjam" },
  { value: "RETURNED", label: "Sudah Dikembalikan" },
  { value: "OVERDUE", label: "Terlambat" },
  { value: "PENDING", label: "Menunggu Persetujuan" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

const statusStyles: Record<string, string> = {
  BORROWED: "bg-blue-100 text-blue-700",
  RETURNED: "bg-green-100 text-green-700",
  OVERDUE: "bg-red-100 text-red-700",
  PENDING: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-indigo-100 text-indigo-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-700",
};

const statusLabels: Record<string, string> = {
  BORROWED: "Sedang Dipinjam",
  RETURNED: "Dikembalikan",
  OVERDUE: "Terlambat",
  PENDING: "Menunggu Persetujuan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * FILTER TRANSAKSI BERDASARKAN UNIT PENGELOLA
 *
 * WAKASEK_SARPRAS:
 * - Dapat melihat seluruh transaksi.
 *
 * KEPALA_LAB:
 * - Hanya melihat transaksi yang seluruh barangnya
 *   berasal dari unit LABORATORIUM.
 *
 * KEPALA_TU:
 * - Hanya melihat transaksi yang seluruh barangnya
 *   berasal dari unit TU.
 *
 * Transaksi campuran tidak ditampilkan kepada
 * Kepala Lab maupun Kepala TU.
 */
function getBorrowingScope(role: AppUserRole) {
  const assetScope = getAssetScopeWhere(role);

  // WAKASEK_SARPRAS dapat melihat seluruh transaksi.
  if (Object.keys(assetScope).length === 0) {
    return {};
  }

  return {
    items: {
      // Minimal harus memiliki satu barang dari unitnya.
      some: {
        asset: {
          is: assetScope,
        },
      },

      // Seluruh barang dalam transaksi harus berasal
      // dari unit yang sama.
      every: {
        asset: {
          is: assetScope,
        },
      },
    },
  };
}

async function BorrowingsContent({
  searchParams,
}: BorrowingsPageProps) {
  await connection();

  const user = await requireAssetUser();

  // Periksa dan perbarui status peminjaman yang terlambat.
  await updateOverdueBorrowings(user.id, user.role);

  const params = await searchParams;

  const search = params.search?.trim() ?? "";

  const selectedStatus = statusOptions.some(
    (item) => item.value === params.status,
  )
    ? params.status
    : "";

  const scopeWhere = getBorrowingScope(user.role);
  const assetScope = getAssetScopeWhere(user.role);

  const searchWhere = search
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
    : {};

  const statusWhere = selectedStatus
    ? {
        status: selectedStatus as
          | "PENDING"
          | "APPROVED"
          | "BORROWED"
          | "RETURNED"
          | "REJECTED"
          | "CANCELLED"
          | "OVERDUE",
      }
    : {};

  const where = {
    AND: [scopeWhere, searchWhere, statusWhere],
  };

  const [
    borrowings,
    totalBorrowings,
    activeBorrowings,
    returnedBorrowings,
    overdueBorrowings,
  ] = await Promise.all([
    prisma.borrowing.findMany({
      where,
      include: {
        borrower: {
          select: {
            id: true,
            name: true,
          },
        },
        recorder: {
          select: {
            id: true,
            name: true,
          },
        },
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
      take: 100,
    }),

    prisma.borrowing.count({
      where: scopeWhere,
    }),

    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: {
              in: ["BORROWED", "OVERDUE"],
            },
          },
        ],
      },
    }),

    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: "RETURNED",
          },
        ],
      },
    }),

    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: "OVERDUE",
          },
        ],
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
              <ClipboardList size={23} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Peminjaman Barang
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Kelola transaksi peminjaman dan pengembalian barang.
              </p>
            </div>
          </div>
        </div>

        <Link
          href="/dashboard/borrowings/create"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Catat Peminjaman
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Transaksi"
          value={totalBorrowings}
          icon={<ClipboardList size={20} />}
          color="blue"
        />

        <StatCard
          title="Sedang Dipinjam"
          value={activeBorrowings}
          icon={<Package size={20} />}
          color="indigo"
        />

        <StatCard
          title="Sudah Dikembalikan"
          value={returnedBorrowings}
          icon={<CheckCircle2 size={20} />}
          color="green"
        />

        <StatCard
          title="Terlambat"
          value={overdueBorrowings}
          icon={<AlertTriangle size={20} />}
          color="red"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 p-4">
          <form
            method="GET"
            className="flex flex-col gap-3 md:flex-row"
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
                placeholder="Cari kode, nama peminjam, instansi, atau keperluan..."
                className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <select
              name="status"
              defaultValue={selectedStatus}
              className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Semua Status</option>

              {statusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800"
            >
              Cari
            </button>

            {(search || selectedStatus) && (
              <Link
                href="/dashboard/borrowings"
                className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Reset
              </Link>
            )}
          </form>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <h2 className="font-semibold text-gray-900">
              Riwayat Peminjaman
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Menampilkan maksimal 100 transaksi terbaru.
            </p>
          </div>

          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
            {borrowings.length} transaksi
          </span>
        </div>

        {borrowings.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <ClipboardList size={26} />
            </div>

            <h3 className="font-semibold text-gray-900">
              Belum Ada Transaksi
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              {search || selectedStatus
                ? "Tidak ada transaksi yang sesuai dengan pencarian."
                : "Belum ada transaksi peminjaman barang yang tercatat."}
            </p>

            {!search && !selectedStatus && (
              <Link
                href="/dashboard/borrowings/create"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={17} />
                Catat Peminjaman
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">
                    Kode Transaksi
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Peminjam
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Barang
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Tanggal Pinjam
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Batas Pengembalian
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Dicatat Oleh
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Detail
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {borrowings.map((borrowing) => {
                  const totalQuantity = borrowing.items.reduce(
                    (total, item) => total + item.quantity,
                    0,
                  );

                  const returnedQuantity = borrowing.items.reduce(
                    (total, item) =>
                      total + item.returnedQuantity,
                    0,
                  );

                  return (
                    <tr
                      key={borrowing.id}
                      className="transition hover:bg-gray-50"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-gray-900">
                          {borrowing.borrowingCode}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatDateTime(borrowing.borrowDate)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-gray-900">
                          {borrowing.borrowerName ||
                            borrowing.borrower?.name ||
                            "-"}
                        </p>

                        {borrowing.borrowerInstitution && (
                          <p className="mt-1 text-xs text-gray-500">
                            {borrowing.borrowerInstitution}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-gray-900">
                          {borrowing.items.length} jenis barang
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {returnedQuantity} dari {totalQuantity} unit
                          dikembalikan
                        </p>
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {formatDate(borrowing.borrowDate)}
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {formatDate(borrowing.expectedReturnDate)}
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {borrowing.recorder?.name ?? "-"}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                            statusStyles[borrowing.status] ??
                            "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {statusLabels[borrowing.status] ??
                            borrowing.status}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/dashboard/borrowings/${borrowing.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        >
                          Lihat
                          <ArrowUpRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: "blue" | "indigo" | "green" | "red";
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>

        <div className={`rounded-lg p-2 ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-gray-900">
        {value.toLocaleString("id-ID")}
      </p>
    </div>
  );
}

export default function BorrowingsPage(props: BorrowingsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memuat data peminjaman...
        </div>
      }
    >
      <BorrowingsContent {...props} />
    </Suspense>
  );
}

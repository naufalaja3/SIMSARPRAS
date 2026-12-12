
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ClipboardList,
  Clock,
  Package,
  CheckCircle,
  Search,
  Eye,
  Plus,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

type BorrowingsPageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
  }>;
};

const allowedStatuses = [
  "PENDING",
  "APPROVED",
  "BORROWED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
  "OVERDUE",
] as const;

type BorrowingStatus = (typeof allowedStatuses)[number];

const statusLabels: Record<BorrowingStatus, string> = {
  PENDING: "Menunggu Persetujuan",
  APPROVED: "Disetujui",
  BORROWED: "Sedang Dipinjam",
  RETURNED: "Dikembalikan",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
  OVERDUE: "Terlambat",
};

const statusColors: Record<BorrowingStatus, string> = {
  PENDING: "bg-yellow-50 text-yellow-700",
  APPROVED: "bg-blue-50 text-blue-700",
  BORROWED: "bg-indigo-50 text-indigo-700",
  RETURNED: "bg-green-50 text-green-700",
  REJECTED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
  OVERDUE: "bg-orange-50 text-orange-700",
};

async function BorrowingsContent({
  searchParams,
}: BorrowingsPageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const currentUser = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      name: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  const allowedRoles = [
    "ADMIN",
    "SARPRAS",
    "TEACHER",
    "PRINCIPAL",
  ];

  if (
    !currentUser ||
    !allowedRoles.includes(currentUser.role) ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const search = params.search?.trim() ?? "";
  const requestedStatus = params.status ?? "";

  const validStatus = allowedStatuses.includes(
    requestedStatus as BorrowingStatus
  )
    ? (requestedStatus as BorrowingStatus)
    : "";

  // TEACHER hanya dapat melihat pengajuannya sendiri.
  // Role lainnya dapat melihat seluruh data.
  const baseWhere =
    currentUser.role === "TEACHER"
      ? {
          borrowerId: currentUser.id,
        }
      : {};

  const where = {
    ...baseWhere,

    ...(search
      ? {
          OR: [
            {
              borrowingCode: {
                contains: search,
              },
            },
            {
              purpose: {
                contains: search,
              },
            },
            {
              borrower: {
                name: {
                  contains: search,
                },
              },
            },
          ],
        }
      : {}),

    ...(validStatus
      ? {
          status: validStatus,
        }
      : {}),
  };

  const [
    borrowings,
    totalBorrowings,
    pendingBorrowings,
    activeBorrowings,
    returnedBorrowings,
  ] = await Promise.all([
    prisma.borrowing.findMany({
      where,
      include: {
        borrower: {
          select: {
            name: true,
            username: true,
          },
        },
        approver: {
          select: {
            name: true,
          },
        },
        items: {
          include: {
            asset: {
              select: {
                name: true,
                assetCode: true,
              },
            },
          },
        },
      },
      orderBy: {
        borrowDate: "desc",
      },
    }),

    prisma.borrowing.count({
      where: baseWhere,
    }),

    prisma.borrowing.count({
      where: {
        ...baseWhere,
        status: "PENDING",
      },
    }),

    prisma.borrowing.count({
      where: {
        ...baseWhere,
        status: "BORROWED",
      },
    }),

    prisma.borrowing.count({
      where: {
        ...baseWhere,
        status: "RETURNED",
      },
    }),
  ]);

  const hasFilters = Boolean(search || validStatus);

  const isTeacher = currentUser.role === "TEACHER";
  const isPrincipal = currentUser.role === "PRINCIPAL";

  const pageTitle = isTeacher
    ? "Pengajuan Peminjaman"
    : isPrincipal
      ? "Monitoring Peminjaman"
      : "Manajemen Peminjaman";

  const pageDescription = isTeacher
    ? "Lihat dan pantau pengajuan peminjaman barang milik Anda."
    : isPrincipal
      ? "Pantau seluruh aktivitas peminjaman barang sekolah."
      : "Kelola pengajuan dan aktivitas peminjaman barang sekolah.";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {pageTitle}
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {pageDescription}
          </p>
        </div>

        {isTeacher && (
          <Link
            href="/dashboard/borrowings/create"
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Ajukan Peminjaman
          </Link>
        )}
      </div>

      {/* Statistik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <ClipboardList size={24} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Total Peminjaman
              </p>

              <p className="text-2xl font-bold text-gray-900">
                {totalBorrowings}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-yellow-50 p-3 text-yellow-600">
              <Clock size={24} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Menunggu Persetujuan
              </p>

              <p className="text-2xl font-bold text-yellow-600">
                {pendingBorrowings}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <Package size={24} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Sedang Dipinjam
              </p>

              <p className="text-2xl font-bold text-indigo-600">
                {activeBorrowings}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <CheckCircle size={24} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Sudah Dikembalikan
              </p>

              <p className="text-2xl font-bold text-green-600">
                {returnedBorrowings}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Peminjaman */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Daftar Peminjaman
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Data pengajuan dan aktivitas peminjaman barang.
          </p>

          {/* Pencarian dan Filter */}
          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <form
              action="/dashboard/borrowings"
              method="GET"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <div className="min-w-0 flex-1">
                <div className="relative">
                  <Search
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="text"
                    name="search"
                    defaultValue={search}
                    placeholder="Cari kode, nama peminjam, atau keperluan..."
                    className="h-[48px] w-full rounded-xl border border-gray-300 bg-white pl-11 pr-4 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="w-full sm:w-[220px]">
                <select
                  name="status"
                  defaultValue={validStatus}
                  aria-label="Filter status peminjaman"
                  className="h-[48px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Status</option>

                  {allowedStatuses.map((status) => (
                    <option key={status} value={status}>
                      {statusLabels[status]}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="h-[48px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Cari
              </button>

              <Link
                href="/dashboard/borrowings"
                className="flex h-[48px] items-center justify-center rounded-xl border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Reset
              </Link>
            </form>
          </div>

          {hasFilters && (
            <div className="mt-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
              Menampilkan{" "}
              <strong>{borrowings.length}</strong> data dari{" "}
              <strong>{totalBorrowings}</strong> total peminjaman.
            </div>
          )}
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full text-center text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">No.</th>
                <th className="px-5 py-4">Kode Peminjaman</th>
                <th className="px-5 py-4">Peminjam</th>
                <th className="px-5 py-4">Keperluan</th>
                <th className="px-5 py-4">Jumlah Barang</th>
                <th className="px-5 py-4">Tanggal Pinjam</th>
                <th className="px-5 py-4">Batas Kembali</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {borrowings.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-gray-500"
                  >
                    {hasFilters
                      ? "Tidak ada peminjaman yang sesuai dengan pencarian atau filter."
                      : "Belum ada data peminjaman."}
                  </td>
                </tr>
              ) : (
                borrowings.map((borrowing, index) => (
                  <tr
                    key={borrowing.id}
                    className="transition hover:bg-gray-50"
                  >
                    <td className="px-5 py-4 text-gray-500">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700">
                        {borrowing.borrowingCode}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {borrowing.borrower.name}

                      <p className="mt-1 text-xs text-gray-500">
                        @{borrowing.borrower.username}
                      </p>
                    </td>

                    <td className="max-w-[220px] px-5 py-4 text-gray-700">
                      <p className="line-clamp-2">
                        {borrowing.purpose}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {borrowing.items.length} barang
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {borrowing.borrowDate.toLocaleDateString(
                        "id-ID",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {borrowing.expectedReturnDate.toLocaleDateString(
                        "id-ID",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-semibold ${
                          statusColors[borrowing.status]
                        }`}
                      >
                        {statusLabels[borrowing.status]}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center">
                        <Link
                          href={`/dashboard/borrowings/${borrowing.id}`}
                          className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
                        >
                          <Eye size={14} />
                          Detail
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function BorrowingsPage(props: BorrowingsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat data peminjaman...
        </div>
      }
    >
      <BorrowingsContent searchParams={props.searchParams} />
    </Suspense>
  );
}

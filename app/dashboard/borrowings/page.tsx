
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ClipboardList,
  Plus,
  Search,
  Package,
  CheckCircle2,
  ArrowUpRight,
  History,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  type AppUserRole,
} from "@/src/lib/asset-access";

type BorrowingsPageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
    activePage?: string;
    historyPage?: string;
  }>;
};

const ITEMS_PER_PAGE = 5;

const statusOptions = [
  { value: "BORROWED", label: "Sedang Dipinjam" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "RETURNED", label: "Sudah Dikembalikan" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

const visibleStatuses = [
  "BORROWED",
  "APPROVED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
] as const;

const statusLabels: Record<string, string> = {
  BORROWED: "Sedang Dipinjam",
  RETURNED: "Dikembalikan",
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

function getBorrowingScope(role: AppUserRole) {
  const assetScope = getAssetScopeWhere(role);

  if (Object.keys(assetScope).length === 0) {
    return {};
  }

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

// Tipe data mengikuti include yang digunakan pada query.
const borrowingInclude = {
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
} satisfies Prisma.BorrowingInclude;

type BorrowingTableItem = Prisma.BorrowingGetPayload<{
  include: typeof borrowingInclude;
}>;

function Pagination({
  currentPage,
  totalPages,
  baseUrl,
  pageParam,
}: {
  currentPage: number;
  totalPages: number;
  baseUrl: string;
  pageParam: "activePage" | "historyPage";
}) {
  if (totalPages <= 1) return null;

  function getPageUrl(page: number) {
    const separator = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${separator}${pageParam}=${page}`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3">
      <p className="text-xs text-gray-500">
        Halaman {currentPage} dari {totalPages}
      </p>

      <div className="flex items-center gap-1">
        <Link
          href={getPageUrl(currentPage - 1)}
          aria-disabled={currentPage === 1}
          className={`inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium ${
            currentPage === 1
              ? "pointer-events-none opacity-40"
              : "text-gray-700 hover:bg-gray-50"
          }`}
        >
          <ChevronLeft size={14} />
          Sebelumnya
        </Link>

        {Array.from({ length: totalPages }, (_, index) => index + 1).map(
          (page) => (
            <Link
              key={page}
              href={getPageUrl(page)}
              className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold ${
                currentPage === page
                  ? "bg-blue-600 text-white"
                  : "border border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {page}
            </Link>
          ),
        )}

        <Link
          href={getPageUrl(currentPage + 1)}
          aria-disabled={currentPage === totalPages}
          className={`inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium ${
            currentPage === totalPages
              ? "pointer-events-none opacity-40"
              : "text-gray-700 hover:bg-gray-50"
          }`}
        >
          Berikutnya
          <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  );
}

function BorrowingTable({
  items,
  emptyTitle,
  emptyDescription,
  currentPage,
  totalPages,
  baseUrl,
  pageParam,
}: {
  items: BorrowingTableItem[];
  emptyTitle: string;
  emptyDescription: string;
  currentPage: number;
  totalPages: number;
  baseUrl: string;
  pageParam: "activePage" | "historyPage";
}) {
  if (items.length === 0) {
    return (
      <div className="px-4 py-12 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <ClipboardList size={26} />
        </div>

        <h3 className="font-semibold text-gray-900">
          {emptyTitle}
        </h3>

        <p className="mt-1 text-sm text-gray-500">
          {emptyDescription}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="w-full">
        <table className="w-full table-fixed text-left text-xs">
          <thead className="bg-gray-50 text-[10px] uppercase text-gray-500">
            <tr>
              <th className="w-[24%] px-2 py-3 font-semibold">
                Kode
              </th>
              <th className="w-[25%] px-2 py-3 font-semibold">
                Peminjam
              </th>
              <th className="w-[15%] px-2 py-3 font-semibold">
                Barang
              </th>
              <th className="w-[18%] px-2 py-3 font-semibold">
                Tanggal
              </th>
              <th className="w-[18%] px-2 py-3 text-center font-semibold">
                Detail
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {items.map((borrowing) => {
              const totalQuantity = borrowing.items.reduce(
                (total, item) => total + item.quantity,
                0,
              );

              const returnedQuantity = borrowing.items.reduce(
                (total, item) => total + item.returnedQuantity,
                0,
              );

              return (
                <tr key={borrowing.id} className="hover:bg-gray-50">
                  <td className="break-words px-2 py-3 align-top">
                    <p className="font-semibold text-gray-900">
                      {borrowing.borrowingCode}
                    </p>

                    <span className="mt-1 inline-block rounded-full bg-gray-100 px-2 py-1 text-[10px] font-semibold leading-tight text-gray-700">
                      {statusLabels[borrowing.status] ?? borrowing.status}
                    </span>
                  </td>

                  <td className="break-words px-2 py-3 align-top">
                    <p className="font-medium text-gray-900">
                      {borrowing.borrowerName ||
                        borrowing.borrower?.name ||
                        "-"}
                    </p>

                    {borrowing.borrowerInstitution && (
                      <p className="mt-1 text-[10px] text-gray-500">
                        {borrowing.borrowerInstitution}
                      </p>
                    )}
                  </td>

                  <td className="px-2 py-3 align-top">
                    <p className="font-medium text-gray-900">
                      {borrowing.items.length} jenis
                    </p>

                    <p className="mt-1 text-[10px] text-gray-500">
                      {returnedQuantity}/{totalQuantity} unit kembali
                    </p>
                  </td>

                  <td className="break-words px-2 py-3 align-top text-gray-600">
                    <p>{formatDate(borrowing.borrowDate)}</p>
                    <p className="mt-1 text-[10px] text-gray-500">
                      Batas:
                    </p>
                    <p className="text-[10px]">
                      {formatDate(borrowing.expectedReturnDate)}
                    </p>
                  </td>

                  <td className="px-2 py-3 text-center align-top">
                    <Link
                      href={`/dashboard/borrowings/${borrowing.id}`}
                      className="inline-flex items-center justify-center rounded-lg border border-gray-200 p-2 text-gray-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      title="Lihat detail"
                    >
                      <ArrowUpRight size={15} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        baseUrl={baseUrl}
        pageParam={pageParam}
      />
    </>
  );
}

async function BorrowingsContent({
  searchParams,
}: BorrowingsPageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const search = params.search?.trim() ?? "";

  const selectedStatus = statusOptions.some(
    (item) => item.value === params.status,
  )
    ? params.status
    : "";

  const activePage = Math.max(
    1,
    Number.parseInt(params.activePage ?? "1", 10) || 1,
  );

  const historyPage = Math.max(
    1,
    Number.parseInt(params.historyPage ?? "1", 10) || 1,
  );

  const scopeWhere = getBorrowingScope(user.role);
  const assetScope = getAssetScopeWhere(user.role);

  const searchWhere: Prisma.BorrowingWhereInput = search
    ? {
        OR: [
          { borrowingCode: { contains: search } },
          { borrowerName: { contains: search } },
          { borrowerInstitution: { contains: search } },
          { purpose: { contains: search } },
        ],
      }
    : {};

  const statusWhere: Prisma.BorrowingWhereInput = selectedStatus
    ? {
        status: selectedStatus as
          | "BORROWED"
          | "APPROVED"
          | "RETURNED"
          | "REJECTED"
          | "CANCELLED",
      }
    : {
        status: {
          in: [...visibleStatuses],
        },
      };

  const baseWhere: Prisma.BorrowingWhereInput = {
    AND: [
      scopeWhere as Prisma.BorrowingWhereInput,
      searchWhere,
      statusWhere,
    ],
  };

  const activeWhere: Prisma.BorrowingWhereInput = {
    AND: [
      baseWhere,
      {
        status: {
          in: ["BORROWED", "APPROVED"],
        },
      },
    ],
  };

  const historyWhere: Prisma.BorrowingWhereInput = {
    AND: [
      baseWhere,
      {
        status: {
          in: ["RETURNED", "REJECTED", "CANCELLED"],
        },
      },
    ],
  };

  const include = {
    ...borrowingInclude,
    items: {
      where: {
        asset: {
          is: assetScope,
        },
      },
      include: borrowingInclude.items.include,
    },
  } satisfies Prisma.BorrowingInclude;

  type ScopedBorrowing = Prisma.BorrowingGetPayload<{
    include: typeof include;
  }>;

  const [
    activeCount,
    historyCount,
    totalBorrowings,
    activeBorrowings,
    returnedBorrowings,
  ] = await Promise.all([
    prisma.borrowing.count({ where: activeWhere }),
    prisma.borrowing.count({ where: historyWhere }),
    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere as Prisma.BorrowingWhereInput,
          { status: { in: [...visibleStatuses] } },
        ],
      },
    }),
    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere as Prisma.BorrowingWhereInput,
          { status: { in: ["BORROWED", "APPROVED"] } },
        ],
      },
    }),
    prisma.borrowing.count({
      where: {
        AND: [
          scopeWhere as Prisma.BorrowingWhereInput,
          { status: "RETURNED" },
        ],
      },
    }),
  ]);

  const activeTotalPages = Math.max(
    1,
    Math.ceil(activeCount / ITEMS_PER_PAGE),
  );

  const historyTotalPages = Math.max(
    1,
    Math.ceil(historyCount / ITEMS_PER_PAGE),
  );

  const safeActivePage = Math.min(activePage, activeTotalPages);
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);

  const [activeList, historyList] = await Promise.all([
    prisma.borrowing.findMany({
      where: activeWhere,
      include,
      orderBy: { borrowDate: "desc" },
      skip: (safeActivePage - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
    }),
    prisma.borrowing.findMany({
      where: historyWhere,
      include,
      orderBy: { borrowDate: "desc" },
      skip: (safeHistoryPage - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
    }),
  ]);

  const query = new URLSearchParams();

  if (search) query.set("search", search);
  if (selectedStatus) query.set("status", selectedStatus);

  const baseUrl = `/dashboard/borrowings${
    query.toString() ? `?${query.toString()}` : ""
  }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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

        <Link
          href="/dashboard/borrowings/create"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Catat Peminjaman
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="p-4">
          <form method="GET" className="flex flex-col gap-3 md:flex-row">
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
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                <Package size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900">
                  Barang Sedang Dipinjam
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Transaksi berlangsung atau disetujui.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
              {activeCount}
            </span>
          </div>

          <BorrowingTable
            items={activeList as ScopedBorrowing[]}
            emptyTitle="Tidak Ada Barang Dipinjam"
            emptyDescription="Belum ada transaksi peminjaman yang sedang berlangsung."
            currentPage={safeActivePage}
            totalPages={activeTotalPages}
            baseUrl={baseUrl}
            pageParam="activePage"
          />
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-100 p-2 text-green-700">
                <History size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900">
                  Barang Dikembalikan / Ditolak
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Riwayat transaksi selesai atau ditolak.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
              {historyCount}
            </span>
          </div>

          <BorrowingTable
            items={historyList as ScopedBorrowing[]}
            emptyTitle="Belum Ada Riwayat"
            emptyDescription="Riwayat transaksi akan muncul di sini."
            currentPage={safeHistoryPage}
            totalPages={historyTotalPages}
            baseUrl={baseUrl}
            pageParam="historyPage"
          />
        </section>
      </div>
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
  color: "blue" | "indigo" | "green";
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-green-50 text-green-600",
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

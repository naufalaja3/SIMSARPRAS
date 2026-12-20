
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeftRight,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  History,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  XCircle,
} from "lucide-react";
import { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getManagedUnit,
  type AppUserRole,
} from "@/src/lib/asset-access";

type MutationsPageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
    activePage?: string;
    historyPage?: string;
  }>;
};

const ITEMS_PER_PAGE = 5;

const statusOptions = [
  { value: "PENDING", label: "Menunggu Persetujuan" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "COMPLETED", label: "Selesai" },
  { value: "REJECTED", label: "Ditolak" },
];

const visibleStatuses = [
  "PENDING",
  "APPROVED",
  "COMPLETED",
  "REJECTED",
] as const;

const statusLabels: Record<string, string> = {
  PENDING: "Menunggu Persetujuan",
  APPROVED: "Disetujui",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getStatusStyle(status: string) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-700",
    APPROVED: "bg-blue-100 text-blue-700",
    COMPLETED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
  };

  return styles[status] ?? "bg-gray-100 text-gray-700";
}

/**
 * WAKASEK dapat melihat seluruh mutasi.
 *
 * KEPALA_LAB dan KEPALA_TU hanya dapat melihat
 * mutasi yang memiliki ruang asal atau tujuan
 * di unit pengelolaannya.
 */
function getMutationScope(
  role: AppUserRole,
): Prisma.MutationWhereInput {
  const managedUnit = getManagedUnit(role);

  if (!managedUnit) {
    return {};
  }

  return {
    items: {
      some: {
        AND: [
          {
            sourceRoom: {
              is: {
                managementUnit: managedUnit,
              },
            },
          },
          {
            destinationRoom: {
              is: {
                managementUnit: managedUnit,
              },
            },
          },
        ],
      },
      every: {
        AND: [
          {
            sourceRoom: {
              is: {
                managementUnit: managedUnit,
              },
            },
          },
          {
            destinationRoom: {
              is: {
                managementUnit: managedUnit,
              },
            },
          },
        ],
      },
    },
  };
}

function getMutationItemScope(
  role: AppUserRole,
): Prisma.MutationItemWhereInput {
  const managedUnit = getManagedUnit(role);

  if (!managedUnit) {
    return {};
  }

  return {
    AND: [
      {
        sourceRoom: {
          is: {
            managementUnit: managedUnit,
          },
        },
      },
      {
        destinationRoom: {
          is: {
            managementUnit: managedUnit,
          },
        },
      },
    ],
  };
}

const mutationInclude = {
  requester: {
    select: {
      id: true,
      name: true,
    },
  },
  approver: {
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
      sourceRoom: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
      destinationRoom: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    },
  },
} satisfies Prisma.MutationInclude;

type MutationTableItem = Prisma.MutationGetPayload<{
  include: typeof mutationInclude;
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
    const query = new URLSearchParams(
      baseUrl.split("?")[1] ?? "",
    );

    query.set(pageParam, String(page));

    return `/dashboard/mutations?${query.toString()}`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3">
      <p className="text-xs text-gray-500">
        Halaman {currentPage} dari {totalPages}
      </p>

      <div className="flex items-center gap-1">
        <Link
          href={getPageUrl(Math.max(1, currentPage - 1))}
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

        {Array.from(
          { length: totalPages },
          (_, index) => index + 1,
        ).map((page) => (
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
        ))}

        <Link
          href={getPageUrl(
            Math.min(totalPages, currentPage + 1),
          )}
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

function MutationTable({
  items,
  emptyTitle,
  emptyDescription,
  currentPage,
  totalPages,
  baseUrl,
  pageParam,
}: {
  items: MutationTableItem[];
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
          <ArrowLeftRight size={26} />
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
      <div className="w-full overflow-x-auto">
        <table className="w-full table-fixed text-left text-xs">
          <thead className="bg-gray-50 text-[10px] uppercase text-gray-500">
            <tr>
              <th className="w-[29%] px-2 py-3 font-semibold">
                Kode Mutasi
              </th>
              <th className="w-[24%] px-2 py-3 font-semibold">
                Pemohon
              </th>
              <th className="w-[19%] px-2 py-3 font-semibold">
                Barang
              </th>
              <th className="w-[17%] px-2 py-3 font-semibold">
                Tanggal
              </th>
              <th className="w-[11%] px-2 py-3 text-center font-semibold">
                Detail
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {items.map((mutation) => {
              const totalQuantity = mutation.items.reduce(
                (total, item) => total + item.quantity,
                0,
              );

              return (
                <tr
                  key={mutation.id}
                  className="hover:bg-gray-50"
                >
                  <td className="break-words px-2 py-3 align-top">
                    <p className="font-semibold text-gray-900">
                      {mutation.mutationCode}
                    </p>

                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-1 text-[10px] font-semibold leading-tight ${getStatusStyle(
                        mutation.status,
                      )}`}
                    >
                      {statusLabels[mutation.status] ??
                        mutation.status}
                    </span>
                  </td>

                  <td className="break-words px-2 py-3 align-top">
                    <p className="font-medium text-gray-900">
                      {mutation.requester?.name ?? "-"}
                    </p>

                    {mutation.approver && (
                      <p className="mt-1 text-[10px] text-gray-500">
                        Pemroses: {mutation.approver.name}
                      </p>
                    )}
                  </td>

                  <td className="px-2 py-3 align-top">
                    <p className="font-medium text-gray-900">
                      {mutation.items.length} jenis
                    </p>

                    <p className="mt-1 text-[10px] text-gray-500">
                      {totalQuantity.toLocaleString("id-ID")} unit
                    </p>
                  </td>

                  <td className="break-words px-2 py-3 align-top text-gray-600">
                    {formatDate(mutation.mutationDate)}
                  </td>

                  <td className="px-2 py-3 text-center align-top">
                    <Link
                      href={`/dashboard/mutations/${mutation.id}`}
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

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: "blue" | "amber" | "green" | "red";
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">
          {title}
        </p>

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

async function MutationsContent({
  searchParams,
}: MutationsPageProps) {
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

  const scopeWhere = getMutationScope(user.role);
  const itemScope = getMutationItemScope(user.role);

  const searchWhere: Prisma.MutationWhereInput = search
    ? {
        OR: [
          {
            mutationCode: {
              contains: search,
            },
          },
          {
            reason: {
              contains: search,
            },
          },
          {
            notes: {
              contains: search,
            },
          },
          {
            items: {
              some: {
                asset: {
                  is: {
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
    : {};

  const statusWhere: Prisma.MutationWhereInput =
    selectedStatus
      ? {
          status: selectedStatus as
            | "PENDING"
            | "APPROVED"
            | "COMPLETED"
            | "REJECTED",
        }
      : {
          status: {
            in: [...visibleStatuses],
          },
        };

  const baseWhere: Prisma.MutationWhereInput = {
    AND: [
      scopeWhere,
      searchWhere,
      statusWhere,
    ],
  };

  const activeWhere: Prisma.MutationWhereInput = {
    AND: [
      baseWhere,
      {
        status: {
          in: ["PENDING", "APPROVED"],
        },
      },
    ],
  };

  const historyWhere: Prisma.MutationWhereInput = {
    AND: [
      baseWhere,
      {
        status: {
          in: ["COMPLETED", "REJECTED"],
        },
      },
    ],
  };

  const include = {
    ...mutationInclude,
    items: {
      where: itemScope,
      include: mutationInclude.items.include,
    },
  } satisfies Prisma.MutationInclude;

  type ScopedMutation = Prisma.MutationGetPayload<{
    include: typeof include;
  }>;

  const [
    activeCount,
    historyCount,
    totalCount,
    pendingCount,
    approvedCount,
    completedCount,
    rejectedCount,
    activeList,
    historyList,
  ] = await Promise.all([
    prisma.mutation.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: {
              in: ["PENDING", "APPROVED"],
            },
          },
        ],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: {
              in: ["COMPLETED", "REJECTED"],
            },
          },
        ],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [
          scopeWhere,
          {
            status: {
              in: [...visibleStatuses],
            },
          },
        ],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [scopeWhere, { status: "PENDING" }],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [scopeWhere, { status: "APPROVED" }],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [scopeWhere, { status: "COMPLETED" }],
      },
    }),

    prisma.mutation.count({
      where: {
        AND: [scopeWhere, { status: "REJECTED" }],
      },
    }),

    prisma.mutation.findMany({
      where: activeWhere,
      include,
      orderBy: {
        mutationDate: "desc",
      },
      skip: (activePage - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
    }),

    prisma.mutation.findMany({
      where: historyWhere,
      include,
      orderBy: {
        mutationDate: "desc",
      },
      skip: (historyPage - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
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

  const safeActivePage = Math.min(
    activePage,
    activeTotalPages,
  );

  const safeHistoryPage = Math.min(
    historyPage,
    historyTotalPages,
  );

  const query = new URLSearchParams();

  if (search) query.set("search", search);
  if (selectedStatus) {
    query.set("status", selectedStatus);
  }

  const baseUrl = `/dashboard/mutations${
    query.toString() ? `?${query.toString()}` : ""
  }`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
            <ArrowLeftRight size={23} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Mutasi Aset
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Kelola permintaan pemindahan aset antar ruangan.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/mutations/create"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Ajukan Mutasi
        </Link>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Mutasi"
          value={totalCount}
          icon={<ArrowLeftRight size={20} />}
          color="blue"
        />

        <StatCard
          title="Menunggu Persetujuan"
          value={pendingCount}
          icon={<Clock size={20} />}
          color="amber"
        />

        <StatCard
          title="Disetujui"
          value={approvedCount}
          icon={<CheckCircle2 size={20} />}
          color="green"
        />

        <StatCard
          title="Ditolak"
          value={rejectedCount}
          icon={<XCircle size={20} />}
          color="red"
        />
      </div>

      {/* Search */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="p-4">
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
                placeholder="Cari kode mutasi, nama aset, atau alasan..."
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
                <option
                  key={item.value}
                  value={item.value}
                >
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
                href="/dashboard/mutations"
                className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Reset
              </Link>
            )}
          </form>
        </div>
      </section>

      {/* Active and history */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
                <Clock size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900">
                  Mutasi Berlangsung
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Permintaan menunggu persetujuan atau penyelesaian.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
              {activeCount}
            </span>
          </div>

          <MutationTable
            items={activeList as ScopedMutation[]}
            emptyTitle="Belum Ada Mutasi Aktif"
            emptyDescription="Permintaan mutasi yang sedang diproses akan muncul di sini."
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
                  Riwayat Mutasi
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Mutasi yang telah selesai atau ditolak.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
              {historyCount}
            </span>
          </div>

          <MutationTable
            items={historyList as ScopedMutation[]}
            emptyTitle="Belum Ada Riwayat"
            emptyDescription="Riwayat mutasi yang selesai atau ditolak akan muncul di sini."
            currentPage={safeHistoryPage}
            totalPages={historyTotalPages}
            baseUrl={baseUrl}
            pageParam="historyPage"
          />
        </section>
      </div>

      <p className="text-xs text-gray-400">
        Total mutasi selesai: {completedCount.toLocaleString("id-ID")}
      </p>
    </div>
  );
}

export default function MutationsPage(props: MutationsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memuat data mutasi aset...
        </div>
      }
    >
      <MutationsContent {...props} />
    </Suspense>
  );
}

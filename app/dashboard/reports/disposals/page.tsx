
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Trash2,
  Search,
  FileSpreadsheet,
  FileText,
  CalendarDays,
  Package,
  User,
  ArrowLeft,
  Filter,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

type PageProps = {
  searchParams: Promise<{
    search?: string;
    category?: string;
    from?: string;
    to?: string;
  }>;
};

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

function formatDate(value: Date | string | null) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDateTime(value: Date | string | null) {
  if (!value) return "-";

  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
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

async function DisposalsContent({ searchParams }: PageProps) {
  await connection();

  const user = await requireAssetUser();

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  const params = await searchParams;

  const search = params.search?.trim() ?? "";
  const categoryId = params.category ?? "";

  const from =
    params.from && isValidDate(params.from) ? params.from : "";

  const to =
    params.to && isValidDate(params.to) ? params.to : "";

  const dateFilter: {
    gte?: Date;
    lt?: Date;
  } = {};

  if (from) {
    dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  }

  if (to) {
    const nextDay = new Date(`${to}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    dateFilter.lt = nextDay;
  }

  const hasDateFilter = Boolean(from || to);

  // ========================================
  // FILTER TRANSAKSI
  // ========================================

  const disposalWhere = {
    status: "COMPLETED" as const,

    ...(hasDateFilter
      ? {
          requestDate: dateFilter,
        }
      : {}),

    items: {
      some: {
        asset: {
          is: {
            ...assetScope,
            ...(categoryId ? { categoryId } : {}),
          },
        },
      },
    },

    ...(search
      ? {
          OR: [
            {
              disposalCode: {
                contains: search,
              },
            },
            {
              reason: {
                contains: search,
              },
            },
            {
              requester: {
                is: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
            {
              items: {
                some: {
                  asset: {
                    is: {
                      ...assetScope,
                      ...(categoryId ? { categoryId } : {}),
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
                    },
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ========================================
  // AMBIL DATA
  // ========================================

  const [disposals, categories, totalTransactions] =
    await Promise.all([
      prisma.disposal.findMany({
        where: disposalWhere,

        orderBy: [
          {
            requestDate: "desc",
          },
          {
            completedAt: "desc",
          },
        ],

        take: 200,

        include: {
          requester: {
            select: {
              name: true,
            },
          },

          items: {
            where: {
              asset: {
                is: {
                  ...assetScope,
                  ...(categoryId ? { categoryId } : {}),
                },
              },
            },

            include: {
              asset: {
                include: {
                  category: {
                    select: {
                      name: true,
                    },
                  },

                  placements: {
                    where: {
                      endDate: null,
                      ...(managedUnit
                        ? {
                            room: {
                              managementUnit: managedUnit,
                            },
                          }
                        : {}),
                    },

                    include: {
                      room: {
                        include: {
                          building: {
                            select: {
                              name: true,
                            },
                          },
                        },
                      },
                    },

                    take: 1,
                  },
                },
              },
            },
          },
        },
      }),

      prisma.category.findMany({
        where: managedUnit
          ? {
              assets: {
                some: assetScope,
              },
            }
          : undefined,

        orderBy: {
          name: "asc",
        },

        select: {
          id: true,
          name: true,
        },
      }),

      prisma.disposal.count({
        where: disposalWhere,
      }),
    ]);

  // ========================================
  // RINGKASAN
  // ========================================

  const totalDisposedQuantity = disposals.reduce(
    (total, disposal) =>
      total +
      disposal.items.reduce(
        (itemTotal, item) => itemTotal + item.quantity,
        0
      ),
    0
  );

  const totalItemTypes = disposals.reduce(
    (total, disposal) => total + disposal.items.length,
    0
  );

  // ========================================
  // PARAMETER EXPORT
  // ========================================

  const exportParams = new URLSearchParams();

  if (search) exportParams.set("search", search);
  if (categoryId) exportParams.set("category", categoryId);
  if (from) exportParams.set("from", from);
  if (to) exportParams.set("to", to);

  const exportQuery = exportParams.toString();

  const excelUrl = `/api/reports/disposals?format=xlsx${exportQuery ? `&${exportQuery}` : ""}`;
  const pdfUrl = `/api/reports/disposals?format=pdf${exportQuery ? `&${exportQuery}` : ""}`;

  const hasFilters = Boolean(search || categoryId || from || to);

  // ========================================
  // RENDER
  // ========================================

  let rowNumber = 0;

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <section>
        <Link
          href="/dashboard/reports"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Laporan
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-red-600">
              <Trash2 size={15} />
              SIMSARPRAS / LAPORAN / PENGHAPUSAN
            </div>

            <h1 className="mt-2 text-2xl font-extrabold text-gray-900">
              Laporan Penghapusan Aset
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Riwayat transaksi penghapusan barang inventaris sekolah.
            </p>

            <p className="mt-2 text-xs font-semibold text-blue-700">
              Unit Pengelolaan: {getUnitLabel(managedUnit)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={excelUrl}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <FileSpreadsheet size={17} />
              Export Excel
            </a>

            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              <FileText size={17} />
              Export PDF
            </a>
          </div>
        </div>
      </section>

      {/* STATISTIK */}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-red-50 p-3 text-red-600">
              <Trash2 size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">Total Transaksi</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatNumber(totalTransactions)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Package size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Jenis Aset Dihapus
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {formatNumber(totalItemTypes)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <FileSpreadsheet size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Jumlah Unit Dihapus
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {formatNumber(totalDisposedQuantity)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FILTER */}

      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={18} className="text-gray-600" />
          <h2 className="font-semibold text-gray-900">
            Filter Laporan
          </h2>
        </div>

        <form
          action="/dashboard/reports/disposals"
          method="GET"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
        >
          <div className="xl:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Pencarian
            </label>

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                name="search"
                defaultValue={search}
                placeholder="Kode, barang, petugas, alasan..."
                className="h-11 w-full rounded-lg border border-gray-300 bg-white pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Kategori
            </label>

            <select
              name="category"
              defaultValue={categoryId}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-500"
            >
              <option value="">Semua Kategori</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Dari Tanggal
            </label>

            <input
              type="date"
              name="from"
              defaultValue={from}
              max={to || undefined}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Sampai Tanggal
            </label>

            <input
              type="date"
              name="to"
              defaultValue={to}
              min={from || undefined}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-5">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Search size={15} />
              Terapkan Filter
            </button>

            <Link
              href="/dashboard/reports/disposals"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Reset
            </Link>
          </div>
        </form>
      </section>

      {/* TABEL */}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Riwayat Penghapusan
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Menampilkan {formatNumber(disposals.length)} dari{" "}
              {formatNumber(totalTransactions)} transaksi.
              {totalTransactions > disposals.length
                ? " Maksimal 200 transaksi ditampilkan."
                : ""}
            </p>
          </div>

          {hasFilters && (
            <span className="text-xs font-medium text-blue-600">
              Filter sedang diterapkan
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-4 text-center">No.</th>
                <th className="px-4 py-4 text-left">Kode Transaksi</th>
                <th className="px-4 py-4 text-left">Tanggal</th>
                <th className="px-4 py-4 text-left">Barang</th>
                <th className="px-4 py-4 text-left">Kategori</th>
                <th className="px-4 py-4 text-center">Jumlah</th>
                <th className="px-4 py-4 text-left">Petugas</th>
                <th className="px-4 py-4 text-left">Alasan</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {disposals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="rounded-full bg-gray-100 p-4 text-gray-400">
                        <Trash2 size={26} />
                      </div>

                      <p className="mt-3 font-semibold text-gray-800">
                        Belum ada data penghapusan
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {hasFilters
                          ? "Tidak ditemukan transaksi yang sesuai dengan filter."
                          : "Transaksi penghapusan aset akan muncul di sini."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                disposals.flatMap((disposal) =>
                  disposal.items.map((item) => {
                    rowNumber += 1;

                    const placement = item.asset.placements[0];

                    const location = placement
                      ? `${placement.room.building.name} - ${placement.room.name}`
                      : "Belum ditempatkan";

                    return (
                      <tr
                        key={`${disposal.id}-${item.id}`}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="px-4 py-4 text-center text-gray-500">
                          {rowNumber}
                        </td>

                        <td className="px-4 py-4">
                          <span className="font-mono text-xs font-semibold text-blue-700">
                            {disposal.disposalCode}
                          </span>

                          <p className="mt-1 text-xs text-gray-400">
                            Selesai
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                          <div className="flex items-center gap-2">
                            <CalendarDays
                              size={14}
                              className="text-gray-400"
                            />
                            {formatDate(disposal.requestDate)}
                          </div>

                          <p className="mt-1 text-xs text-gray-400">
                            Selesai: {formatDateTime(disposal.completedAt)}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <p className="font-semibold text-gray-900">
                            {item.asset.name}
                          </p>

                          <p className="mt-1 font-mono text-xs text-gray-500">
                            {item.asset.assetCode}
                          </p>

                          <p className="mt-1 text-xs text-gray-400">
                            {location}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-gray-700">
                          {item.asset.category.name}
                        </td>

                        <td className="px-4 py-4 text-center">
                          <span className="inline-flex min-w-10 items-center justify-center rounded-lg bg-red-50 px-3 py-1.5 font-bold text-red-700">
                            {formatNumber(item.quantity)}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-gray-700">
                            <User
                              size={14}
                              className="text-gray-400"
                            />
                            {disposal.requester.name}
                          </div>
                        </td>

                        <td className="max-w-[240px] px-4 py-4">
                          <p className="line-clamp-2 text-gray-700">
                            {disposal.reason}
                          </p>

                          {item.conditionNotes && (
                            <p className="mt-1 line-clamp-2 text-xs text-gray-400">
                              Catatan: {item.conditionNotes}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* INFORMASI */}

      <section className="rounded-xl border border-blue-100 bg-blue-50 p-5">
        <div className="flex items-start gap-3">
          <FileSpreadsheet
            size={20}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <div>
            <h3 className="text-sm font-bold text-blue-900">
              Informasi Laporan
            </h3>

            <p className="mt-1 text-xs leading-5 text-blue-800">
              Laporan hanya menampilkan transaksi penghapusan yang
              telah selesai. Data mengikuti hak akses unit pengguna.
              Jika menggunakan filter, hasil export Excel dan PDF
              akan mengikuti filter yang sama.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function DisposalsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-24 rounded-xl bg-gray-200" />

      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-xl bg-gray-200"
          />
        ))}
      </div>

      <div className="h-32 rounded-xl bg-gray-200" />
      <div className="h-96 rounded-xl bg-gray-200" />
    </div>
  );
}

export default function DisposalsReportPage(props: PageProps) {
  return (
    <Suspense fallback={<DisposalsSkeleton />}>
      <DisposalsContent searchParams={props.searchParams} />
    </Suspense>
  );
}

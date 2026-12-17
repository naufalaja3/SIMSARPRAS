
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Package,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";
import { updateOverdueBorrowings } from "@/src/lib/borrowing-overdue";

import BorrowingReturn from "./borrowing-return";
import BorrowingCancel from "./borrowing-cancel";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function formatDate(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateTime(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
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
    PENDING: "bg-yellow-100 text-yellow-800",
    APPROVED: "bg-blue-100 text-blue-800",
    BORROWED: "bg-blue-100 text-blue-800",
    RETURNED: "bg-green-100 text-green-800",
    REJECTED: "bg-red-100 text-red-800",
    CANCELLED: "bg-gray-100 text-gray-700",
    OVERDUE: "bg-red-100 text-red-800",
  };

  return styles[status] ?? "bg-gray-100 text-gray-700";
}

function getConditionLabel(condition: string | null | undefined) {
  if (!condition) return "-";

  const labels: Record<string, string> = {
    GOOD: "Baik",
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
  };

  return labels[condition] ?? condition;
}

function getConditionStyle(condition: string | null | undefined) {
  const styles: Record<string, string> = {
    GOOD: "bg-green-100 text-green-800",
    MINOR_DAMAGE: "bg-yellow-100 text-yellow-800",
    MAJOR_DAMAGE: "bg-red-100 text-red-800",
  };

  return styles[condition ?? ""] ?? "bg-gray-100 text-gray-700";
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    created: "Peminjaman berhasil dibuat.",
    returned: "Pengembalian barang berhasil dicatat.",
    cancelled:
      "Peminjaman berhasil dibatalkan. Seluruh stok telah dikembalikan.",
  };

  return success ? messages[success] : undefined;
}

function getErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    item_not_found: "Barang peminjaman tidak ditemukan.",
    invalid_quantity: "Jumlah pengembalian tidak valid.",
    already_returned: "Barang tersebut sudah dikembalikan.",
    stock_invalid: "Stok barang tidak valid. Periksa kembali data stok.",
    return_failed: "Pengembalian barang gagal diproses.",
    not_found: "Data peminjaman tidak ditemukan.",
    cancel_not_allowed:
      "Peminjaman tidak dapat dibatalkan. Pastikan belum ada barang yang dikembalikan.",
    cancel_failed: "Pembatalan peminjaman gagal diproses.",
  };

  return error ? messages[error] : undefined;
}

async function BorrowingDetailContent({
  params,
  searchParams,
}: PageProps) {
  await connection();

  const { id } = await params;
  const query = await searchParams;

  const user = await requireAssetUser();

  // Periksa keterlambatan berdasarkan tanggal WIB.
  // Pemeriksaan mengikuti unit yang boleh dikelola pengguna.
  await updateOverdueBorrowings(user.id, user.role);

  const scopeWhere = getAssetScopeWhere(user.role);

  const borrowing = await prisma.borrowing.findFirst({
    where: {
      id,
      items: {
        some: {
          asset: {
            is: scopeWhere,
          },
        },
      },
    },
    include: {
      borrower: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
      approver: {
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
            is: scopeWhere,
          },
        },
        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
              trackingType: true,
              quantity: true,
              availableQuantity: true,
              borrowedQuantity: true,
              damagedQuantity: true,
              maintenanceQuantity: true,
              disposedQuantity: true,
            },
          },
        },
      },
    },
  });

  if (!borrowing) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
        <h2 className="font-semibold text-gray-900">
          Peminjaman tidak ditemukan
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Data peminjaman tidak tersedia atau tidak dapat diakses.
        </p>

        <Link
          href="/dashboard/borrowings"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          <ArrowLeft size={16} />
          Kembali
        </Link>
      </div>
    );
  }

  const itemIds = borrowing.items.map((item) => item.id);

  const returnHistory =
    itemIds.length > 0
      ? await prisma.auditLog.findMany({
          where: {
            entityType: "BORROWING_ITEM",
            entityId: {
              in: itemIds,
            },
            action: "RETURN",
          },
          include: {
            user: {
              select: {
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        })
      : [];

  const isBorrowed = borrowing.status === "BORROWED";
  const isOverdue = borrowing.status === "OVERDUE";

  const canReturnItems = isBorrowed || isOverdue;

  const hasAnyReturnedItem = borrowing.items.some(
    (item) => item.returnedQuantity > 0
  );

  const canCancelBorrowing =
    canReturnItems && !hasAnyReturnedItem;

  const unreturnedItems = borrowing.items
    .map((item) => ({
      id: item.id,
      assetId: item.assetId,
      name: item.asset.name,
      assetCode: item.asset.assetCode,
      trackingType: item.asset.trackingType,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
      remainingQuantity: Math.max(
        0,
        item.quantity - item.returnedQuantity
      ),
      conditionBefore: item.conditionBefore,
    }))
    .filter((item) => item.remainingQuantity > 0);

  const successMessage = getSuccessMessage(query.success);
  const errorMessage = getErrorMessage(query.error);

  const totalQuantity = borrowing.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totalReturned = borrowing.items.reduce(
    (total, item) => total + item.returnedQuantity,
    0
  );

  const totalRemaining = Math.max(
    0,
    totalQuantity - totalReturned
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/dashboard/borrowings"
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 transition hover:bg-gray-50"
          >
            <ArrowLeft size={18} />
          </Link>

          <div>
            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
              Detail Peminjaman
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Informasi lengkap transaksi peminjaman barang.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex w-fit items-center rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusStyle(
            borrowing.status
          )}`}
        >
          {getStatusLabel(borrowing.status)}
        </span>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Package size={17} />
            Total Barang
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatNumber(totalQuantity)}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <CheckCircle2 size={17} />
            Sudah Dikembalikan
          </div>
          <p className="mt-2 text-2xl font-bold text-green-700">
            {formatNumber(totalReturned)}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Clock size={17} />
            Belum Dikembalikan
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatNumber(totalRemaining)}
          </p>
        </div>
      </div>

      {/* Borrowing Information */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-5 flex items-center gap-2">
          <ClipboardList size={19} className="text-gray-700" />
          <h2 className="font-semibold text-gray-900">
            Informasi Peminjaman
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs text-gray-500">Kode Peminjaman</p>
            <p className="mt-1 font-semibold text-gray-900">
              {borrowing.borrowingCode}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Nama Peminjam</p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.borrowerName}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Instansi / Kelas</p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.borrowerInstitution || "-"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Tanggal Peminjaman</p>
            <p className="mt-1 flex items-center gap-2 font-medium text-gray-900">
              <CalendarDays size={15} className="text-gray-500" />
              {formatDate(borrowing.borrowDate)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Batas Pengembalian</p>
            <p className="mt-1 flex items-center gap-2 font-medium text-gray-900">
              <CalendarDays size={15} className="text-gray-500" />
              {formatDate(borrowing.expectedReturnDate)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Dicatat Oleh</p>
            <p className="mt-1 flex items-center gap-2 font-medium text-gray-900">
              <User size={15} className="text-gray-500" />
              {borrowing.recorder?.name ?? "-"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Tujuan Peminjaman</p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.purpose || "-"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Disetujui Oleh</p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.approver?.name ?? "-"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Detail Peminjam</p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.borrowerDetails || "-"}
            </p>
          </div>
        </div>

        {borrowing.notes && (
          <div className="mt-5 border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-500">Catatan</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
              {borrowing.notes}
            </p>
          </div>
        )}
      </section>

      {/* Borrowing Items */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-5">
          <div className="flex items-center gap-2">
            <Package size={19} className="text-gray-700" />
            <h2 className="font-semibold text-gray-900">
              Daftar Barang yang Dipinjam
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Barang</th>
                <th className="px-5 py-3 font-semibold">Jenis</th>
                <th className="px-5 py-3 text-center font-semibold">
                  Jumlah
                </th>
                <th className="px-5 py-3 text-center font-semibold">
                  Dikembalikan
                </th>
                <th className="px-5 py-3 text-center font-semibold">
                  Sisa
                </th>
                <th className="px-5 py-3 font-semibold">
                  Kondisi Awal
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {borrowing.items.map((item) => {
                const remaining = Math.max(
                  0,
                  item.quantity - item.returnedQuantity
                );

                return (
                  <tr key={item.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">
                        {item.asset.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {item.asset.assetCode}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {item.asset.trackingType === "INDIVIDUAL"
                        ? "Per Unit"
                        : "Jumlah"}
                    </td>

                    <td className="px-5 py-4 text-center font-medium text-gray-900">
                      {formatNumber(item.quantity)}
                    </td>

                    <td className="px-5 py-4 text-center font-medium text-green-700">
                      {formatNumber(item.returnedQuantity)}
                    </td>

                    <td className="px-5 py-4 text-center font-medium text-gray-900">
                      {formatNumber(remaining)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getConditionStyle(
                          item.conditionBefore
                        )}`}
                      >
                        {getConditionLabel(item.conditionBefore)}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {borrowing.items.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    Tidak ada barang dalam transaksi ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cancellation Action */}
      {canReturnItems && (
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Tindakan Peminjaman
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              {hasAnyReturnedItem
                ? "Pembatalan tidak tersedia karena sudah ada barang yang dikembalikan."
                : "Kamu dapat mencatat pengembalian atau membatalkan transaksi."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {canCancelBorrowing && (
              <BorrowingCancel borrowingId={borrowing.id} />
            )}
          </div>
        </div>
      )}

      {/* Return Form */}
      {canReturnItems && unreturnedItems.length > 0 && (
        <BorrowingReturn
          borrowingId={borrowing.id}
          items={unreturnedItems}
        />
      )}

      {/* Return History */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-5 flex items-center gap-2">
          <Clock size={19} className="text-gray-700" />
          <h2 className="font-semibold text-gray-900">
            Riwayat Pengembalian
          </h2>
        </div>

        {returnHistory.length > 0 ? (
          <div className="space-y-4">
            {returnHistory.map((history) => {
              const values = history.newValues as
                | Record<string, unknown>
                | null;

              const quantity =
                typeof values?.quantity === "number"
                  ? values.quantity
                  : null;

              const condition =
                typeof values?.condition === "string"
                  ? values.condition
                  : null;

              const notes =
                typeof values?.notes === "string"
                  ? values.notes
                  : null;

              return (
                <div
                  key={history.id}
                  className="rounded-lg border border-gray-100 bg-gray-50 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-medium text-gray-900">
                        {history.user?.name ?? "Pengguna"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDateTime(history.createdAt)}
                      </p>
                    </div>

                    {quantity !== null && (
                      <span className="w-fit rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                        {formatNumber(quantity)} unit
                      </span>
                    )}
                  </div>

                  {condition && (
                    <div className="mt-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getConditionStyle(
                          condition
                        )}`}
                      >
                        {getConditionLabel(condition)}
                      </span>
                    </div>
                  )}

                  {notes && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">
                      {notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg bg-gray-50 px-4 py-8 text-center">
            <Clock size={24} className="mx-auto text-gray-400" />

            <p className="mt-2 text-sm font-medium text-gray-700">
              Belum ada riwayat pengembalian.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function BorrowingDetailPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">
          Memuat detail peminjaman...
        </div>
      }
    >
      <BorrowingDetailContent {...props} />
    </Suspense>
  );
}

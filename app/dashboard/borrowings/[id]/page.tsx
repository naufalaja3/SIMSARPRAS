
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  User,
  CalendarDays,
  Package,
  FileText,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
} from "lucide-react";

import { requireAssetUser, getAssetScopeWhere } from "@/src/lib/asset-access";
import { prisma } from "@/src/lib/prisma";
import BorrowingReturn from "./borrowing-return";

type BorrowingDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const statusLabels: Record<string, string> = {
  PENDING: "Menunggu Persetujuan",
  APPROVED: "Disetujui",
  BORROWED: "Sedang Dipinjam",
  RETURNED: "Sudah Dikembalikan",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
  OVERDUE: "Terlambat",
};

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-blue-100 text-blue-700",
  BORROWED: "bg-purple-100 text-purple-700",
  RETURNED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-700",
  OVERDUE: "bg-orange-100 text-orange-700",
};

const conditionLabels: Record<string, string> = {
  GOOD: "Baik",
  MINOR_DAMAGE: "Rusak Ringan",
  MAJOR_DAMAGE: "Rusak Berat",
};

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateTime(date: Date) {
  return new Date(date).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const successMessages: Record<string, string> = {
  created: "Transaksi peminjaman berhasil dicatat. Stok barang sudah diperbarui.",
  returned: "Pengembalian barang berhasil dicatat dan stok sudah diperbarui.",
};

const errorMessages: Record<string, string> = {
  item_not_found: "Barang tidak ditemukan atau berada di luar unit pengelolaan akun ini.",
  invalid_quantity: "Jumlah pengembalian tidak valid.",
  already_returned: "Data pengembalian sudah berubah. Muat ulang halaman dan periksa kembali.",
  stock_invalid: "Stok barang yang tercatat tidak sesuai. Silakan periksa data aset.",
  return_failed: "Pengembalian gagal diproses. Silakan coba kembali.",
};

async function BorrowingDetailContent({
  params,
  searchParams,
}: BorrowingDetailPageProps) {
  await connection();

  const user = await requireAssetUser();
  const { id } = await params;
  const query = await searchParams;

  const borrowingScope = getAssetScopeWhere(user.role);

  const borrowing = await prisma.borrowing.findFirst({
    where: {
      id,
      items: {
        some: {
          asset: {
            ...borrowingScope,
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
          email: true,
        },
      },
      approver: {
        select: {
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
              brand: true,
              model: true,
              trackingType: true,
              condition: true,
              status: true,
            },
          },
        },
        orderBy: {
          asset: {
            name: "asc",
          },
        },
      },
    },
  });

  if (!borrowing) {
    notFound();
  }

  const isPending = borrowing.status === "PENDING";
  const isApproved = borrowing.status === "APPROVED";
  const isBorrowed = borrowing.status === "BORROWED";
  const isReturned = borrowing.status === "RETURNED";
  const isRejected = borrowing.status === "REJECTED";
  const isCancelled = borrowing.status === "CANCELLED";
  const isOverdue = borrowing.status === "OVERDUE";

  const canReturnItems =
    isBorrowed || isOverdue;

  const unreturnedItems = borrowing.items
    .filter((item) => item.returnedQuantity < item.quantity)
    .map((item) => ({
      id: item.id,
      assetCode: item.asset.assetCode,
      name: item.asset.name,
      trackingType: item.asset.trackingType,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
      conditionBefore: item.conditionBefore,
    }));

  const totalQuantity = borrowing.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const returnedQuantity = borrowing.items.reduce(
    (total, item) => total + item.returnedQuantity,
    0
  );

  const successMessage = query.success
    ? successMessages[query.success]
    : null;

  const errorMessage = query.error
    ? errorMessages[query.error]
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/borrowings"
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft size={16} />
            Kembali ke Peminjaman
          </Link>

          <h1 className="text-2xl font-bold text-gray-900">
            Detail Peminjaman
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Informasi transaksi dan riwayat pengembalian barang.
          </p>
        </div>

        <span
          className={`inline-flex w-fit items-center rounded-full px-4 py-2 text-sm font-semibold ${
            statusColors[borrowing.status] ??
            "bg-gray-100 text-gray-700"
          }`}
        >
          {statusLabels[borrowing.status] ?? borrowing.status}
        </span>
      </div>

      {successMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
          <p className="text-sm text-green-800">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="text-sm text-red-800">{errorMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <ClipboardList size={20} />
            </div>
            <h2 className="font-semibold text-gray-900">
              Informasi Peminjaman
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500">Kode Peminjaman</p>
              <p className="mt-1 font-semibold text-gray-900">
                {borrowing.borrowingCode}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Tujuan Peminjaman</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-900">
                {borrowing.purpose}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Catatan</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-900">
                {borrowing.notes || "-"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
              <User size={20} />
            </div>
            <h2 className="font-semibold text-gray-900">
              Informasi Peminjam
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500">Nama Peminjam</p>
              <p className="mt-1 font-semibold text-gray-900">
                {borrowing.borrowerName || borrowing.borrower?.name || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Instansi / Kelas</p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.borrowerInstitution || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Keterangan Peminjam</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-900">
                {borrowing.borrowerDetails || "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Petugas Pencatat</p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.recorder?.name || "-"}
              </p>
            </div>

            {borrowing.approver && (
              <div>
                <p className="text-sm text-gray-500">
                  Petugas Persetujuan (Riwayat Lama)
                </p>
                <p className="mt-1 text-sm text-gray-900">
                  {borrowing.approver.name}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-green-50 p-2 text-green-600">
            <CalendarDays size={20} />
          </div>
          <h2 className="font-semibold text-gray-900">
            Jadwal Peminjaman
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-gray-500">Tanggal Peminjaman</p>
            <p className="mt-1 font-medium text-gray-900">
              {formatDate(borrowing.borrowDate)}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Batas Pengembalian</p>
            <p className="mt-1 font-medium text-gray-900">
              {formatDate(borrowing.expectedReturnDate)}
            </p>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-50 p-2 text-orange-600">
              <Package size={20} />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900">
                Daftar Barang yang Dipinjam
              </h2>
              <p className="text-sm text-gray-500">
                {borrowing.items.length} jenis barang
              </p>
            </div>
          </div>

          <div className="text-sm font-medium text-gray-700">
            Dikembalikan: {returnedQuantity} dari {totalQuantity} unit
          </div>
        </div>

        {borrowing.items.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Belum ada barang dalam transaksi ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-4 font-semibold">Kode Barang</th>
                  <th className="px-5 py-4 font-semibold">Nama Barang</th>
                  <th className="px-5 py-4 font-semibold">Jumlah</th>
                  <th className="px-5 py-4 font-semibold">Dikembalikan</th>
                  <th className="px-5 py-4 font-semibold">Kondisi Awal</th>
                  <th className="px-5 py-4 font-semibold">Kondisi Terakhir</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {borrowing.items.map((item) => {
                  const remaining = item.quantity - item.returnedQuantity;
                  const fullyReturned = remaining === 0;

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-gray-900">
                        {item.asset.assetCode}
                      </td>

                      <td className="min-w-48 px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {item.asset.name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {[item.asset.brand, item.asset.model]
                            .filter(Boolean)
                            .join(" ") || "-"}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                        {item.quantity} unit
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                        {item.returnedQuantity} unit
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                        {conditionLabels[item.conditionBefore] ??
                          item.conditionBefore}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                        {item.conditionAfter
                          ? conditionLabels[item.conditionAfter] ??
                            item.conditionAfter
                          : "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            fullyReturned
                              ? "bg-green-100 text-green-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {fullyReturned
                            ? "Selesai"
                            : `${remaining} unit belum kembali`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canReturnItems && unreturnedItems.length > 0 && (
        <BorrowingReturn
          borrowingId={borrowing.id}
          items={unreturnedItems}
        />
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <FileText size={20} className="text-gray-600" />
          <h2 className="font-semibold text-gray-900">
            Ringkasan Status
          </h2>
        </div>

        <div className="flex items-start gap-3">
          {isPending && (
            <>
              <Clock className="mt-0.5 text-yellow-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Menunggu Persetujuan
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Ini merupakan transaksi dari alur peminjaman lama.
                </p>
              </div>
            </>
          )}

          {isApproved && (
            <>
              <CheckCircle className="mt-0.5 text-blue-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Pengajuan Telah Disetujui
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Ini merupakan transaksi dari alur peminjaman lama.
                </p>
              </div>
            </>
          )}

          {isBorrowed && (
            <>
              <Package className="mt-0.5 text-purple-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Barang Sedang Dipinjam
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Barang telah dicatat keluar dan menunggu pengembalian.
                </p>
              </div>
            </>
          )}

          {isReturned && (
            <>
              <CheckCircle className="mt-0.5 text-green-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Peminjaman Selesai
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Semua barang dalam transaksi ini telah dikembalikan.
                </p>
              </div>
            </>
          )}

          {(isRejected || isCancelled) && (
            <>
              <XCircle className="mt-0.5 text-red-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  {isRejected ? "Pengajuan Ditolak" : "Peminjaman Dibatalkan"}
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {isRejected
                    ? "Transaksi ini berasal dari alur peminjaman lama dan telah ditolak."
                    : "Transaksi ini telah dibatalkan."}
                </p>
                {isRejected && borrowing.rejectionReason && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-red-700">
                    Alasan: {borrowing.rejectionReason}
                  </p>
                )}
              </div>
            </>
          )}

          {isOverdue && (
            <>
              <Clock className="mt-0.5 text-orange-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Pengembalian Terlambat
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Transaksi melewati tanggal pengembalian dan masih memiliki barang yang belum dikembalikan.
                </p>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default function BorrowingDetailPage(
  props: BorrowingDetailPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">
          Memuat detail peminjaman...
        </div>
      }
    >
      <BorrowingDetailContent {...props} />
    </Suspense>
  );
}

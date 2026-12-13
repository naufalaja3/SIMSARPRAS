
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import BorrowingDecision from "./borrowing-decision";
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
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

type BorrowingDetailPageProps = {
  params: Promise<{
    id: string;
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

async function BorrowingDetailContent({
  params,
}: BorrowingDetailPageProps) {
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
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !currentUser ||
    !["ADMIN", "SARPRAS", "TEACHER", "PRINCIPAL"].includes(
      currentUser.role
    ) ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const { id } = await params;

  const borrowing = await prisma.borrowing.findUnique({
    where: {
      id,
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
          username: true,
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
              condition: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!borrowing) {
    notFound();
  }

  // TEACHER hanya boleh melihat peminjamannya sendiri.
  if (
    currentUser.role === "TEACHER" &&
    borrowing.borrowerId !== currentUser.id
  ) {
    redirect("/dashboard/borrowings");
  }

  const isPending = borrowing.status === "PENDING";
  const isApproved = borrowing.status === "APPROVED";
  const isBorrowed = borrowing.status === "BORROWED";
  const isReturned = borrowing.status === "RETURNED";
  const isRejected = borrowing.status === "REJECTED";
  const isCancelled = borrowing.status === "CANCELLED";
  const isOverdue = borrowing.status === "OVERDUE";
  const canManageBorrowing =
  ["ADMIN", "SARPRAS"].includes(currentUser.role);

const canMakeDecision =
  canManageBorrowing && borrowing.status === "PENDING";

  return (
    <div className="space-y-6">
      {/* Header */}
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
            Informasi lengkap pengajuan peminjaman aset.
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

      {/* Informasi utama */}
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
              <p className="text-sm text-gray-500">
                Kode Peminjaman
              </p>
              <p className="mt-1 font-semibold text-gray-900">
                {borrowing.borrowingCode}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Tujuan Peminjaman
              </p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.purpose}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Catatan</p>
              <p className="mt-1 text-sm text-gray-900">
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
                {borrowing.borrower.name}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Username</p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.borrower.username}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.borrower.email}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Diproses Oleh
              </p>
              <p className="mt-1 text-sm text-gray-900">
                {borrowing.approver?.name || "Belum diproses"}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Jadwal */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-green-50 p-2 text-green-600">
            <CalendarDays size={20} />
          </div>

          <h2 className="font-semibold text-gray-900">
            Jadwal Peminjaman
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">
              Tanggal Pengajuan / Peminjaman
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {formatDate(borrowing.borrowDate)}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">
              Batas Pengembalian
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {formatDate(borrowing.expectedReturnDate)}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">
              Waktu Persetujuan
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {borrowing.approvedAt
                ? formatDateTime(borrowing.approvedAt)
                : "-"}
            </p>
          </div>
        </div>
      </section>

      {/* Daftar aset */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-200 p-5">
          <div className="rounded-lg bg-orange-50 p-2 text-orange-600">
            <Package size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-gray-900">
              Daftar Aset yang Dipinjam
            </h2>
            <p className="text-sm text-gray-500">
              {borrowing.items.length} aset dalam pengajuan ini
            </p>
          </div>
        </div>

        {borrowing.items.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Belum ada aset dalam peminjaman ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-4 font-semibold">
                    Kode Aset
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Nama Aset
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Kondisi Sebelum
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Kondisi Sesudah
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Tanggal Dikembalikan
                  </th>
                  <th className="px-5 py-4 font-semibold">
                    Catatan
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {borrowing.items.map((item) => (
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
                      {conditionLabels[item.conditionBefore] ??
                        item.conditionBefore}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                      {item.conditionAfter
                        ? conditionLabels[item.conditionAfter] ??
                          item.conditionAfter
                        : "-"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                      {item.returnedAt
                        ? formatDateTime(item.returnedAt)
                        : "-"}
                    </td>

                    <td className="min-w-40 px-5 py-4 text-gray-700">
                      {item.notes || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


      {/* Keputusan Petugas */}
      {canMakeDecision && (
        <BorrowingDecision borrowingId={borrowing.id} />
      )}

      {/* Ringkasan status */}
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
                  Pengajuan ini belum diproses oleh petugas sarana
                  dan prasarana.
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
                  Pengajuan telah disetujui. Aset belum dianggap
                  dipinjam sampai proses serah terima dilakukan.
                </p>
              </div>
            </>
          )}

          {isBorrowed && (
            <>
              <Package className="mt-0.5 text-purple-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Aset Sedang Dipinjam
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Aset telah diserahkan kepada peminjam dan
                  menunggu proses pengembalian.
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
                  Aset telah dikembalikan dan proses peminjaman
                  telah selesai.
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
                    ? "Pengajuan peminjaman ini telah ditolak."
                    : "Pengajuan peminjaman ini telah dibatalkan."}
                </p>
              </div>
            </>
          )}

          {isRejected && borrowing.rejectionReason && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-semibold text-red-800">
              Alasan Penolakan
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-red-700">
              {borrowing.rejectionReason}
            </p>
          </div>
        )}

          {isOverdue && (
            <>
              <Clock className="mt-0.5 text-orange-600" size={20} />
              <div>
                <p className="font-medium text-gray-900">
                  Pengembalian Terlambat
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Peminjaman telah melewati tanggal pengembalian
                  yang ditentukan.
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

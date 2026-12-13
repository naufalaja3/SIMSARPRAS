
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createBorrowing } from "../actions";
import AssetPicker from "./asset-picker";

type CreateBorrowingPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

async function CreateBorrowingContent({
  searchParams,
}: CreateBorrowingPageProps) {
  await connection();

  const params = await searchParams;

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !currentUser ||
    currentUser.role !== "TEACHER" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard/borrowings");
  }

  const assets = await prisma.asset.findMany({
    where: {
      status: "AVAILABLE",
      borrowingItems: {
        none: {
          borrowing: {
            status: {
              in: ["PENDING", "APPROVED", "BORROWED", "OVERDUE"],
            },
          },
        },
      },
    },
    select: {
      id: true,
      name: true,
      assetCode: true,
      condition: true,
      category: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });

  const notifications: Record<
    string,
    { type: "success" | "error"; title: string; message: string }
  > = {
    created: {
      type: "success",
      title: "Pengajuan berhasil dikirim!",
      message:
        "Pengajuan peminjaman berhasil disimpan dan sedang menunggu persetujuan petugas sarpras.",
    },
    invalid: {
      type: "error",
      title: "Formulir belum lengkap!",
      message:
        "Periksa kembali formulir. Pastikan tujuan, tanggal, dan minimal satu barang sudah diisi dengan benar.",
    },
    date: {
      type: "error",
      title: "Tanggal peminjaman tidak valid!",
      message:
        "Tanggal peminjaman tidak boleh lebih awal dari hari ini dan tanggal pengembalian harus setelah tanggal peminjaman.",
    },
    unavailable: {
      type: "error",
      title: "Pengajuan tidak dapat diproses!",
      message:
        "Salah satu barang yang kamu pilih sudah tidak tersedia atau sedang diajukan dalam peminjaman lain. Silakan periksa kembali pilihan barang.",
    },
    failed: {
      type: "error",
      title: "Terjadi kesalahan!",
      message:
        "Pengajuan belum berhasil disimpan karena gangguan sistem. Silakan coba kembali beberapa saat lagi.",
    },
  };

  const notification = params.success === "created"
    ? notifications.created
    : params.error
      ? notifications[params.error]
      : null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/borrowings"
          className="mb-4 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Peminjaman
        </Link>

        <h1 className="text-2xl font-bold text-gray-900">
          Pengajuan Peminjaman
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Lengkapi formulir berikut untuk mengajukan peminjaman barang.
        </p>
      </div>

      {notification && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            notification.type === "success"
              ? "border-green-200 bg-green-50"
              : "border-red-200 bg-red-50"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          )}

          <div className="flex-1">
            <h3
              className={`text-sm font-semibold ${
                notification.type === "success"
                  ? "text-green-800"
                  : "text-red-800"
              }`}
            >
              {notification.title}
            </h3>
            <p
              className={`mt-1 text-sm ${
                notification.type === "success"
                  ? "text-green-700"
                  : "text-red-700"
              }`}
            >
              {notification.message}
            </p>

            {notification.type === "success" && (
              <Link
                href="/dashboard/borrowings"
                className="mt-3 inline-block text-sm font-semibold text-green-800 underline underline-offset-2 hover:text-green-900"
              >
                Lihat daftar pengajuan
              </Link>
            )}
          </div>
        </div>
      )}

      <form action={createBorrowing} className="space-y-6">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2">
              <ClipboardList className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900">
                Informasi Peminjaman
              </h2>
              <p className="text-sm text-gray-500">
                Masukkan detail kebutuhan peminjaman.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="purpose"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Tujuan Peminjaman <span className="text-red-500">*</span>
              </label>
              <textarea
                id="purpose"
                name="purpose"
                required
                rows={3}
                placeholder="Contoh: Untuk kegiatan pembelajaran di laboratorium..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="borrowDate"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Tanggal Peminjaman <span className="text-red-500">*</span>
                </label>
                <input
                  id="borrowDate"
                  name="borrowDate"
                  type="date"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="expectedReturnDate"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Rencana Pengembalian <span className="text-red-500">*</span>
                </label>
                <input
                  id="expectedReturnDate"
                  name="expectedReturnDate"
                  type="date"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Catatan Tambahan
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                placeholder="Opsional"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <AssetPicker assets={assets} />
        </section>

        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Link
            href="/dashboard/borrowings"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Kirim Pengajuan
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CreateBorrowingPage({
  searchParams,
}: CreateBorrowingPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">
          Memuat formulir peminjaman...
        </div>
      }
    >
      <CreateBorrowingContent searchParams={searchParams} />
    </Suspense>
  );
}

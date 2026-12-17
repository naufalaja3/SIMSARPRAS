
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Package,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

import { createBorrowing } from "../actions";
import AssetPicker from "./asset-picker";

type CreateBorrowingPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type Notification = {
  type: "success" | "error";
  title: string;
  message: string;
};

const notifications: Record<string, Notification> = {
  created: {
    type: "success",
    title: "Peminjaman berhasil dicatat!",
    message:
      "Transaksi peminjaman berhasil dibuat. Status barang sekarang tercatat sedang dipinjam dan stok tersedia sudah diperbarui.",
  },

  invalid: {
    type: "error",
    title: "Formulir belum lengkap!",
    message:
      "Periksa kembali nama peminjam, tujuan, tanggal, dan barang yang dipilih.",
  },

  past_borrow_date: {
    type: "error",
    title: "Tanggal peminjaman tidak valid!",
    message:
      "Tanggal peminjaman tidak boleh lebih awal dari hari ini. Silakan pilih tanggal hari ini atau tanggal mendatang.",
  },

  invalid_date: {
    type: "error",
    title: "Tanggal peminjaman tidak valid!",
    message:
      "Pastikan tanggal peminjaman dan rencana pengembalian valid. Tanggal pengembalian harus sama dengan atau setelah tanggal peminjaman.",
  },

  no_assets: {
    type: "error",
    title: "Belum ada barang yang dipilih!",
    message:
      "Pilih minimal satu barang yang tersedia sebelum menyimpan transaksi peminjaman.",
  },

  asset_unavailable: {
    type: "error",
    title: "Barang tidak tersedia!",
    message:
      "Salah satu barang yang dipilih tidak ditemukan, tidak termasuk dalam lingkup pengelolaan Anda, atau sudah tidak tersedia untuk dipinjam. Periksa kembali pilihan barang.",
  },

  stock_invalid: {
    type: "error",
    title: "Data stok barang tidak valid!",
    message:
      "Terdapat ketidaksesuaian pada data stok barang. Transaksi tidak dapat diproses untuk menjaga keakuratan inventaris.",
  },

  invalid_quantity: {
    type: "error",
    title: "Jumlah peminjaman tidak valid!",
    message:
      "Jumlah unit yang diminta harus berupa bilangan bulat positif dan tidak boleh melebihi stok yang tersedia.",
  },

  failed: {
    type: "error",
    title: "Terjadi kesalahan!",
    message:
      "Transaksi belum berhasil disimpan. Silakan periksa kembali data dan coba beberapa saat lagi.",
  },
};

async function CreateBorrowingContent({
  searchParams,
}: CreateBorrowingPageProps) {
  await connection();

  const params = await searchParams;
  const user = await requireAssetUser();

  // Hanya menampilkan aset yang berada dalam lingkup pengelolaan pengguna.
  // Ketersediaan stok menjadi acuan utama untuk barang yang bisa dipinjam.
  const assets = await prisma.asset.findMany({
    where: {
      ...getAssetScopeWhere(user.role),
      availableQuantity: {
        gt: 0,
      },
      status: {
        not: "DISPOSED",
      },
    },
    select: {
      id: true,
      name: true,
      assetCode: true,
      trackingType: true,
      condition: true,
      quantity: true,
      availableQuantity: true,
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

  const notificationKey =
    params.success === "created"
      ? "created"
      : params.error;

  const notification = notificationKey
    ? notifications[notificationKey] ?? null
    : null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/borrowings"
          className="mb-4 inline-flex items-center gap-2 text-sm text-gray-600 transition hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Peminjaman
        </Link>

        <h1 className="text-2xl font-bold text-gray-900">
          Catat Peminjaman Barang
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Catat identitas peminjam, keperluan, dan barang yang
          dipinjam.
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

          <div className="min-w-0 flex-1">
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
                Lihat daftar peminjaman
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
                Identitas Peminjam
              </h2>
              <p className="text-sm text-gray-500">
                Masukkan identitas orang yang menerima barang.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="borrowerName"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Nama Peminjam{" "}
                <span className="text-red-500">*</span>
              </label>

              <input
                id="borrowerName"
                name="borrowerName"
                type="text"
                required
                maxLength={150}
                placeholder="Masukkan nama guru atau peminjam"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="borrowerInstitution"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Instansi / Bagian
              </label>

              <input
                id="borrowerInstitution"
                name="borrowerInstitution"
                type="text"
                maxLength={150}
                placeholder="Contoh: Guru Produktif RPL"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="borrowerDetails"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Detail Peminjam
            </label>

            <textarea
              id="borrowerDetails"
              name="borrowerDetails"
              rows={2}
              placeholder="Informasi tambahan peminjam jika diperlukan..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </section>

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
                Masukkan keperluan dan jadwal peminjaman barang.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="purpose"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Tujuan Peminjaman{" "}
                <span className="text-red-500">*</span>
              </label>

              <textarea
                id="purpose"
                name="purpose"
                required
                minLength={1}
                rows={3}
                placeholder="Contoh: Untuk kegiatan pembelajaran di laboratorium..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="borrowDate"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Tanggal Peminjaman{" "}
                  <span className="text-red-500">*</span>
                </label>

                <input
                  id="borrowDate"
                  name="borrowDate"
                  type="date"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="expectedReturnDate"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  Rencana Pengembalian{" "}
                  <span className="text-red-500">*</span>
                </label>

                <input
                  id="expectedReturnDate"
                  name="expectedReturnDate"
                  type="date"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Catatan Transaksi
              </label>

              <textarea
                id="notes"
                name="notes"
                rows={2}
                placeholder="Catatan tambahan, jika ada..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2">
              <Package className="h-5 w-5 text-blue-600" />
            </div>

            <div>
              <h2 className="font-semibold text-gray-900">
                Barang yang Dipinjam
              </h2>
              <p className="text-sm text-gray-500">
                Pilih barang dan tentukan jumlah unit yang akan
                dipinjam.
              </p>
            </div>
          </div>

          <AssetPicker assets={assets} />
        </section>

        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Link
            href="/dashboard/borrowings"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Simpan Peminjaman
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

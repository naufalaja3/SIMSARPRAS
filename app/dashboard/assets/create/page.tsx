
import { createAsset } from "../actions";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { connection } from "next/server";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

import AssetPhotoInput from "./asset-photo-input";
import AssetLocationInput from "./asset-location-input";

async function CreateAssetContent({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
  }>;
}) {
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
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  const allowedRoles = ["ADMIN", "SARPRAS"];

  if (
    !currentUser ||
    !allowedRoles.includes(currentUser.role) ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const errorMessages: Record<string, string> = {
    invalid: "Mohon periksa kembali data yang dimasukkan.",
    duplicate: "Kode barang sudah digunakan.",
    category: "Kategori yang dipilih tidak valid.",
    photo:
      "Foto tidak valid. Gunakan JPG, PNG, atau WEBP dengan ukuran maksimal 2 MB.",
    location:
      "Gedung atau ruangan yang dipilih tidak valid. Silakan periksa kembali lokasi penyimpanan.",
  };

  const errorMessage = params.error
    ? errorMessages[params.error]
    : undefined;

  // Mengambil kategori
  const categories = await prisma.category.findMany({
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
      code: true,
    },
  });

  // Mengambil data gedung
  const buildings = await prisma.building.findMany({
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
      code: true,
    },
  });

  // Mengambil ruangan yang masih aktif
  const rooms = await prisma.room.findMany({
    where: {
      status: "ACTIVE",
    },
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
      code: true,
      buildingId: true,
    },
  });

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black placeholder:text-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass =
    "mb-2 block text-sm font-semibold text-gray-900";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/dashboard/assets"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Inventaris
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          Tambah Barang
        </h1>

        <p className="mt-1 text-sm text-gray-600">
          Masukkan informasi barang inventaris sekolah.
        </p>
      </div>

      {/* Pesan error */}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Form tambah barang */}
      {categories.length === 0 ? (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
          <p className="font-semibold text-yellow-900">
            Kategori belum tersedia
          </p>

          <p className="mt-1 text-sm text-yellow-800">
            Tambahkan kategori barang terlebih dahulu sebelum memasukkan inventaris.
          </p>

          <Link
            href="/dashboard/categories/create"
            className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:underline"
          >
            Tambah Kategori
          </Link>
        </div>
      ) : (
        <form
          action={createAsset}
          className="space-y-6"
        >
          {/* INFORMASI BARANG */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-5 font-semibold text-gray-900">
              Informasi Barang
            </h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="assetCode"
                  className={labelClass}
                >
                  Kode Barang <span className="text-red-600">*</span>
                </label>

                <input
                  id="assetCode"
                  name="assetCode"
                  type="text"
                  placeholder="Contoh: INV-001"
                  required
                  maxLength={50}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="name"
                  className={labelClass}
                >
                  Nama Barang <span className="text-red-600">*</span>
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Contoh: Laptop Lenovo"
                  required
                  maxLength={150}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="categoryId"
                  className={labelClass}
                >
                  Kategori <span className="text-red-600">*</span>
                </label>

                <select
                  id="categoryId"
                  name="categoryId"
                  required
                  defaultValue=""
                  className={inputClass}
                >
                  <option value="" disabled>
                    Pilih kategori
                  </option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.code} - {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="brand"
                  className={labelClass}
                >
                  Merek
                </label>

                <input
                  id="brand"
                  name="brand"
                  type="text"
                  maxLength={100}
                  placeholder="Contoh: Lenovo"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="model"
                  className={labelClass}
                >
                  Model / Tipe
                </label>

                <input
                  id="model"
                  name="model"
                  type="text"
                  maxLength={100}
                  placeholder="Contoh: ThinkPad E14"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="serialNumber"
                  className={labelClass}
                >
                  Nomor Seri
                </label>

                <input
                  id="serialNumber"
                  name="serialNumber"
                  type="text"
                  maxLength={100}
                  placeholder="Masukkan nomor seri"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* LOKASI PENYIMPANAN */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-2 font-semibold text-gray-900">
              Lokasi Penyimpanan
            </h2>

            <p className="mb-5 text-sm text-gray-600">
              Tentukan gedung dan ruangan tempat barang disimpan.
              Lokasi dapat dikosongkan jika barang belum memiliki
              ruangan tetap.
            </p>

            {buildings.length === 0 ? (
              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
                <p className="text-sm font-medium text-yellow-900">
                  Data gedung belum tersedia.
                </p>

                <Link
                  href="/dashboard/buildings"
                  className="mt-2 inline-flex text-sm font-semibold text-blue-700 hover:underline"
                >
                  Kelola Gedung
                </Link>
              </div>
            ) : (
              <AssetLocationInput
                buildings={buildings}
                rooms={rooms}
              />
            )}
          </div>

          {/* FOTO BARANG */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-5 font-semibold text-gray-900">
              Foto Barang
            </h2>

            <AssetPhotoInput />
          </div>

          {/* INFORMASI PEROLEHAN */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-5 font-semibold text-gray-900">
              Informasi Perolehan
            </h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="acquisitionDate"
                  className={labelClass}
                >
                  Tanggal Perolehan
                </label>

                <input
                  id="acquisitionDate"
                  name="acquisitionDate"
                  type="date"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="acquisitionSource"
                  className={labelClass}
                >
                  Sumber Perolehan
                </label>

                <input
                  id="acquisitionSource"
                  name="acquisitionSource"
                  type="text"
                  maxLength={150}
                  placeholder="Contoh: Pembelian / Hibah"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="acquisitionCost"
                  className={labelClass}
                >
                  Harga Perolehan (Rp)
                </label>

                <input
                  id="acquisitionCost"
                  name="acquisitionCost"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Contoh: 7500000"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* KONDISI DAN STATUS */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-5 font-semibold text-gray-900">
              Kondisi dan Status Barang
            </h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="condition"
                  className={labelClass}
                >
                  Kondisi Barang
                </label>

                <select
                  id="condition"
                  name="condition"
                  defaultValue="GOOD"
                  className={inputClass}
                >
                  <option value="GOOD">Baik</option>
                  <option value="MINOR_DAMAGE">Rusak Ringan</option>
                  <option value="MAJOR_DAMAGE">Rusak Berat</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="status"
                  className={labelClass}
                >
                  Status Barang
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue="AVAILABLE"
                  className={inputClass}
                >
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="MAINTENANCE">Pemeliharaan</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="description"
                  className={labelClass}
                >
                  Deskripsi / Keterangan
                </label>

                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  placeholder="Tambahkan keterangan barang jika diperlukan..."
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* TOMBOL */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/dashboard/assets"
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
            >
              Batal
            </Link>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Save size={17} />
              Simpan Barang
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function CreateAssetPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat formulir barang...
        </div>
      }
    >
      <CreateAssetContent searchParams={searchParams} />
    </Suspense>
  );
}

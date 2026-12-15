
import { createAsset } from "../actions";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { connection } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getManagedUnit,
} from "@/src/lib/asset-access";

import AssetPhotoInput from "./asset-photo-input";
import AssetLocationInput from "./asset-location-input";
import AssetTrackingInput from "./asset-tracking-input";

async function CreateAssetContent({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
  }>;
}) {
  await connection();

  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);
  const isUnitManager = managedUnit !== null;

  const params = await searchParams;

  const errorMessages: Record<string, string> = {
    invalid: "Mohon periksa kembali data yang dimasukkan.",
    duplicate: "Kode barang sudah digunakan.",
    category: "Kategori yang dipilih tidak valid.",
    photo:
      "Foto tidak valid. Gunakan JPG, PNG, atau WEBP dengan ukuran maksimal 2 MB.",
    location:
      "Gedung atau ruangan yang dipilih tidak valid atau berada di luar kewenangan Anda.",
  };

  const errorMessage = params.error
    ? errorMessages[params.error]
    : undefined;

  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
    },
  });

  const roomWhere = {
    status: "ACTIVE" as const,
    ...(managedUnit
      ? { managementUnit: managedUnit }
      : {}),
  };

  const buildings = await prisma.building.findMany({
    where: managedUnit
      ? {
          rooms: {
            some: roomWhere,
          },
        }
      : {},
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
    },
  });

  const rooms = await prisma.room.findMany({
    where: roomWhere,
    orderBy: { name: "asc" },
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

  const unitDescription =
    user.role === "KEPALA_LAB"
      ? "Anda hanya dapat menambahkan aset ke ruangan laboratorium."
      : user.role === "KEPALA_TU"
        ? "Anda hanya dapat menambahkan aset ke ruangan Tata Usaha."
        : "Anda dapat menambahkan aset ke seluruh ruangan yang tersedia.";

  return (
    <div className="space-y-6">
      {/* HEADER */}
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

      {/* PESAN ERROR */}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* INFORMASI KEWENANGAN */}
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
        <p className="text-sm font-medium text-blue-900">
          Informasi pengelolaan aset
        </p>

        <p className="mt-1 text-sm text-blue-800">
          {unitDescription}
        </p>
      </div>

      {/* FORM TAMBAH BARANG */}
      {categories.length === 0 ? (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
          <p className="font-semibold text-yellow-900">
            Kategori belum tersedia
          </p>

          <p className="mt-1 text-sm text-yellow-800">
            Belum ada kategori barang. Hubungi Wakasek Sarpras
            untuk menambahkan kategori terlebih dahulu.
          </p>

          {user.role === "WAKASEK_SARPRAS" && (
            <Link
              href="/dashboard/categories/create"
              className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:underline"
            >
              Tambah Kategori
            </Link>
          )}
        </div>
      ) : (
        <form action={createAsset} className="space-y-6">
          {/* INFORMASI BARANG */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-5 font-semibold text-gray-900">
              Informasi Barang
            </h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="assetCode" className={labelClass}>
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
                <label htmlFor="name" className={labelClass}>
                  Nama Barang <span className="text-red-600">*</span>
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Contoh: Kursi Siswa"
                  required
                  maxLength={150}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="categoryId" className={labelClass}>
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
                    <option key={category.id} value={category.id}>
                      {category.code} - {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="brand" className={labelClass}>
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
                <label htmlFor="model" className={labelClass}>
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
                <label htmlFor="serialNumber" className={labelClass}>
                  Nomor Seri
                </label>

                <input
                  id="serialNumber"
                  name="serialNumber"
                  type="text"
                  maxLength={100}
                  placeholder="Masukkan nomor seri jika tersedia"
                  className={inputClass}
                />
              </div>

              {/* JENIS PELACAKAN DAN JUMLAH */}
              <AssetTrackingInput />
            </div>
          </div>

          {/* LOKASI PENYIMPANAN */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="mb-2 font-semibold text-gray-900">
              Lokasi Penyimpanan
              {isUnitManager && (
                <span className="text-red-600"> *</span>
              )}
            </h2>

            <p className="mb-5 text-sm text-gray-600">
              {isUnitManager
                ? "Pilih gedung dan ruangan tempat barang disimpan. Lokasi wajib dipilih sesuai unit pengelolaan Anda."
                : "Tentukan gedung dan ruangan tempat barang disimpan. Lokasi boleh dikosongkan jika barang belum memiliki ruangan tetap."}
            </p>

            {buildings.length === 0 || rooms.length === 0 ? (
              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
                <p className="text-sm font-medium text-yellow-900">
                  {isUnitManager
                    ? "Belum ada ruangan aktif yang tersedia untuk unit pengelolaan Anda."
                    : "Belum ada gedung atau ruangan yang tersedia."}
                </p>

                <p className="mt-1 text-sm text-yellow-800">
                  {isUnitManager
                    ? "Hubungi Wakasek Sarpras untuk memastikan ruangan unit Anda sudah dibuat dan diaktifkan."
                    : "Tambahkan gedung dan ruangan terlebih dahulu sebelum menentukan lokasi aset."}
                </p>

                {user.role === "WAKASEK_SARPRAS" && (
                  <Link
                    href="/dashboard/buildings"
                    className="mt-2 inline-flex text-sm font-semibold text-blue-700 hover:underline"
                  >
                    Kelola Gedung
                  </Link>
                )}
              </div>
            ) : (
              <AssetLocationInput
                buildings={buildings}
                rooms={rooms}
                required={isUnitManager}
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
                <label htmlFor="acquisitionDate" className={labelClass}>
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
                <label htmlFor="acquisitionSource" className={labelClass}>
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
                <label htmlFor="acquisitionCost" className={labelClass}>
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
                <label htmlFor="condition" className={labelClass}>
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
                <label htmlFor="status" className={labelClass}>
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
                <label htmlFor="description" className={labelClass}>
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

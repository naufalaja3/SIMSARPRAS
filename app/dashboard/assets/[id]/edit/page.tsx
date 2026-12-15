
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Save } from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  requireAssetOwnership,
  getManagedUnit,
} from "@/src/lib/asset-access";

import { updateAsset } from "./actions";
import AssetLocationInput from "../../create/asset-location-input";

type EditAssetPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

async function EditAssetContent({
  params,
  searchParams,
}: EditAssetPageProps) {
  await connection();

  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);
  const isUnitManager = managedUnit !== null;

  const { id } = await params;
  const query = await searchParams;

  await requireAssetOwnership(id, user.role);

  const asset = await prisma.asset.findUnique({
    where: { id },
  });

  if (!asset) {
    notFound();
  }

  const currentPlacement = await prisma.assetPlacement.findFirst({
    where: {
      assetId: asset.id,
      endDate: null,
    },
    include: {
      room: {
        select: {
          id: true,
          name: true,
          code: true,
          buildingId: true,
          managementUnit: true,
        },
      },
    },
    orderBy: {
      startDate: "desc",
    },
  });

  const roomWhere = {
    OR: [
      { status: "ACTIVE" as const },
      ...(currentPlacement
        ? [{ id: currentPlacement.roomId }]
        : []),
    ],
    ...(managedUnit
      ? { managementUnit: managedUnit }
      : {}),
  };

  const [categories, buildings, rooms] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
      },
    }),

    prisma.building.findMany({
      where: {
        rooms: {
          some: roomWhere,
        },
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
      },
    }),

    prisma.room.findMany({
      where: roomWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        buildingId: true,
      },
    }),
  ]);

  const errorMessages: Record<string, string> = {
    invalid: "Mohon periksa kembali data yang dimasukkan.",
    duplicate: "Kode barang sudah digunakan.",
    category: "Kategori yang dipilih tidak valid.",
    photo:
      "Foto tidak valid. Gunakan JPG, PNG, atau WEBP dengan ukuran maksimal 2 MB.",
    notfound: "Data barang tidak ditemukan.",
    location:
      "Gedung atau ruangan yang dipilih tidak valid atau tidak termasuk unit pengelolaan Anda.",
    stock:
      "Perubahan stok tidak valid. Total stok tidak boleh lebih kecil dari jumlah barang yang sedang dipinjam, rusak, dalam pemeliharaan, atau dihapus.",
  };

  const errorMessage = query.error
    ? errorMessages[query.error]
    : undefined;

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black placeholder:text-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass =
    "mb-2 block text-sm font-semibold text-gray-900";

  const unitLabels: Record<string, string> = {
    UMUM: "Umum / Ruang Kelas",
    LABORATORIUM: "Laboratorium",
    TU: "Tata Usaha",
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/assets/${asset.id}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Detail Barang
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          Edit Inventaris Barang
        </h1>

        <p className="mt-1 text-sm text-gray-600">
          Perbarui informasi barang inventaris sekolah.
        </p>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
        <p className="text-sm font-semibold text-blue-900">
          Unit Pengelolaan
        </p>

        <p className="mt-1 text-sm text-blue-800">
          {managedUnit
            ? unitLabels[managedUnit]
            : "Seluruh unit pengelolaan"}
        </p>

        <p className="mt-1 text-xs text-blue-700">
          {managedUnit
            ? "Anda hanya dapat mengelola aset dan lokasi dalam unit tersebut."
            : "Anda memiliki kewenangan mengelola aset di seluruh unit."}
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <form action={updateAsset} className="space-y-6">
        <input type="hidden" name="id" value={asset.id} />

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
                required
                maxLength={50}
                defaultValue={asset.assetCode}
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
                required
                maxLength={150}
                defaultValue={asset.name}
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
                defaultValue={asset.categoryId}
                className={inputClass}
              >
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
                defaultValue={asset.brand ?? ""}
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
                defaultValue={asset.model ?? ""}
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
                defaultValue={asset.serialNumber ?? ""}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* PENGELOLAAN STOK */}
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="mb-2 font-semibold text-gray-900">
            Pengelolaan Stok
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Pengaturan stok tersedia untuk barang yang menggunakan
            pelacakan berdasarkan jumlah.
          </p>

          <div className="mb-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
            <p className="text-sm font-medium text-gray-700">
              Jenis Pelacakan
            </p>

            <p className="mt-1 text-sm font-semibold text-gray-900">
              {asset.trackingType === "QUANTITY"
                ? "Quantity (Berdasarkan Jumlah)"
                : "Individual (Satu per Satu)"}
            </p>
          </div>

          {asset.trackingType === "QUANTITY" ? (
            <>
              <div className="mb-5">
                <label htmlFor="quantity" className={labelClass}>
                  Total Stok Barang{" "}
                  <span className="text-red-600">*</span>
                </label>

                <input
                  id="quantity"
                  name="quantity"
                  type="number"
                  min="1"
                  max="100000"
                  step="1"
                  required
                  defaultValue={asset.quantity}
                  className={inputClass}
                />

                <p className="mt-2 text-xs text-gray-500">
                  Penambahan stok akan masuk ke stok tersedia.
                  Pengurangan hanya dapat dilakukan dari stok tersedia.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                {[
                  {
                    label: "Tersedia",
                    value: asset.availableQuantity,
                  },
                  {
                    label: "Dipinjam",
                    value: asset.borrowedQuantity,
                  },
                  {
                    label: "Rusak",
                    value: asset.damagedQuantity,
                  },
                  {
                    label: "Pemeliharaan",
                    value: asset.maintenanceQuantity,
                  },
                  {
                    label: "Dihapus",
                    value: asset.disposedQuantity,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-gray-200 p-3"
                  >
                    <p className="text-xs text-gray-500">
                      {item.label}
                    </p>

                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
                <p className="text-sm text-blue-900">
                  Total stok saat ini:{" "}
                  <strong>{asset.quantity} unit</strong>
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm font-medium text-gray-900">
                Pelacakan individual
              </p>

              <p className="mt-1 text-sm text-gray-600">
                Barang ini dikelola satu per satu. Jumlah stok tidak
                dapat diubah melalui kolom total stok.
              </p>
            </div>
          )}
        </div>

        {/* LOKASI BARANG */}
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="mb-2 font-semibold text-gray-900">
            Lokasi Barang
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            {isUnitManager
              ? "Pilih ruangan dalam unit pengelolaan Anda. Lokasi wajib diisi."
              : "Pilih gedung dan ruangan tempat barang inventaris berada. Kosongkan jika barang belum memiliki lokasi."}
          </p>

          {buildings.length === 0 ? (
            <p className="text-sm text-amber-600">
              Belum ada gedung atau ruangan yang tersedia untuk unit pengelolaan ini.
            </p>
          ) : (
            <AssetLocationInput
              buildings={buildings}
              rooms={rooms}
              initialBuildingId={
                currentPlacement?.room.buildingId ?? ""
              }
              initialRoomId={currentPlacement?.roomId ?? ""}
              required={isUnitManager}
            />
          )}
        </div>

        {/* FOTO BARANG */}
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="mb-5 font-semibold text-gray-900">
            Foto Barang
          </h2>

          <div className="mb-5">
            <p className="mb-2 text-sm font-medium text-gray-700">
              Foto Saat Ini
            </p>

            {asset.photoUrl ? (
              <div className="relative h-48 w-64 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                <Image
                  src={asset.photoUrl}
                  alt={`Foto ${asset.name}`}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            ) : (
              <div className="flex h-40 w-64 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 text-sm text-gray-400">
                Belum ada foto
              </div>
            )}
          </div>

          <label htmlFor="photo" className={labelClass}>
            Ganti Foto Barang
          </label>

          <input
            id="photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm text-gray-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
          />

          <p className="mt-2 text-xs text-gray-500">
            Kosongkan jika tidak ingin mengganti foto. Format JPG,
            PNG, atau WEBP, maksimal 2 MB.
          </p>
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
                defaultValue={
                  asset.acquisitionDate
                    ? new Date(asset.acquisitionDate)
                        .toISOString()
                        .slice(0, 10)
                    : ""
                }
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
                defaultValue={asset.acquisitionSource ?? ""}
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
                defaultValue={asset.acquisitionCost?.toString() ?? ""}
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
                defaultValue={asset.condition}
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

              {asset.trackingType === "QUANTITY" ? (
                <>
                  <input
                    type="hidden"
                    name="status"
                    value={asset.status}
                  />

                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-medium text-gray-900">
                    {asset.status === "AVAILABLE" && "Tersedia"}
                    {asset.status === "BORROWED" && "Dipinjam"}
                    {asset.status === "MAINTENANCE" && "Pemeliharaan"}
                    {asset.status === "DISPOSED" && "Dihapus"}
                  </div>

                  <p className="mt-2 text-xs text-gray-500">
                    Status aset quantity dikelola berdasarkan pergerakan
                    stok melalui modul peminjaman dan pengelolaan barang.
                  </p>
                </>
              ) : (
                <>
                  <select
                    id="status"
                    name="status"
                    defaultValue={asset.status}
                    className={inputClass}
                  >
                    <option value="AVAILABLE">Tersedia</option>
                    <option
                      value="BORROWED"
                      disabled={asset.status !== "BORROWED"}
                    >
                      Dipinjam
                    </option>
                    <option value="MAINTENANCE">
                      Pemeliharaan
                    </option>
                    <option
                      value="DISPOSED"
                      disabled={asset.status !== "DISPOSED"}
                    >
                      Dihapus
                    </option>
                  </select>

                  <p className="mt-2 text-xs text-gray-500">
                    Perubahan status yang terkait proses peminjaman,
                    pemeliharaan, atau penghapusan sebaiknya dilakukan
                    melalui modul terkait.
                  </p>
                </>
              )}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="description" className={labelClass}>
                Deskripsi / Keterangan
              </label>

              <textarea
                id="description"
                name="description"
                rows={4}
                defaultValue={asset.description ?? ""}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* TOMBOL */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            href={`/dashboard/assets/${asset.id}`}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Save size={17} />
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
}

export default function EditAssetPage({
  params,
  searchParams,
}: EditAssetPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat formulir edit inventaris...
        </div>
      }
    >
      <EditAssetContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

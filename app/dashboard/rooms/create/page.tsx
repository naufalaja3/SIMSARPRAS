
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  DoorOpen,
  Save,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createRoom } from "../actions";

type CreateRoomPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

async function CreateRoomContent({
  searchParams,
}: CreateRoomPageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    user.role !== "WAKASEK_SARPRAS" ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const [buildings, responsibleUsers] = await Promise.all([
    prisma.building.findMany({
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        role: {
          in: [
            "WAKASEK_SARPRAS",
            "KEPALA_LAB",
            "KEPALA_TU",
          ],
        },
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  const errorMessages: Record<string, string> = {
    required: "Gedung, nama ruangan, dan kode ruangan wajib diisi.",
    invalid: "Data ruangan tidak valid. Periksa kembali isian formulir.",
    building: "Gedung yang dipilih tidak ditemukan.",
    responsible: "Penanggung jawab tidak valid atau tidak aktif.",
    duplicate: "Kode ruangan sudah digunakan. Gunakan kode lain.",
    failed: "Gagal menyimpan ruangan. Silakan coba kembali.",
  };

  const errorMessage = params.error
    ? errorMessages[params.error]
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/rooms"
          className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft size={18} />
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Tambah Ruangan
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Tambahkan data ruangan baru ke sistem.
          </p>
        </div>
      </div>

      {/* Error */}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Form */}
      <form
        action={createRoom}
        className="space-y-6 rounded-xl border border-gray-200 bg-white p-6"
      >
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4">
          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <DoorOpen size={22} />
          </div>

          <div>
            <h2 className="font-semibold text-gray-900">
              Informasi Ruangan
            </h2>
            <p className="text-xs text-gray-500">
              Lengkapi informasi ruangan berikut.
            </p>
          </div>
        </div>

        {/* Building */}
        <div className="space-y-2">
          <label
            htmlFor="buildingId"
            className="block text-sm font-medium text-gray-700"
          >
            Gedung <span className="text-red-500">*</span>
          </label>

          <select
            id="buildingId"
            name="buildingId"
            required
            defaultValue=""
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="" disabled>
              Pilih gedung
            </option>

            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name} ({building.code})
              </option>
            ))}
          </select>

          {buildings.length === 0 && (
            <p className="text-xs text-red-600">
              Belum ada data gedung. Tambahkan gedung terlebih dahulu.
            </p>
          )}
        </div>

        {/* Management Unit */}
        <div className="space-y-2">
          <label
            htmlFor="managementUnit"
            className="block text-sm font-medium text-gray-700"
          >
            Unit Pengelolaan <span className="text-red-500">*</span>
          </label>

          <select
            id="managementUnit"
            name="managementUnit"
            required
            defaultValue="UMUM"
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="UMUM">Umum</option>
            <option value="LABORATORIUM">Laboratorium</option>
            <option value="TU">Tata Usaha</option>
          </select>

          <p className="text-xs text-gray-500">
            Unit ini menentukan pihak yang bertanggung jawab
            mengelola aset di ruangan tersebut.
          </p>
        </div>

        {/* Room name */}
        <div className="space-y-2">
          <label
            htmlFor="name"
            className="block text-sm font-medium text-gray-700"
          >
            Nama Ruangan <span className="text-red-500">*</span>
          </label>

          <input
            id="name"
            name="name"
            type="text"
            required
            maxLength={150}
            placeholder="Contoh: Laboratorium Komputer"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* Room code */}
        <div className="space-y-2">
          <label
            htmlFor="code"
            className="block text-sm font-medium text-gray-700"
          >
            Kode Ruangan <span className="text-red-500">*</span>
          </label>

          <input
            id="code"
            name="code"
            type="text"
            required
            maxLength={30}
            placeholder="Contoh: LAB-KOM-01"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm uppercase text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <p className="text-xs text-gray-500">
            Kode ruangan harus unik dan tidak boleh sama dengan ruangan lain.
          </p>
        </div>

        {/* Floor */}
        <div className="space-y-2">
          <label
            htmlFor="floor"
            className="block text-sm font-medium text-gray-700"
          >
            Lantai <span className="text-red-500">*</span>
          </label>

          <input
            id="floor"
            name="floor"
            type="number"
            required
            min={1}
            step={1}
            defaultValue={1}
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <p className="text-xs text-gray-500">
            Masukkan nomor lantai tempat ruangan berada.
          </p>
        </div>

        {/* Responsible user */}
        <div className="space-y-2">
          <label
            htmlFor="responsibleUserId"
            className="block text-sm font-medium text-gray-700"
          >
            Penanggung Jawab
          </label>

          <select
            id="responsibleUserId"
            name="responsibleUserId"
            defaultValue=""
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">
              Belum ditentukan
            </option>

            {responsibleUsers.map((responsibleUser) => (
              <option
                key={responsibleUser.id}
                value={responsibleUser.id}
              >
                {responsibleUser.name} ({responsibleUser.username})
              </option>
            ))}
          </select>

          <p className="text-xs text-gray-500">
            Penanggung jawab dapat ditentukan sekarang atau nanti.
          </p>
        </div>

        {/* Status */}
        <div className="space-y-2">
          <label
            htmlFor="status"
            className="block text-sm font-medium text-gray-700"
          >
            Status Ruangan <span className="text-red-500">*</span>
          </label>

          <select
            id="status"
            name="status"
            required
            defaultValue="ACTIVE"
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Tidak Aktif</option>
          </select>
        </div>

        {/* Buttons */}
        <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/dashboard/rooms"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            disabled={buildings.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={17} />
            Simpan Ruangan
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CreateRoomPage(
  props: CreateRoomPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">
          Memuat formulir...
        </div>
      }
    >
      <CreateRoomContent {...props} />
    </Suspense>
  );
}

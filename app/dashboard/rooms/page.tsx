
import DeleteRoomButton from "./delete-room-button";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  DoorOpen,
  Plus,
  Search,
  Pencil,
  Building2,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

type RoomsPageProps = {
  searchParams: Promise<{
    search?: string;
    success?: string;
    error?: string;
  }>;
};

const managementUnitLabels: Record<string, string> = {
  UMUM: "Umum",
  LABORATORIUM: "Laboratorium",
  TU: "Tata Usaha",
};

const managementUnitStyles: Record<string, string> = {
  UMUM: "bg-blue-50 text-blue-700",
  LABORATORIUM: "bg-purple-50 text-purple-700",
  TU: "bg-orange-50 text-orange-700",
};

async function RoomsContent({ searchParams }: RoomsPageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !currentUser ||
    currentUser.role !== "WAKASEK_SARPRAS" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const search = params.search?.trim() || "";

  const rooms = await prisma.room.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search } },
            { code: { contains: search } },
            { building: { name: { contains: search } } },
            { building: { code: { contains: search } } },
          ],
        }
      : undefined,
    include: {
      building: {
        select: {
          name: true,
          code: true,
        },
      },
      responsibleUser: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [
      { building: { name: "asc" } },
      { floor: "asc" },
      { name: "asc" },
    ],
  });

  const totalRooms = await prisma.room.count();

  const activeRooms = await prisma.room.count({
    where: { status: "ACTIVE" },
  });

  const inactiveRooms = await prisma.room.count({
    where: { status: "INACTIVE" },
  });

  const successMessages: Record<string, string> = {
    created: "Ruangan berhasil ditambahkan.",
    updated: "Data ruangan berhasil diperbarui.",
    deleted: "Ruangan berhasil dihapus.",
  };

  const errorMessages: Record<string, string> = {
    invalid: "Permintaan tidak valid.",
    notfound: "Data ruangan tidak ditemukan.",
    required: "Mohon lengkapi seluruh data wajib.",
    building: "Gedung yang dipilih tidak ditemukan.",
    responsible: "Penanggung jawab tidak valid atau tidak aktif.",
    duplicate: "Kode ruangan sudah digunakan.",
    failed: "Gagal menyimpan data ruangan.",
    hasrecords:
      "Ruangan tidak dapat dihapus karena memiliki riwayat penempatan aset atau mutasi.",
    deletefailed: "Gagal menghapus ruangan. Silakan coba kembali.",
  };

  const successMessage = params.success
    ? successMessages[params.success]
    : null;

  const errorMessage = params.error
    ? errorMessages[params.error]
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Data Ruangan
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Kelola data ruangan dan penanggung jawab ruangan sekolah.
          </p>
        </div>

        <Link
          href="/dashboard/rooms/create"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Tambah Ruangan
        </Link>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <DoorOpen size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">Total Ruangan</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalRooms}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-3 text-green-600">
              <DoorOpen size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">Ruangan Aktif</p>
              <p className="text-2xl font-bold text-gray-900">
                {activeRooms}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-3 text-red-600">
              <DoorOpen size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Ruangan Tidak Aktif
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {inactiveRooms}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Room Table */}
      <div className="rounded-xl border border-gray-200 bg-white">
        {/* Search */}
        <div className="border-b border-gray-200 p-5">
          <form
            method="GET"
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                name="search"
                defaultValue={search}
                placeholder="Cari nama ruangan, kode, atau gedung..."
                className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
            >
              Cari
            </button>

            {search && (
              <Link
                href="/dashboard/rooms"
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Reset
              </Link>
            )}
          </form>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-center text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-5 py-4 font-semibold">No.</th>
                <th className="px-5 py-4 font-semibold">
                  Kode Ruangan
                </th>
                <th className="px-5 py-4 font-semibold">
                  Nama Ruangan
                </th>
                <th className="px-5 py-4 font-semibold">Gedung</th>
                <th className="px-5 py-4 font-semibold">Lantai</th>
                <th className="px-5 py-4 font-semibold">
                  Unit Pengelolaan
                </th>
                <th className="px-5 py-4 font-semibold">
                  Penanggung Jawab
                </th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {rooms.length > 0 ? (
                rooms.map((room, index) => (
                  <tr
                    key={room.id}
                    className="transition hover:bg-gray-50"
                  >
                    <td className="px-5 py-4 text-gray-700">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {room.code}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {room.name}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      <div className="flex items-center justify-center gap-1.5">
                        <Building2
                          size={15}
                          className="text-gray-400"
                        />
                        <span>{room.building.name}</span>
                      </div>

                      <p className="mt-1 text-xs text-gray-400">
                        {room.building.code}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      Lantai {room.floor}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                          managementUnitStyles[room.managementUnit] ??
                          "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {managementUnitLabels[room.managementUnit] ??
                          room.managementUnit}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {room.responsibleUser?.name || "-"}
                    </td>

                    <td className="px-5 py-4">
                      {room.status === "ACTIVE" ? (
                        <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                          Tidak Aktif
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          href={`/dashboard/rooms/${room.id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-100"
                        >
                          <Pencil size={14} />
                          Edit
                        </Link>

                        <DeleteRoomButton
                          id={room.id}
                          name={room.name}
                          code={room.code}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-gray-500"
                  >
                    <DoorOpen
                      size={36}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      {search
                        ? "Ruangan tidak ditemukan"
                        : "Belum ada data ruangan"}
                    </p>

                    <p className="mt-1 text-xs">
                      {search
                        ? "Coba gunakan kata kunci lain."
                        : "Silakan tambahkan data ruangan terlebih dahulu."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-5 py-4 text-xs text-gray-500">
          Menampilkan {rooms.length} ruangan
        </div>
      </div>
    </div>
  );
}

export default function RoomsPage(props: RoomsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">
          Memuat data ruangan...
        </div>
      }
    >
      <RoomsContent {...props} />
    </Suspense>
  );
}

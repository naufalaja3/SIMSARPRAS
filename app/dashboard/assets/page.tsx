import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Package, Eye, Pencil } from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

async function AssetsContent() {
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

  const assets = await prisma.asset.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      category: {
        select: {
          name: true,
          code: true,
        },
      },
      placements: {
        where: {
          endDate: null,
        },
        include: {
          room: {
            include: {
              building: true,
            },
          },
        },
        take: 1,
      },
    },
  });

  const totalAssets = assets.length;
  const availableAssets = assets.filter(
    (asset) => asset.status === "AVAILABLE"
  ).length;
  const borrowedAssets = assets.filter(
    (asset) => asset.status === "BORROWED"
  ).length;
  const maintenanceAssets = assets.filter(
    (asset) => asset.status === "MAINTENANCE"
  ).length;

  const conditionLabels: Record<string, string> = {
    GOOD: "Baik",
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
  };

  const statusLabels: Record<string, string> = {
    AVAILABLE: "Tersedia",
    BORROWED: "Dipinjam",
    MAINTENANCE: "Pemeliharaan",
    DISPOSED: "Dihapus",
  };

  const statusColors: Record<string, string> = {
    AVAILABLE: "bg-green-50 text-green-700",
    BORROWED: "bg-blue-50 text-blue-700",
    MAINTENANCE: "bg-yellow-50 text-yellow-700",
    DISPOSED: "bg-red-50 text-red-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Data Inventaris Barang
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Kelola seluruh data inventaris barang sekolah.
          </p>
        </div>

        <Link
          href="/dashboard/assets/create"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Tambah Barang
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Package size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Barang</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalAssets}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Barang Tersedia</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {availableAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Sedang Dipinjam</p>
          <p className="mt-2 text-2xl font-bold text-blue-600">
            {borrowedAssets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Pemeliharaan</p>
          <p className="mt-2 text-2xl font-bold text-yellow-600">
            {maintenanceAssets}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Daftar Inventaris
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Seluruh barang yang terdaftar dalam sistem.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">No.</th>
                <th className="px-5 py-4">Kode Barang</th>
                <th className="px-5 py-4">Nama Barang</th>
                <th className="px-5 py-4">Kategori</th>
                <th className="px-5 py-4">Lokasi</th>
                <th className="px-5 py-4">Kondisi</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {assets.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-12 text-center text-gray-500"
                  >
                    Belum ada data inventaris barang.
                  </td>
                </tr>
              ) : (
                assets.map((asset, index) => {
                  const placement = asset.placements[0];

                  const location = placement
                    ? `${placement.room.building.name} - ${placement.room.name}`
                    : "Belum ditempatkan";

                  return (
                    <tr
                      key={asset.id}
                      className="transition hover:bg-gray-50"
                    >
                      <td className="px-5 py-4 text-gray-500">
                        {index + 1}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700">
                          {asset.assetCode}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-900">
                        {asset.name}
                        {asset.brand && (
                          <p className="mt-1 text-xs text-gray-500">
                            {asset.brand}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {asset.category.name}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {location}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {conditionLabels[asset.condition]}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            statusColors[asset.status]
                          }`}
                        >
                          {statusLabels[asset.status]}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/dashboard/assets/${asset.id}`}
                            className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
                          >
                            <Eye size={14} />
                            Detail
                          </Link>

                          <Link
                            href={`/dashboard/assets/${asset.id}/edit`}
                            className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                          >
                            <Pencil size={14} />
                            Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AssetsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat data inventaris...
        </div>
      }
    >
      <AssetsContent />
    </Suspense>
  );
}

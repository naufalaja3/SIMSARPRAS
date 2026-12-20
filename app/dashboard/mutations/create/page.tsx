import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, ArrowLeftRight } from "lucide-react";

import { Prisma } from "@/src/generated/prisma/client";
import { prisma } from "@/src/lib/prisma";

import {
  requireAssetUser,
  getManagedUnit,
} from "@/src/lib/asset-access";

import MutationCreateForm from "./mutation-create-form";

async function MutationCreateContent() {
  await connection();

  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);

  const stockLocationWhere: Prisma.AssetStockLocationWhereInput = {
    availableQuantity: {
      gt: 0,
    },
    ...(managedUnit !== null
      ? {
          room: {
            managementUnit: managedUnit,
          },
        }
      : {}),
  };

  const roomWhere: Prisma.RoomWhereInput = {
    status: "ACTIVE",
    ...(managedUnit !== null
      ? {
          managementUnit: managedUnit,
        }
      : {}),
  };

  const [assets, rooms] = await Promise.all([
    prisma.asset.findMany({
      where: {
        stockLocations: {
          some: stockLocationWhere,
        },
      },
      select: {
        id: true,
        assetCode: true,
        name: true,
        trackingType: true,
        stockLocations: {
          where: stockLocationWhere,
          select: {
            id: true,
            roomId: true,
            locationKey: true,
            availableQuantity: true,
            room: {
              select: {
                id: true,
                name: true,
                code: true,
                building: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: {
            locationKey: "asc",
          },
        },
      },
      orderBy: [
        { assetCode: "asc" },
        { name: "asc" },
      ],
    }),

    prisma.room.findMany({
      where: roomWhere,
      select: {
        id: true,
        name: true,
        code: true,
        building: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [
        {
          building: {
            name: "asc",
          },
        },
        {
          name: "asc",
        },
      ],
    }),
  ]);

  const formAssets = assets.map((asset) => ({
    id: asset.id,
    assetCode: asset.assetCode,
    name: asset.name,
    trackingType: asset.trackingType,
    stockLocations: asset.stockLocations.map((location) => ({
      id: location.id,
      roomId: location.roomId,
      locationKey: location.locationKey,
      availableQuantity: location.availableQuantity,
      room: location.room
        ? {
            id: location.room.id,
            name: location.room.name,
            code: location.room.code,
            buildingName: location.room.building.name,
          }
        : null,
    })),
  }));

  const formRooms = rooms.map((room) => ({
    id: room.id,
    name: room.name,
    code: room.code,
    buildingName: room.building.name,
  }));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/mutations"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-blue-700"
        >
          <ArrowLeft size={16} />
          Kembali ke Mutasi Aset
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <ArrowLeftRight size={24} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Buat Permintaan Mutasi
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Isi informasi pemindahan aset dari lokasi asal ke lokasi tujuan.
            </p>
          </div>
        </div>
      </div>

      {formAssets.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-gray-900">
            Tidak Ada Stok yang Bisa Dimutasi
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Belum ada aset dengan stok tersedia di lokasi yang dapat kamu kelola.
          </p>

          <Link
            href="/dashboard/assets"
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Lihat Inventaris Aset
          </Link>
        </div>
      ) : formRooms.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-gray-900">
            Tidak Ada Ruangan Tujuan
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Belum ada ruangan aktif yang tersedia untuk unit pengelolaanmu.
          </p>
        </div>
      ) : (
        <MutationCreateForm
          assets={formAssets}
          rooms={formRooms}
        />
      )}
    </div>
  );
}

export default function MutationCreatePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memuat formulir mutasi...
        </div>
      }
    >
      <MutationCreateContent />
    </Suspense>
  );
}
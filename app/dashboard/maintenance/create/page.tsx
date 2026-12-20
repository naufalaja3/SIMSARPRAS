
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, ClipboardPlus } from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";
import MaintenanceCreateForm from "./maintenance-create-form";

type CreateMaintenancePageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  asset_required: "Silakan pilih barang inventaris.",
  location_required: "Silakan pilih lokasi stok barang.",
  description_invalid: "Deskripsi kerusakan minimal 5 karakter.",
  description_too_long: "Deskripsi kerusakan maksimal 5.000 karakter.",
  severity_invalid: "Tingkat kerusakan tidak valid.",
  quantity_invalid: "Jumlah barang tidak valid.",
  individual_quantity_invalid:
    "Jumlah tidak valid. Barang individual hanya memiliki 1 unit.",
  active_report_exists:
    "Barang ini masih memiliki laporan kerusakan yang aktif.",
  insufficient_stock:
    "Jumlah barang yang dilaporkan melebihi stok yang tersedia dan tercatat rusak di lokasi tersebut.",
  stock_invalid:
    "Data stok barang tidak konsisten. Periksa kembali data inventaris.",
  create_failed:
    "Gagal membuat laporan kerusakan. Silakan coba kembali.",
};

export default async function CreateMaintenancePage({
  searchParams,
}: CreateMaintenancePageProps) {
  await connection();

  const user = await requireAssetUser();
  const params = await searchParams;

  const errorMessage = params.error
    ? ERROR_MESSAGES[params.error] ??
      "Terjadi kesalahan saat membuat laporan."
    : null;

  const managedUnit = getManagedUnit(user.role);

  const stockLocationWhere = {
    OR: [
      {
        availableQuantity: {
          gt: 0,
        },
      },
      {
        damagedQuantity: {
          gt: 0,
        },
      },
    ],
    ...(managedUnit
      ? {
          room: {
            managementUnit: managedUnit,
          },
        }
      : {}),
  };

  const assets = await prisma.asset.findMany({
    where: {
      ...getAssetScopeWhere(user.role),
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
          availableQuantity: true,
          damagedQuantity: true,
          room: {
            select: {
              name: true,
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
    orderBy: {
      name: "asc",
    },
  });

  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/maintenance"
          className="rounded-lg border border-gray-300 p-2 text-gray-700 transition hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-black">
            Buat Laporan Kerusakan
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Laporkan barang inventaris yang mengalami kerusakan.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errorMessage}
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3 border-b border-gray-200 pb-4">
          <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
            <ClipboardPlus size={22} />
          </div>

          <div>
            <h2 className="font-semibold text-black">
              Informasi Kerusakan
            </h2>
            <p className="text-sm text-gray-500">
              Pilih barang dan lokasi stok yang mengalami kerusakan.
            </p>
          </div>
        </div>

        <MaintenanceCreateForm assets={assets} />
      </div>
    </main>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Package,
  User,
  XCircle,
} from "lucide-react";
import { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getManagedUnit,
} from "@/src/lib/asset-access";

import MutationDetailActions from "./mutation-detail-actions";

type PageProps = {
  params: Promise<{ id: string }>;
};

const statusLabels: Record<string, string> = {
  PENDING: "Menunggu Persetujuan",
  APPROVED: "Disetujui",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
};

const statusStyles: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

const mutationInclude = {
  requester: {
    select: {
      id: true,
      name: true,
    },
  },
  approver: {
    select: {
      id: true,
      name: true,
    },
  },
  items: {
    include: {
      asset: {
        select: {
          id: true,
          assetCode: true,
          name: true,
          trackingType: true,
          quantity: true,
        },
      },
      sourceRoom: {
        select: {
          id: true,
          name: true,
          code: true,
          managementUnit: true,
          building: {
            select: {
              name: true,
            },
          },
        },
      },
      destinationRoom: {
        select: {
          id: true,
          name: true,
          code: true,
          managementUnit: true,
          building: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.MutationInclude;

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function InfoCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-2 text-gray-400">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>

      <p className="mt-2 break-words text-sm font-semibold text-gray-900">
        {value}
      </p>
    </div>
  );
}

function MutationDetailContent({ id }: { id: string }) {
  return <MutationDetailData id={id} />;
}

async function MutationDetailData({ id }: { id: string }) {
  await connection();

  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);
  const isWakasek = user.role === "WAKASEK_SARPRAS";

  const scopeWhere: Prisma.MutationWhereInput = managedUnit
    ? {
        AND: [
          {
            items: {
              some: {
                sourceRoom: {
                  is: {
                    managementUnit: managedUnit,
                  },
                },
                destinationRoom: {
                  is: {
                    managementUnit: managedUnit,
                  },
                },
              },
            },
          },
          {
            items: {
              every: {
                AND: [
                  {
                    sourceRoom: {
                      is: {
                        managementUnit: managedUnit,
                      },
                    },
                  },
                  {
                    destinationRoom: {
                      is: {
                        managementUnit: managedUnit,
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      }
    : {};

  const mutation = await prisma.mutation.findFirst({
    where: {
      AND: [
        { id },
        scopeWhere,
      ],
    },
    include: mutationInclude,
  });

  if (!mutation) {
    notFound();
  }

  const totalQuantity = mutation.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard/mutations"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Kembali ke Mutasi Aset
          </Link>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <ArrowLeftRight size={24} />
            </div>

            <div>
              <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                Detail Mutasi Aset
              </h1>

              <p className="mt-1 text-sm text-gray-500">
                {mutation.mutationCode}
              </p>
            </div>
          </div>
        </div>

        <span
          className={`inline-flex w-fit items-center rounded-full px-3 py-2 text-xs font-semibold ${
            statusStyles[mutation.status] ??
            "bg-gray-100 text-gray-700"
          }`}
        >
          {statusLabels[mutation.status] ?? mutation.status}
        </span>
      </div>

      {/* Information */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InfoCard
          label="Tanggal Mutasi"
          value={formatDate(mutation.mutationDate)}
          icon={<CalendarDays size={16} />}
        />

        <InfoCard
          label="Pemohon"
          value={mutation.requester?.name ?? "-"}
          icon={<User size={16} />}
        />

        <InfoCard
          label="Jumlah Jenis Aset"
          value={`${mutation.items.length} jenis`}
          icon={<Package size={16} />}
        />

        <InfoCard
          label="Total Kuantitas"
          value={`${totalQuantity.toLocaleString("id-ID")} unit`}
          icon={<ArrowLeftRight size={16} />}
        />
      </div>

      {/* Reason */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <FileText size={18} className="text-gray-500" />

          <h2 className="font-semibold text-gray-900">
            Informasi Permintaan
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-gray-500">
              Alasan Mutasi
            </p>

            <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
              {mutation.reason}
            </p>
          </div>

          {mutation.notes && (
            <div>
              <p className="text-xs font-medium text-gray-500">
                Catatan
              </p>

              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
                {mutation.notes}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Item list */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900">
            Daftar Aset yang Dimutasi
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Rincian aset, lokasi asal, lokasi tujuan, dan jumlah pemindahan.
          </p>
        </div>

        <div className="divide-y divide-gray-100">
          {mutation.items.map((item, index) => (
            <div key={item.id} className="p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-gray-400">
                    Barang {index + 1}
                  </p>

                  <h3 className="mt-1 font-semibold text-gray-900">
                    {item.asset.name}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Kode: {item.asset.assetCode}
                  </p>
                </div>

                <div className="rounded-lg bg-blue-50 px-3 py-2 text-right">
                  <p className="text-[10px] font-medium text-blue-600">
                    Jumlah Mutasi
                  </p>

                  <p className="text-lg font-bold text-blue-700">
                    {item.quantity}
                    <span className="ml-1 text-xs font-medium">
                      unit
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                {/* Source */}
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-500">
                    <MapPin size={14} />
                    Lokasi Asal
                  </div>

                  <p className="text-sm font-semibold text-gray-900">
                    {item.sourceRoom?.name ?? "Stok Belum Ditempatkan"}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {item.sourceRoom
                      ? `${item.sourceRoom.building.name} • ${item.sourceRoom.code}`
                      : "UNASSIGNED"}
                  </p>
                </div>

                <div className="hidden text-gray-400 md:block">
                  <ArrowLeftRight size={22} />
                </div>

                {/* Destination */}
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-blue-600">
                    <MapPin size={14} />
                    Lokasi Tujuan
                  </div>

                  <p className="text-sm font-semibold text-gray-900">
                    {item.destinationRoom?.name ?? "-"}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {item.destinationRoom
                      ? `${item.destinationRoom.building.name} • ${item.destinationRoom.code}`
                      : "Lokasi tidak tersedia"}
                  </p>
                </div>
              </div>

              {item.notes && (
                <div className="mt-3 rounded-lg bg-gray-50 p-3">
                  <p className="text-xs font-medium text-gray-500">
                    Catatan Barang
                  </p>

                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                    {item.notes}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Processing information */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-gray-900">
          Informasi Pemrosesan
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-gray-500">
              Status Saat Ini
            </p>

            <p className="mt-1 text-sm font-semibold text-gray-900">
              {statusLabels[mutation.status] ?? mutation.status}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Diproses Oleh
            </p>

            <p className="mt-1 text-sm font-semibold text-gray-900">
              {mutation.approver?.name ?? "Belum diproses"}
            </p>
          </div>
        </div>

        {mutation.status === "PENDING" && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-amber-800">
            <Clock size={17} className="mt-0.5 shrink-0" />

            <p className="text-xs leading-relaxed">
              Permintaan ini masih menunggu pemeriksaan dan persetujuan
              dari WAKASEK Sarpras. Stok belum dipindahkan.
            </p>
          </div>
        )}

        {mutation.status === "APPROVED" && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-blue-800">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />

            <p className="text-xs leading-relaxed">
              Permintaan telah disetujui. Stok belum berpindah dan
              menunggu proses penyelesaian oleh WAKASEK Sarpras.
            </p>
          </div>
        )}

        {mutation.status === "COMPLETED" && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-green-50 p-3 text-green-800">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />

            <p className="text-xs leading-relaxed">
              Mutasi telah diselesaikan. Stok sudah dipindahkan ke
              lokasi tujuan.
            </p>
          </div>
        )}

        {mutation.status === "REJECTED" && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-red-800">
            <XCircle size={17} className="mt-0.5 shrink-0" />

            <p className="text-xs leading-relaxed">
              Permintaan mutasi telah ditolak. Stok tidak mengalami
              perubahan.
            </p>
          </div>
        )}
      </section>

      {/* Actions */}
      {isWakasek &&
        (mutation.status === "PENDING" ||
          mutation.status === "APPROVED") && (
          <MutationDetailActions
            mutationId={mutation.id}
            status={mutation.status}
          />
        )}

      <div className="flex justify-start">
        <Link
          href="/dashboard/mutations"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
          Kembali
        </Link>
      </div>
    </div>
  );
}

export default function MutationDetailPage({
  params,
}: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memuat detail mutasi...
        </div>
      }
    >
      <MutationDetailContentWrapper params={params} />
    </Suspense>
  );
}

async function MutationDetailContentWrapper({
  params,
}: PageProps) {
  const { id } = await params;

  return <MutationDetailContent id={id} />;
}
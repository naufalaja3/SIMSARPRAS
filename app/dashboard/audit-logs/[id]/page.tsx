
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CircleUserRound,
  Database,
  Globe,
  History,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

type AuditLogDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function AuditLogDetailContent({
  params,
}: AuditLogDetailPageProps) {
  const { id } = await params;

  // Memeriksa sesi pengguna
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  // Memastikan hanya Wakasek Sarpras aktif yang dapat mengakses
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

  if (
    !currentUser ||
    currentUser.role !== "WAKASEK_SARPRAS" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  // Mengambil detail audit log
  const log = await prisma.auditLog.findUnique({
    where: {
      id,
    },
    include: {
      user: {
        select: {
          name: true,
          username: true,
          role: true,
        },
      },
    },
  });

  if (!log) {
    notFound();
  }

  const actionLabels: Record<string, string> = {
    CREATE: "Membuat Data",
    UPDATE: "Mengubah Data",
    DELETE: "Menghapus Data",
    ACTIVATE: "Mengaktifkan Akun",
    DEACTIVATE: "Menonaktifkan Akun",
  };

  const actionColors: Record<string, string> = {
    CREATE: "bg-green-100 text-green-700",
    UPDATE: "bg-blue-100 text-blue-700",
    DELETE: "bg-red-100 text-red-700",
    ACTIVATE: "bg-emerald-100 text-emerald-700",
    DEACTIVATE: "bg-orange-100 text-orange-700",
  };

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
  }).format(log.createdAt);

  function formatJson(value: unknown) {
    if (value === null || value === undefined) {
      return null;
    }

    return JSON.stringify(value, null, 2);
  }

  const oldValues = formatJson(log.oldValues);
  const newValues = formatJson(log.newValues);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
            <Link
              href="/dashboard/audit-logs"
              className="transition hover:text-blue-600"
            >
              Riwayat Aktivitas
            </Link>
            <span>/</span>
            <span className="text-gray-700">Detail Aktivitas</span>
          </div>

          <h1 className="text-2xl font-bold text-gray-900">
            Detail Riwayat Aktivitas
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Informasi lengkap mengenai aktivitas yang tercatat dalam sistem.
          </p>
        </div>

        <Link
          href="/dashboard/audit-logs"
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
          Kembali
        </Link>
      </div>

      {/* Informasi utama */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <History size={20} />
            </div>

            <div>
              <p className="text-sm text-gray-500">Jenis Aktivitas</p>
              <span
                className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  actionColors[log.action] ??
                  "bg-gray-100 text-gray-700"
                }`}
              >
                {actionLabels[log.action] ?? log.action}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-50 p-3 text-purple-600">
              <CalendarDays size={20} />
            </div>

            <div>
              <p className="text-sm text-gray-500">Waktu Aktivitas</p>
              <p className="mt-1 text-sm font-semibold text-gray-900">
                {formattedDate}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Informasi aktivitas */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Informasi Aktivitas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
              <CircleUserRound size={16} />
              Pengguna
            </div>

            <p className="font-medium text-gray-900">
              {log.user?.name ?? "Pengguna tidak tersedia"}
            </p>

            <p className="text-sm text-gray-500">
              {log.user
                ? `@${log.user.username} • ${log.user.role}`
                : "Akun pengguna sudah tidak tersedia"}
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
              <Database size={16} />
              Jenis Data
            </div>

            <p className="font-medium text-gray-900">
              {log.entityType}
            </p>
          </div>

          <div>
            <p className="mb-1 text-sm text-gray-500">
              ID Data
            </p>

            <p className="break-all font-mono text-sm text-gray-800">
              {log.entityId}
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
              <Globe size={16} />
              IP Address
            </div>

            <p className="font-medium text-gray-900">
              {log.ipAddress ?? "Tidak tersedia"}
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="mb-1 text-sm text-gray-500">
              ID Riwayat Aktivitas
            </p>

            <p className="break-all font-mono text-xs text-gray-600">
              {log.id}
            </p>
          </div>
        </div>
      </div>

      {/* Data sebelum perubahan */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Data Sebelum Perubahan
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Kondisi data sebelum aktivitas dilakukan.
          </p>
        </div>

        <div className="p-5">
          {oldValues ? (
            <pre className="overflow-x-auto rounded-lg bg-gray-50 p-4 text-xs leading-6 text-gray-700">
              {oldValues}
            </pre>
          ) : (
            <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
              Tidak ada data sebelumnya.
            </p>
          )}
        </div>
      </div>

      {/* Data setelah perubahan */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Data Setelah Perubahan
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Kondisi data setelah aktivitas dilakukan.
          </p>
        </div>

        <div className="p-5">
          {newValues ? (
            <pre className="overflow-x-auto rounded-lg bg-gray-50 p-4 text-xs leading-6 text-gray-700">
              {newValues}
            </pre>
          ) : (
            <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
              Tidak ada data setelah perubahan.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuditLogDetailPage({
  params,
}: AuditLogDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat detail riwayat aktivitas...
        </div>
      }
    >
      <AuditLogDetailContent params={params} />
    </Suspense>
  );
}

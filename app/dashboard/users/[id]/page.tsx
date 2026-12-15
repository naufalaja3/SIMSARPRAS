
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  User,
  Mail,
  Shield,
  CalendarDays,
  Clock,
  AtSign,
  Pencil,
} from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

const roleLabels: Record<string, string> = {
  WAKASEK_SARPRAS: "Wakil Kepala Sekolah Sarpras",
  KEPALA_LAB: "Kepala Laboratorium",
  KEPALA_TU: "Kepala Tata Usaha",

  // Role lama untuk kompatibilitas data historis
  ADMIN: "Administrator (Role Lama)",
  SARPRAS: "Petugas Sarpras (Role Lama)",
  TEACHER: "Guru / Staff (Nonaktif)",
  PRINCIPAL: "Kepala Sekolah (Nonaktif)",
};

type UserDetailProps = {
  params: Promise<{ id: string }>;
};

async function UserDetail({ params }: UserDetailProps) {
  await connection();

  const session = await auth();

  // Hanya ADMIN yang boleh mengakses halaman ini
  if (!session?.user || session.user.role !== "WAKASEK_SARPRAS") {
    redirect("/dashboard");
  }

  const { id } = await params;

  const user = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    notFound();
  }

  const formattedDate = (date: Date) =>
    new Date(date).toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <Link
          href="/dashboard/users"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Kembali ke Manajemen Pengguna
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-700">
              ADMINISTRASI
            </p>

            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Detail Pengguna
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Informasi lengkap akun pengguna SIMSARPRAS.
            </p>
          </div>

          <Link
            href={`/dashboard/users/${user.id}/edit`}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Pencil size={17} />
            Edit Pengguna
          </Link>
        </div>
      </div>

      {/* Profil Pengguna */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
            <User size={38} />
          </div>

          <div className="flex-1">
            <h2 className="text-xl font-bold text-slate-900">
              {user.name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              @{user.username}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                {roleLabels[user.role]}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  user.isActive
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {user.isActive ? "Aktif" : "Nonaktif"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Informasi Akun */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-6">
          <h2 className="font-bold text-slate-800">
            Informasi Akun
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Rincian identitas dan informasi akun pengguna.
          </p>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          <InfoItem
            icon={<User size={19} />}
            label="Nama Lengkap"
            value={user.name}
          />

          <InfoItem
            icon={<AtSign size={19} />}
            label="Username"
            value={user.username}
          />

          <InfoItem
            icon={<Mail size={19} />}
            label="Email"
            value={user.email}
          />

          <InfoItem
            icon={<Shield size={19} />}
            label="Role Pengguna"
            value={roleLabels[user.role]}
          />

          <InfoItem
            icon={<CalendarDays size={19} />}
            label="Tanggal Dibuat"
            value={formattedDate(user.createdAt)}
          />

          <InfoItem
            icon={<Clock size={19} />}
            label="Terakhir Diperbarui"
            value={formattedDate(user.updatedAt)}
          />
        </div>
      </section>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="rounded-xl bg-slate-100 p-3 text-slate-600">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-sm text-slate-500">
          {label}
        </p>

        <p className="mt-1 break-words font-semibold text-slate-800">
          {value}
        </p>
      </div>
    </div>
  );
}

export default function UserDetailPage({
  params,
}: UserDetailProps) {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-5">
          <div className="h-8 w-56 rounded bg-slate-200" />
          <div className="h-40 rounded-2xl bg-slate-200" />
          <div className="h-64 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <UserDetail params={params} />
    </Suspense>
  );
}

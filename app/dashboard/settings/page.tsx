
import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { redirect } from "next/navigation";
import {
  Settings,
  UserRound,
  ShieldCheck,
} from "lucide-react";

import SettingsForm from "./settings-form";

const errorMessages: Record<string, string> = {
  profile_invalid: "Nama, username, atau email tidak valid. Periksa kembali data yang dimasukkan.",
  profile_duplicate: "Username atau email sudah digunakan akun lain.",
  password_invalid: "Password baru minimal 8 karakter dan konfirmasi harus sama.",
  password_current: "Password saat ini yang kamu masukkan salah.",
  password_same: "Password baru harus berbeda dari password saat ini.",
  school_invalid: "Periksa kembali data identitas sekolah. Ada data yang melebihi batas karakter.",
  school_email: "Format email sekolah tidak valid.",
  academic_year: "Format tahun ajaran harus seperti 2026/2027.",
  logo_invalid: "Logo harus berupa JPG, PNG, atau WEBP dengan ukuran maksimal 2 MB.",
};

const successMessages: Record<string, string> = {
  profile: "Profil akun berhasil diperbarui.",
  password: "Password akun berhasil diperbarui.",
  school: "Identitas sekolah berhasil diperbarui.",
};

async function SettingsContent({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
}) {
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
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !currentUser ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/login");
  }

  const isWakasek =
    currentUser.role === "WAKASEK_SARPRAS";

  const schoolSetting = isWakasek
    ? await prisma.schoolSetting.findFirst()
    : null;

  const query = await searchParams;

  const errorMessage = query.error
    ? errorMessages[query.error] ?? null
    : null;

  const successMessage = query.success
    ? successMessages[query.success] ?? null
    : null;

  const roleLabels: Record<string, string> = {
    WAKASEK_SARPRAS: "Wakasek Sarpras",
    KEPALA_LAB: "Kepala Laboratorium",
    KEPALA_TU: "Kepala Tata Usaha",
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Settings size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">
                Pengaturan
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Kelola informasi sekolah dan pengaturan akun SIMSARPRAS.
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <ShieldCheck size={14} />
            {roleLabels[currentUser.role] ?? currentUser.role}
          </span>
        </div>
      </div>

      {/* Notifikasi */}
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      {/* Form Settings */}
      <SettingsForm
        user={{
          id: currentUser.id,
          name: currentUser.name,
          username: currentUser.username,
          email: currentUser.email,
          role: currentUser.role,
        }}
        schoolSetting={schoolSetting}
        isWakasek={isWakasek}
      />

      {/* Informasi Sistem */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Settings size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-slate-800">
              Informasi Sistem
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Informasi aplikasi dan hak akses akun.
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Nama Aplikasi
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              SIMSARPRAS
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Hak Akses
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {roleLabels[currentUser.role] ?? currentUser.role}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Status Akun
            </p>
            <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Aktif
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Username
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              @{currentUser.username}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl animate-pulse space-y-6">
          <div className="h-16 rounded-xl bg-slate-200" />
          <div className="h-72 rounded-2xl bg-slate-200" />
          <div className="h-64 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "../../../../src/auth";
import { prisma } from "../../../../src/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  UserPlus,
  UserRound,
  ShieldCheck,
  LockKeyhole,
  Mail,
  AtSign,
  User,
  Info,
} from "lucide-react";
import { createUser } from "../actions";

const errorMessages: Record<string, string> = {
  empty: "Semua kolom wajib diisi.",
  length: "Nama, username, atau email melebihi batas karakter.",
  password: "Password minimal harus 8 karakter.",
  role: "Role yang dipilih tidak valid.",
  email: "Format email tidak valid.",
  duplicate: "Username atau email sudah digunakan.",
};

async function NewUserContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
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
  const errorMessage = params.error
    ? errorMessages[params.error]
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Breadcrumb dan Header */}
      <div className="space-y-4">
        <Link
          href="/dashboard/users"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Manajemen Pengguna
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserPlus size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">
                Tambah Pengguna
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Buat akun baru untuk mengakses sistem SIMSARPRAS.
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <ShieldCheck size={14} />
            Akses Wakasek Sarpras
          </span>
        </div>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Form */}
      <form action={createUser} className="space-y-6">
        {/* Informasi Akun */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <UserRound size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-slate-800">
                Informasi Akun
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Masukkan identitas pengguna yang akan dibuat.
              </p>
            </div>
          </div>

          <div className="grid gap-5 p-6 md:grid-cols-2">
            {/* Nama */}
            <div className="space-y-2">
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700"
              >
                Nama Lengkap
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <User
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="name"
                  type="text"
                  name="name"
                  required
                  maxLength={150}
                  placeholder="Masukkan nama lengkap"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            {/* Username */}
            <div className="space-y-2">
              <label
                htmlFor="username"
                className="block text-sm font-medium text-slate-700"
              >
                Username
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <AtSign
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="username"
                  type="text"
                  name="username"
                  required
                  maxLength={50}
                  placeholder="Contoh: ahmad123"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-2 md:col-span-2">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700"
              >
                Alamat Email
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <Mail
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="email"
                  type="email"
                  name="email"
                  required
                  maxLength={150}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
              <p className="text-xs text-slate-400">
                Gunakan alamat email yang masih aktif.
              </p>
            </div>
          </div>
        </section>

        {/* Keamanan dan Hak Akses */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <LockKeyhole size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-slate-800">
                Keamanan dan Hak Akses
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Atur kata sandi dan tanggung jawab pengguna.
              </p>
            </div>
          </div>

          <div className="space-y-5 p-6">
            {/* Password */}
            <div className="space-y-2">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="password"
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  placeholder="Masukkan password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <p className="text-xs text-slate-400">
                Password harus terdiri dari minimal 8 karakter.
              </p>
            </div>

            {/* Role */}
            <div className="space-y-2">
              <label
                htmlFor="role"
                className="block text-sm font-medium text-slate-700"
              >
                Role Pengguna
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="role"
                name="role"
                required
                defaultValue="KEPALA_LAB"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="WAKASEK_SARPRAS">
                  Wakasek Sarpras
                </option>
                <option value="KEPALA_LAB">
                  Kepala Laboratorium
                </option>
                <option value="KEPALA_TU">
                  Kepala Tata Usaha
                </option>
              </select>

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <Info
                    size={17}
                    className="mt-0.5 shrink-0 text-blue-600"
                  />
                  <p className="text-xs leading-relaxed text-blue-800">
                    Hak akses pengguna akan disesuaikan dengan role
                    yang dipilih. Pastikan role sesuai dengan
                    tanggung jawab pengguna di sekolah.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tombol Aksi */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            href="/dashboard/users"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
          >
            <UserPlus size={17} />
            Simpan Pengguna
          </button>
        </div>
      </form>
    </div>
  );
}

export default function NewUserPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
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
      <NewUserContent searchParams={searchParams} />
    </Suspense>
  );
}


import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "../../../../src/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createUser } from "../actions";

// Pesan kesalahan
const errorMessages: Record<string, string> = {
  empty: "Semua kolom wajib diisi.",
  password: "Password minimal harus 8 karakter.",
  role: "Role yang dipilih tidak valid.",
  email: "Format email tidak valid.",
  duplicate: "Username atau email sudah digunakan.",
};

// Komponen utama formulir
async function NewUserContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Menandai bahwa komponen membutuhkan data dinamis
  await connection();

  // Validasi autentikasi
  const session = await auth();

  if (!session?.user || session.user.role !== "WAKASEK_SARPRAS") {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const errorMessage = params.error
    ? errorMessages[params.error]
    : null;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div>
        <Link
          href="/dashboard/users"
          className="text-sm text-slate-500 hover:text-blue-600"
        >
          ← Kembali ke Manajemen Pengguna
        </Link>

        <h1 className="mt-3 text-2xl font-bold text-slate-800">
          Tambah Pengguna
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Tambahkan akun pengguna baru ke sistem SIMSARPRAS.
        </p>
      </div>

      {/* Pesan Kesalahan */}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Formulir */}
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <form action={createUser} className="space-y-5">

          {/* Nama Lengkap */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Nama Lengkap
            </label>

            <input
              type="text"
              name="name"
              required
              maxLength={150}
              placeholder="Masukkan nama lengkap"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Username */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Username
            </label>

            <input
              type="text"
              name="username"
              required
              maxLength={50}
              placeholder="Contoh: ahmad123"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Email */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Email
            </label>

            <input
              type="email"
              name="email"
              required
              maxLength={150}
              placeholder="nama@email.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Password */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Password
            </label>

            <input
              type="password"
              name="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Role */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Role Pengguna
            </label>

            <select
              name="role"
              required
              defaultValue="TEACHER"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ADMIN">Administrator</option>
              <option value="SARPRAS">Petugas Sarpras</option>
              <option value="TEACHER">Guru / Staff</option>
              <option value="PRINCIPAL">Kepala Sekolah</option>
            </select>
          </div>

          {/* Tombol */}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Link
              href="/dashboard/users"
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Batal
            </Link>

            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Simpan Pengguna
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

// Halaman utama dengan Suspense
export default function NewUserPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-5">
          <div className="h-8 w-56 rounded bg-slate-200" />
          <div className="h-96 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <NewUserContent searchParams={searchParams} />
    </Suspense>
  );
}


import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { updateUser } from "../../actions";

const errorMessages: Record<string, string> = {
  empty: "Nama, username, email, dan role wajib diisi.",
  length: "Ada data yang melebihi batas panjang karakter.",
  password: "Password baru minimal harus 8 karakter.",
  role: "Role yang dipilih tidak valid.",
  email: "Format email tidak valid.",
  duplicate: "Username atau email sudah digunakan pengguna lain.",
};

async function EditUserContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();

  const session = await auth();

  if (!session?.user || session.user.role !== "WAKASEK_SARPRAS") {
    redirect("/dashboard");
  }

  const { id } = await params;
  const query = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
    },
  });

  if (!user) {
    notFound();
  }

  const errorMessage = query.error
    ? errorMessages[query.error]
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
          Edit Pengguna
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Perbarui informasi akun dan hak akses pengguna.
        </p>
      </div>

      {/* Pesan Kesalahan */}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Form Edit */}
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <form action={updateUser} className="space-y-5">
          <input type="hidden" name="id" value={user.id} />

          {/* Nama */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Nama Lengkap
            </label>
            <input
              type="text"
              name="name"
              required
              maxLength={150}
              defaultValue={user.name}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
              defaultValue={user.username}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
              defaultValue={user.email}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Password Baru */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Password Baru
              <span className="ml-2 font-normal text-slate-400">
                (Opsional)
              </span>
            </label>
            <input
              type="password"
              name="password"
              minLength={8}
              placeholder="Kosongkan jika tidak ingin mengganti password"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1 text-xs text-slate-500">
              Isi minimal 8 karakter jika ingin mengganti password.
            </p>
          </div>

          {/* Role */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Role Pengguna
            </label>
            <select
              name="role"
              required
              defaultValue={user.role}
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
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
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
      <EditUserContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

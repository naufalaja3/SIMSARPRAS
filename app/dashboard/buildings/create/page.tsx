
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Building2, Save } from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createBuilding } from "../actions";

type CreateBuildingPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

async function CreateBuildingContent({
  searchParams,
}: CreateBuildingPageProps) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    !["ADMIN", "SARPRAS"].includes(user.role) ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const errorMessages: Record<string, string> = {
    required: "Nama gedung dan kode gedung wajib diisi.",
    length: "Nama atau kode gedung melebihi batas karakter.",
    duplicate: "Kode gedung sudah digunakan. Gunakan kode lain.",
    failed: "Gagal menyimpan gedung. Silakan coba kembali.",
  };

  const errorMessage = params.error
    ? errorMessages[params.error]
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/buildings"
          className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft size={18} />
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Tambah Gedung
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Tambahkan data gedung baru ke sistem.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <form
        action={createBuilding}
        className="space-y-6 rounded-xl border border-gray-200 bg-white p-6"
      >
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4">
          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <Building2 size={22} />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">
              Informasi Gedung
            </h2>
            <p className="text-xs text-gray-500">
              Lengkapi informasi gedung berikut.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="name"
            className="block text-sm font-medium text-gray-700"
          >
            Nama Gedung <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            maxLength={150}
            placeholder="Contoh: Gedung A"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="code"
            className="block text-sm font-medium text-gray-700"
          >
            Kode Gedung <span className="text-red-500">*</span>
          </label>
          <input
            id="code"
            name="code"
            type="text"
            required
            maxLength={30}
            placeholder="Contoh: GDG-A"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm uppercase text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <p className="text-xs text-gray-500">
            Kode gedung harus unik dan tidak boleh sama dengan gedung lain.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700"
          >
            Deskripsi
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            placeholder="Keterangan tambahan mengenai gedung (opsional)"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/dashboard/buildings"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Save size={17} />
            Simpan Gedung
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CreateBuildingPage(
  props: CreateBuildingPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-gray-500">
          Memuat formulir...
        </div>
      }
    >
      <CreateBuildingContent {...props} />
    </Suspense>
  );
}

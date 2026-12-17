import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { updateCategory } from "../../actions";

type EditCategoryPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

async function EditCategoryContent({
  params,
  searchParams,
}: EditCategoryPageProps) {
  await connection();

  const { id } = await params;
  const query = await searchParams;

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

  const category = await prisma.category.findUnique({
    where: { id },
  });

  if (!category) {
    notFound();
  }

  const errorMessages: Record<string, string> = {
    required: "Nama dan kode kategori wajib diisi.",
    length: "Nama maksimal 100 karakter dan kode maksimal 30 karakter.",
    duplicate: "Kode kategori sudah digunakan oleh kategori lain.",
  };

  const error = query.error;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard/categories"
          className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Kembali ke Kategori
        </Link>

        <h1 className="text-2xl font-bold text-gray-900">
          Edit Kategori Barang
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Perbarui informasi kategori barang.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6">
        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessages[error] ?? "Terjadi kesalahan."}
          </div>
        )}

        <form action={updateCategory} className="space-y-5">
          <input
            type="hidden"
            name="id"
            value={category.id}
          />

          <div>
            <label
              htmlFor="name"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Nama Kategori <span className="text-red-500">*</span>
            </label>

            <input
              id="name"
              name="name"
              type="text"
              maxLength={100}
              required
              defaultValue={category.name}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="code"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Kode Kategori <span className="text-red-500">*</span>
            </label>

            <input
              id="code"
              name="code"
              type="text"
              maxLength={30}
              required
              defaultValue={category.code}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm uppercase text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <p className="mt-1 text-xs text-gray-500">
              Kode kategori harus unik dan maksimal 30 karakter.
            </p>
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Deskripsi
            </label>

            <textarea
              id="description"
              name="description"
              rows={4}
              defaultValue={category.description ?? ""}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
            <Link
              href="/dashboard/categories"
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Batal
            </Link>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Save size={17} />
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditCategoryPage({
  params,
  searchParams,
}: EditCategoryPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat data kategori...
        </div>
      }
    >
      <EditCategoryContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

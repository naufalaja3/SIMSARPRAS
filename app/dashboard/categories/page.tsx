
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Pencil, Plus, Tags } from "lucide-react";
import { connection } from "next/server";
import DeleteCategoryButton from "./delete-category-button";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

async function CategoriesContent({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
}) {
  await connection();

  // kode berikutnya tetap seperti semula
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
    currentUser.role !== "ADMIN" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  const successMessages: Record<string, string> = {
    created: "Kategori berhasil ditambahkan.",
    updated: "Kategori berhasil diperbarui.",
    deleted: "Kategori berhasil dihapus.",
  };

  const errorMessages: Record<string, string> = {
    invalid: "Permintaan penghapusan kategori tidak valid.",
    notfound: "Kategori tidak ditemukan.",
    inuse:
      "Kategori tidak dapat dihapus karena masih digunakan oleh data inventaris atau pengadaan.",
  };

  const successMessage = params.success
    ? successMessages[params.success]
    : undefined;

  const errorMessage = params.error
    ? errorMessages[params.error]
    : undefined;

  const categories = await prisma.category.findMany({
    orderBy: {
      name: "asc",
    },
    include: {
      _count: {
        select: {
          assets: true,
          procurementItems: true,
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Kategori Barang
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Kelola kategori untuk mengelompokkan inventaris sekolah.
          </p>
        </div>

        <Link
          href="/dashboard/categories/create"
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Tambah Kategori
        </Link>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Tags size={24} />
          </div>

          <div>
            <p className="text-sm text-gray-500">
              Total Kategori
            </p>
            <p className="text-2xl font-bold text-gray-900">
              {categories.length}
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Daftar Kategori
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">No.</th>
                <th className="px-5 py-4">Kode</th>
                <th className="px-5 py-4">Nama Kategori</th>
                <th className="px-5 py-4">Deskripsi</th>
                <th className="px-5 py-4">Jumlah Aset</th>
                <th className="px-5 py-4">Item Pengadaan</th>
                <th className="px-5 py-4">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {categories.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-gray-500"
                  >
                    Belum ada kategori barang.
                  </td>
                </tr>
              ) : (
                categories.map((category, index) => (
                  <tr
                    key={category.id}
                    className="transition hover:bg-gray-50"
                  >
                    <td className="px-5 py-4 text-gray-500">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700">
                        {category.code}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {category.name}
                    </td>

                    <td className="max-w-xs px-5 py-4 text-gray-600">
                      {category.description || "-"}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {category._count.assets}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {category._count.procurementItems}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/categories/${category.id}/edit`}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                        >
                          <Pencil size={14} />
                          Edit
                        </Link>

                        <DeleteCategoryButton
                          categoryId={category.id}
                          categoryName={category.name}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat data kategori...
        </div>
      }
    >
      <CategoriesContent searchParams={searchParams} />
    </Suspense>
  );
}

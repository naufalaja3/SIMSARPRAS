
"use server";

import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

async function requireWakasekSarpras() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    user.role !== "WAKASEK_SARPRAS" ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  return user;
}

export async function createCategory(formData: FormData) {
  const user = await requireWakasekSarpras();

  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  const description = String(
    formData.get("description") ?? ""
  ).trim();

  if (!name || !code) {
    redirect("/dashboard/categories/create?error=required");
  }

  if (name.length > 100 || code.length > 30) {
    redirect("/dashboard/categories/create?error=length");
  }

  const existingCategory = await prisma.category.findUnique({
    where: { code },
    select: { id: true },
  });

  if (existingCategory) {
    redirect("/dashboard/categories/create?error=duplicate");
  }

  const category = await prisma.category.create({
    data: {
      name,
      code,
      description: description || null,
    },
  });

  await createAuditLog({
    userId: user.id,
    action: "CREATE",
    entityType: "CATEGORY",
    entityId: category.id,
    newValues: {
      name: category.name,
      code: category.code,
      description: category.description,
    },
  });

  redirect("/dashboard/categories?success=created");
}

export async function updateCategory(formData: FormData) {
  const user = await requireWakasekSarpras();

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  const description = String(
    formData.get("description") ?? ""
  ).trim();

  if (!id || !name || !code) {
    redirect(
      `/dashboard/categories/${id}/edit?error=required`
    );
  }

  if (name.length > 100 || code.length > 30) {
    redirect(
      `/dashboard/categories/${id}/edit?error=length`
    );
  }

  const existingCategory = await prisma.category.findUnique({
    where: { id },
  });

  if (!existingCategory) {
    redirect("/dashboard/categories?error=notfound");
  }

  const duplicateCode = await prisma.category.findFirst({
    where: {
      code,
      NOT: {
        id,
      },
    },
    select: {
      id: true,
    },
  });

  if (duplicateCode) {
    redirect(
      `/dashboard/categories/${id}/edit?error=duplicate`
    );
  }

  const updatedCategory = await prisma.category.update({
    where: { id },
    data: {
      name,
      code,
      description: description || null,
    },
  });

  await createAuditLog({
    userId: user.id,
    action: "UPDATE",
    entityType: "CATEGORY",
    entityId: updatedCategory.id,
    oldValues: {
      name: existingCategory.name,
      code: existingCategory.code,
      description: existingCategory.description,
    },
    newValues: {
      name: updatedCategory.name,
      code: updatedCategory.code,
      description: updatedCategory.description,
    },
  });

  redirect("/dashboard/categories?success=updated");
}

export async function deleteCategory(formData: FormData) {
  const user = await requireWakasekSarpras();

  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    redirect("/dashboard/categories?error=invalid");
  }

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          assets: true,
          procurementItems: true,
        },
      },
    },
  });

  if (!category) {
    redirect("/dashboard/categories?error=notfound");
  }

  // Cegah penghapusan jika kategori masih digunakan.
  if (
    category._count.assets > 0 ||
    category._count.procurementItems > 0
  ) {
    redirect("/dashboard/categories?error=inuse");
  }

  await prisma.category.delete({
    where: { id },
  });

  await createAuditLog({
    userId: user.id,
    action: "DELETE",
    entityType: "CATEGORY",
    entityId: category.id,
    oldValues: {
      name: category.name,
      code: category.code,
      description: category.description,
    },
  });

  redirect("/dashboard/categories?success=deleted");
}


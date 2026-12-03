
"use server";

import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

async function requireAssetAccess() {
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
    !["ADMIN", "SARPRAS"].includes(user.role) ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  return user;
}

export async function createAsset(formData: FormData) {
  const user = await requireAssetAccess();

  const assetCode = String(
    formData.get("assetCode") ?? ""
  ).trim().toUpperCase();

  const name = String(
    formData.get("name") ?? ""
  ).trim();

  const categoryId = String(
    formData.get("categoryId") ?? ""
  ).trim();

  const brand = String(
    formData.get("brand") ?? ""
  ).trim();

  const model = String(
    formData.get("model") ?? ""
  ).trim();

  const serialNumber = String(
    formData.get("serialNumber") ?? ""
  ).trim();

  const acquisitionDateValue = String(
    formData.get("acquisitionDate") ?? ""
  ).trim();

  const acquisitionSource = String(
    formData.get("acquisitionSource") ?? ""
  ).trim();

  const acquisitionCostValue = String(
    formData.get("acquisitionCost") ?? ""
  ).trim();

  const condition = String(
    formData.get("condition") ?? "GOOD"
  );

  const status = String(
    formData.get("status") ?? "AVAILABLE"
  );

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  // Validasi data wajib dan panjang karakter
  if (
    !assetCode ||
    !name ||
    !categoryId ||
    assetCode.length > 50 ||
    name.length > 150 ||
    brand.length > 100 ||
    model.length > 100 ||
    serialNumber.length > 100 ||
    acquisitionSource.length > 150
  ) {
    redirect("/dashboard/assets/create?error=invalid");
  }

  // Validasi kondisi barang
  const validConditions = [
    "GOOD",
    "MINOR_DAMAGE",
    "MAJOR_DAMAGE",
  ];

  // Validasi status barang
  const validStatuses = [
    "AVAILABLE",
    "MAINTENANCE",
  ];

  if (
    !validConditions.includes(condition) ||
    !validStatuses.includes(status)
  ) {
    redirect("/dashboard/assets/create?error=invalid");
  }

  // Periksa kode barang duplikat
  const existingAsset = await prisma.asset.findUnique({
    where: {
      assetCode,
    },
    select: {
      id: true,
    },
  });

  if (existingAsset) {
    redirect("/dashboard/assets/create?error=duplicate");
  }

  // Pastikan kategori tersedia
  const category = await prisma.category.findUnique({
    where: {
      id: categoryId,
    },
    select: {
      id: true,
    },
  });

  if (!category) {
    redirect("/dashboard/assets/create?error=category");
  }

  // Validasi tanggal perolehan
  let acquisitionDate: Date | undefined;

  if (acquisitionDateValue) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(acquisitionDateValue)) {
      redirect("/dashboard/assets/create?error=invalid");
    }

    const parsedDate = new Date(
      `${acquisitionDateValue}T00:00:00.000Z`
    );

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== acquisitionDateValue
    ) {
      redirect("/dashboard/assets/create?error=invalid");
    }

    acquisitionDate = parsedDate;
  }

  // Validasi harga perolehan
  let acquisitionCost: string | undefined;

  if (acquisitionCostValue) {
    const parsedCost = Number(acquisitionCostValue);

    if (
      !Number.isFinite(parsedCost) ||
      parsedCost < 0 ||
      parsedCost > 9999999999999.99
    ) {
      redirect("/dashboard/assets/create?error=invalid");
    }

    acquisitionCost = acquisitionCostValue;
  }

  // Simpan data inventaris
  const asset = await prisma.asset.create({
    data: {
      assetCode,
      name,
      categoryId,
      createdBy: user.id,
      brand: brand || null,
      model: model || null,
      serialNumber: serialNumber || null,
      acquisitionDate: acquisitionDate ?? null,
      acquisitionSource: acquisitionSource || null,
      acquisitionCost: acquisitionCost ?? null,

      condition: condition as
        | "GOOD"
        | "MINOR_DAMAGE"
        | "MAJOR_DAMAGE",

      status: status as
        | "AVAILABLE"
        | "MAINTENANCE",

      description: description || null,
    },
  });

  // Catat aktivitas ke Audit Log
  await createAuditLog({
    userId: user.id,
    action: "CREATE",
    entityType: "ASSET",
    entityId: asset.id,
    newValues: {
      assetCode: asset.assetCode,
      name: asset.name,
      categoryId: asset.categoryId,
      brand: asset.brand,
      model: asset.model,
      serialNumber: asset.serialNumber,
      acquisitionDate:
        asset.acquisitionDate?.toISOString() ?? null,
      acquisitionSource: asset.acquisitionSource,
      acquisitionCost:
        asset.acquisitionCost?.toString() ?? null,
      condition: asset.condition,
      status: asset.status,
      description: asset.description,
    },
  });

  redirect("/dashboard/assets?success=created");
}

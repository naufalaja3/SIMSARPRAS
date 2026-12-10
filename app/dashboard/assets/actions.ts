
"use server";

import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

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

  const assetCode = String(formData.get("assetCode") ?? "")
    .trim()
    .toUpperCase();

  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  const serialNumber = String(formData.get("serialNumber") ?? "").trim();

  const acquisitionDateValue = String(
    formData.get("acquisitionDate") ?? ""
  ).trim();

  const acquisitionSource = String(
    formData.get("acquisitionSource") ?? ""
  ).trim();

  const acquisitionCostValue = String(
    formData.get("acquisitionCost") ?? ""
  ).trim();

  const condition = String(formData.get("condition") ?? "GOOD");
  const status = String(formData.get("status") ?? "AVAILABLE");

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  // Data lokasi penyimpanan
  const buildingId = String(
    formData.get("buildingId") ?? ""
  ).trim();

  const roomId = String(
    formData.get("roomId") ?? ""
  ).trim();

  // Validasi informasi barang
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

  // Validasi kondisi dan status
  const validConditions = [
    "GOOD",
    "MINOR_DAMAGE",
    "MAJOR_DAMAGE",
  ];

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

  // Validasi kode barang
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

  // Validasi kategori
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

  // Validasi lokasi penyimpanan
  let selectedRoom: {
    id: string;
    name: string;
    code: string;
    buildingId: string;
    building: {
      name: string;
      code: string;
    };
  } | null = null;

  // Gedung dan ruangan harus dipilih bersama-sama
  if (Boolean(buildingId) !== Boolean(roomId)) {
    redirect("/dashboard/assets/create?error=location");
  }

  if (buildingId && roomId) {
    selectedRoom = await prisma.room.findFirst({
      where: {
        id: roomId,
        buildingId: buildingId,
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        code: true,
        buildingId: true,
        building: {
          select: {
            name: true,
            code: true,
          },
        },
      },
    });

    if (!selectedRoom) {
      redirect("/dashboard/assets/create?error=location");
    }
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

  // Validasi dan baca file foto
  const photo = formData.get("photo");

  let photoUrl: string | null = null;
  let photoPath: string | null = null;

  if (photo instanceof File && photo.size > 0) {
    const maxSize = 2 * 1024 * 1024;

    if (photo.size > maxSize) {
      redirect("/dashboard/assets/create?error=photo");
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(photo.type)) {
      redirect("/dashboard/assets/create?error=photo");
    }

    const buffer = Buffer.from(await photo.arrayBuffer());

    // Validasi signature file
    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    const isPng =
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([
          0x89,
          0x50,
          0x4e,
          0x47,
          0x0d,
          0x0a,
          0x1a,
          0x0a,
        ])
      );

    const isWebp =
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP";

    let extension: string;

    if (photo.type === "image/jpeg" && isJpeg) {
      extension = ".jpg";
    } else if (photo.type === "image/png" && isPng) {
      extension = ".png";
    } else if (photo.type === "image/webp" && isWebp) {
      extension = ".webp";
    } else {
      redirect("/dashboard/assets/create?error=photo");
    }

    const fileName = `${randomUUID()}${extension}`;

    const uploadDirectory = path.join(
      process.cwd(),
      "public",
      "uploads",
      "assets"
    );

    await mkdir(uploadDirectory, {
      recursive: true,
    });

    photoPath = path.join(uploadDirectory, fileName);
    photoUrl = `/uploads/assets/${fileName}`;

    await writeFile(photoPath, buffer, {
      flag: "wx",
    });
  }

  // Simpan aset dan penempatan dalam satu transaksi
  let asset;

  try {
    asset = await prisma.$transaction(async (tx) => {
      // Periksa kembali ruangan di dalam transaksi
      if (selectedRoom) {
        const validRoom = await tx.room.findFirst({
          where: {
            id: selectedRoom.id,
            buildingId: selectedRoom.buildingId,
            status: "ACTIVE",
          },
          select: {
            id: true,
          },
        });

        if (!validRoom) {
          throw new Error("INVALID_ASSET_LOCATION");
        }
      }

      // Buat data aset
      const createdAsset = await tx.asset.create({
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

          photoUrl,
          description: description || null,
        },
      });

      // Buat riwayat penempatan awal
      if (selectedRoom) {
        await tx.assetPlacement.create({
          data: {
            assetId: createdAsset.id,
            roomId: selectedRoom.id,
            assignedBy: user.id,
            startDate: new Date(),
            endDate: null,
            notes: "Penempatan awal saat penambahan aset.",
          },
        });
      }

      return createdAsset;
    });
  } catch (error) {
    // Hapus foto jika penyimpanan database gagal
    if (photoPath) {
      await unlink(photoPath).catch(() => {});
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_ASSET_LOCATION"
    ) {
      redirect("/dashboard/assets/create?error=location");
    }

    throw error;
  }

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
      photoUrl: asset.photoUrl,
      description: asset.description,

      // Informasi lokasi penyimpanan
      buildingId: selectedRoom?.buildingId ?? null,
      buildingName: selectedRoom?.building.name ?? null,
      roomId: selectedRoom?.id ?? null,
      roomName: selectedRoom?.name ?? null,
    },
  });

  redirect("/dashboard/assets?success=created");
}

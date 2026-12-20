
"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

import {
  requireAssetUser,
  requireAssetOwnership,
  getManagedUnit,
} from "@/src/lib/asset-access";

import {
  mkdir,
  writeFile,
  unlink,
} from "node:fs/promises";

import path from "node:path";
import { randomUUID } from "node:crypto";

function isValidImage(buffer: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimeType === "image/png") {
    return (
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
      )
    );
  }

  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

async function saveAssetPhoto(photo: File) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (
    !allowedTypes.includes(photo.type) ||
    photo.size > 2 * 1024 * 1024
  ) {
    return null;
  }

  const buffer = Buffer.from(await photo.arrayBuffer());

  if (!isValidImage(buffer, photo.type)) {
    return null;
  }

  const extensionMap: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
  };

  const fileName = randomUUID() + extensionMap[photo.type];

  const uploadDirectory = path.join(
    process.cwd(),
    "public",
    "uploads",
    "assets"
  );

  const photoPath = path.join(uploadDirectory, fileName);

  await mkdir(uploadDirectory, {
    recursive: true,
  });

  await writeFile(photoPath, buffer, {
    flag: "wx",
  });

  return {
    fileName,
    photoUrl: `/uploads/assets/${fileName}`,
    photoPath,
  };
}

async function deleteOldAssetPhoto(photoUrl: string | null) {
  if (!photoUrl) return;

  const prefix = "/uploads/assets/";

  if (!photoUrl.startsWith(prefix)) return;

  const fileName = path.basename(photoUrl);

  if (
    !fileName ||
    fileName !== photoUrl.slice(prefix.length)
  ) {
    return;
  }

  const photoPath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "assets",
    fileName
  );

  try {
    await unlink(photoPath);
  } catch (error) {
    console.error("Gagal menghapus foto lama:", error);
  }
}

function calculateQuantityAssetStatus(stock: {
  quantity: number;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
}) {
  if (
    stock.quantity > 0 &&
    stock.disposedQuantity >= stock.quantity
  ) {
    return "DISPOSED" as const;
  }

  if (stock.availableQuantity > 0) {
    return "AVAILABLE" as const;
  }

  if (stock.borrowedQuantity > 0) {
    return "BORROWED" as const;
  }

  if (
    stock.maintenanceQuantity > 0 ||
    stock.damagedQuantity > 0
  ) {
    return "MAINTENANCE" as const;
  }

  return "AVAILABLE" as const;
}

export async function updateAsset(formData: FormData) {
  // =====================================================
  // 1. AUTENTIKASI DAN OTORISASI
  // =====================================================

  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);
  const isUnitManager = managedUnit !== null;

  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    redirect("/dashboard/assets?error=invalid");
  }

  await requireAssetOwnership(id, user.role);

  const existingAsset = await prisma.asset.findUnique({
    where: { id },
  });

  if (!existingAsset) {
    redirect("/dashboard/assets?error=notfound");
  }

  // =====================================================
  // 2. AMBIL DATA FORM
  // =====================================================

  const assetCode = String(
    formData.get("assetCode") ?? ""
  ).trim();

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
    formData.get("condition") ?? ""
  );

  const status = String(
    formData.get("status") ?? ""
  );

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  const buildingId = String(
    formData.get("buildingId") ?? ""
  ).trim();

  const roomId = String(
    formData.get("roomId") ?? ""
  ).trim();

  const quantityValue = String(
    formData.get("quantity") ?? ""
  ).trim();

  const photo = formData.get("photo");

  // =====================================================
  // 3. VALIDASI DATA WAJIB
  // =====================================================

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
    redirect(`/dashboard/assets/${id}/edit?error=invalid`);
  }

  // =====================================================
  // 4. VALIDASI STOK QUANTITY
  // =====================================================

  let newQuantity: number | null = null;

  if (existingAsset.trackingType === "QUANTITY") {
    newQuantity = Number(quantityValue);

    if (
      !quantityValue ||
      !Number.isSafeInteger(newQuantity) ||
      newQuantity < 1 ||
      newQuantity > 100000
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=stock`);
    }
  }

  // =====================================================
  // 5. VALIDASI KONDISI
  // =====================================================

  const allowedConditions = [
    "GOOD",
    "MINOR_DAMAGE",
    "MAJOR_DAMAGE",
  ];

  if (!allowedConditions.includes(condition)) {
    redirect(`/dashboard/assets/${id}/edit?error=invalid`);
  }

  // =====================================================
  // 6. VALIDASI STATUS
  // =====================================================

  const allowedStatuses = [
    "AVAILABLE",
    "MAINTENANCE",
  ];

  if (
    existingAsset.status === "BORROWED" ||
    existingAsset.status === "DISPOSED"
  ) {
    if (status !== existingAsset.status) {
      redirect(`/dashboard/assets/${id}/edit?error=invalid`);
    }
  } else if (!allowedStatuses.includes(status)) {
    redirect(`/dashboard/assets/${id}/edit?error=invalid`);
  }

  // =====================================================
  // 7. VALIDASI KATEGORI
  // =====================================================

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });

  if (!category) {
    redirect(`/dashboard/assets/${id}/edit?error=category`);
  }

  // =====================================================
  // 8. VALIDASI KODE BARANG
  // =====================================================

  const duplicateAsset = await prisma.asset.findFirst({
    where: {
      assetCode,
      NOT: { id },
    },
    select: { id: true },
  });

  if (duplicateAsset) {
    redirect(`/dashboard/assets/${id}/edit?error=duplicate`);
  }

  // =====================================================
  // 9. VALIDASI TANGGAL PEROLEHAN
  // =====================================================

  let acquisitionDate: Date | null = null;

  if (acquisitionDateValue) {
    acquisitionDate = new Date(
      `${acquisitionDateValue}T00:00:00.000Z`
    );

    if (
      Number.isNaN(acquisitionDate.getTime()) ||
      acquisitionDate.toISOString().slice(0, 10) !==
        acquisitionDateValue
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=invalid`);
    }
  }

  // =====================================================
  // 10. VALIDASI HARGA PEROLEHAN
  // =====================================================

  let acquisitionCost: string | null = null;

  if (acquisitionCostValue) {
    const cost = Number(acquisitionCostValue);

    if (
      !Number.isFinite(cost) ||
      cost < 0 ||
      !/^\d+(\.\d{1,2})?$/.test(acquisitionCostValue)
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=invalid`);
    }

    acquisitionCost = acquisitionCostValue;
  }

  // =====================================================
  // 11. VALIDASI LOKASI
  // =====================================================

  if (Boolean(buildingId) !== Boolean(roomId)) {
    redirect(`/dashboard/assets/${id}/edit?error=location`);
  }

  if (isUnitManager && (!buildingId || !roomId)) {
    redirect(`/dashboard/assets/${id}/edit?error=location`);
  }

  if (buildingId && roomId) {
    const selectedRoom = await prisma.room.findFirst({
      where: {
        id: roomId,
        buildingId,
        status: "ACTIVE",
        ...(managedUnit
          ? { managementUnit: managedUnit }
          : {}),
      },
      select: { id: true },
    });

    if (!selectedRoom) {
      redirect(`/dashboard/assets/${id}/edit?error=location`);
    }
  }

  // =====================================================
  // 12. UPLOAD FOTO BARU
  // =====================================================

  let uploadedPhoto: Awaited<
    ReturnType<typeof saveAssetPhoto>
  > = null;

  if (photo instanceof File && photo.size > 0) {
    uploadedPhoto = await saveAssetPhoto(photo);

    if (!uploadedPhoto) {
      redirect(`/dashboard/assets/${id}/edit?error=photo`);
    }
  }

  // =====================================================
  // 13. AMBIL PENEMPATAN LAMA UNTUK AUDIT LOG
  // =====================================================

  const oldPlacement = await prisma.assetPlacement.findFirst({
    where: {
      assetId: id,
      endDate: null,
    },
    include: {
      room: {
        include: {
          building: {
            select: {
              name: true,
              code: true,
            },
          },
        },
      },
    },
    orderBy: {
      startDate: "desc",
    },
  });

  const oldValues = {
    assetCode: existingAsset.assetCode,
    name: existingAsset.name,
    categoryId: existingAsset.categoryId,
    trackingType: existingAsset.trackingType,
    quantity: existingAsset.quantity,
    availableQuantity: existingAsset.availableQuantity,
    borrowedQuantity: existingAsset.borrowedQuantity,
    damagedQuantity: existingAsset.damagedQuantity,
    maintenanceQuantity: existingAsset.maintenanceQuantity,
    disposedQuantity: existingAsset.disposedQuantity,
    brand: existingAsset.brand,
    model: existingAsset.model,
    serialNumber: existingAsset.serialNumber,
    acquisitionDate: existingAsset.acquisitionDate,
    acquisitionSource: existingAsset.acquisitionSource,
    acquisitionCost:
      existingAsset.acquisitionCost?.toString() ?? null,
    condition: existingAsset.condition,
    status: existingAsset.status,
    photoUrl: existingAsset.photoUrl,
    description: existingAsset.description,
    location: oldPlacement
      ? {
          buildingId: oldPlacement.room.buildingId,
          buildingName: oldPlacement.room.building.name,
          roomId: oldPlacement.roomId,
          roomName: oldPlacement.room.name,
          roomCode: oldPlacement.room.code,
          managementUnit: oldPlacement.room.managementUnit,
        }
      : null,
  };

  // =====================================================
  // 14. TRANSAKSI UPDATE DATABASE
  // =====================================================

  let result;

  try {
    result = await prisma.$transaction(async (tx) => {
      // Periksa kembali kepemilikan aset di dalam transaksi.
      const assetStillManaged = await tx.asset.findFirst({
        where: {
          id,
          ...(managedUnit
            ? {
                placements: {
                  some: {
                    endDate: null,
                    room: {
                      managementUnit: managedUnit,
                    },
                  },
                },
              }
            : {}),
        },
        select: { id: true },
      });

      if (!assetStillManaged) {
        throw new Error("ASSET_ACCESS_DENIED");
      }

      if (isUnitManager && (!buildingId || !roomId)) {
        throw new Error("INVALID_ASSET_LOCATION");
      }

      // Periksa kembali ruangan yang dipilih.
      if (buildingId && roomId) {
        const validRoom = await tx.room.findFirst({
          where: {
            id: roomId,
            buildingId,
            status: "ACTIVE",
            ...(managedUnit
              ? { managementUnit: managedUnit }
              : {}),
          },
          select: { id: true },
        });

        if (!validRoom) {
          throw new Error("INVALID_ASSET_LOCATION");
        }
      }

      // Ambil penempatan aktif sebelum perubahan.
      const currentPlacement = await tx.assetPlacement.findFirst({
        where: {
          assetId: id,
          endDate: null,
        },
        orderBy: {
          startDate: "desc",
        },
      });

      const newRoomId = roomId || null;
      const oldRoomId = currentPlacement?.roomId ?? null;

      // Ambil stok terbaru dari database.
      const currentAsset = await tx.asset.findUnique({
        where: { id },
      });

      if (!currentAsset) {
        throw new Error("ASSET_NOT_FOUND");
      }

      let stockUpdate: Record<string, number> = {};

      let finalStatus = status as
        | "AVAILABLE"
        | "BORROWED"
        | "MAINTENANCE"
        | "DISPOSED";

      // =====================================================
      // SINKRONISASI STOK ASET INDIVIDUAL
      // =====================================================

      if (currentAsset.trackingType === "INDIVIDUAL") {
        const currentTotal =
          currentAsset.availableQuantity +
          currentAsset.borrowedQuantity +
          currentAsset.damagedQuantity +
          currentAsset.maintenanceQuantity +
          currentAsset.disposedQuantity;

        if (
          currentAsset.quantity !== 1 ||
          currentTotal !== 1
        ) {
          throw new Error("INVALID_STOCK");
        }

        const targetCondition = condition as
          | "GOOD"
          | "MINOR_DAMAGE"
          | "MAJOR_DAMAGE";

        const isTargetGood = targetCondition === "GOOD";

        const needsStockMovement = isTargetGood
          ? currentAsset.damagedQuantity === 1
          : currentAsset.availableQuantity === 1;

        if (needsStockMovement) {
          const activeMaintenanceReport =
            await tx.maintenanceReport.findFirst({
              where: {
                assetId: id,
                status: {
                  in: ["REPORTED", "IN_PROGRESS"],
                },
              },
              select: { id: true },
            });

          if (activeMaintenanceReport) {
            throw new Error("INVALID_STOCK");
          }
        }

        let newAvailableQuantity =
          currentAsset.availableQuantity;

        let newDamagedQuantity =
          currentAsset.damagedQuantity;

        if (isTargetGood) {
          if (
            currentAsset.damagedQuantity === 1 &&
            currentAsset.availableQuantity === 0 &&
            currentAsset.borrowedQuantity === 0 &&
            currentAsset.maintenanceQuantity === 0 &&
            currentAsset.disposedQuantity === 0
          ) {
            newDamagedQuantity = 0;
            newAvailableQuantity = 1;
          } else if (
            currentAsset.availableQuantity !== 1 ||
            currentAsset.damagedQuantity !== 0
          ) {
            throw new Error("INVALID_STOCK");
          }

          finalStatus = "AVAILABLE";
        } else {
          if (
            currentAsset.availableQuantity === 1 &&
            currentAsset.damagedQuantity === 0 &&
            currentAsset.borrowedQuantity === 0 &&
            currentAsset.maintenanceQuantity === 0 &&
            currentAsset.disposedQuantity === 0
          ) {
            newAvailableQuantity = 0;
            newDamagedQuantity = 1;
          } else if (
            currentAsset.damagedQuantity !== 1 ||
            currentAsset.availableQuantity !== 0
          ) {
            throw new Error("INVALID_STOCK");
          }

          finalStatus = "MAINTENANCE";
        }

        const newStock = {
          quantity: currentAsset.quantity,
          availableQuantity: newAvailableQuantity,
          borrowedQuantity: currentAsset.borrowedQuantity,
          damagedQuantity: newDamagedQuantity,
          maintenanceQuantity:
            currentAsset.maintenanceQuantity,
          disposedQuantity: currentAsset.disposedQuantity,
        };

        const newStockTotal =
          newStock.availableQuantity +
          newStock.borrowedQuantity +
          newStock.damagedQuantity +
          newStock.maintenanceQuantity +
          newStock.disposedQuantity;

        if (newStockTotal !== newStock.quantity) {
          throw new Error("INVALID_STOCK");
        }

        // Stok individual tetap mengikuti mekanisme lama.
        // Perubahan stok individual melalui alur stok khusus.
        stockUpdate = {
          availableQuantity: newStock.availableQuantity,
          damagedQuantity: newStock.damagedQuantity,
        };
      }

      // =====================================================
      // PERHITUNGAN DAN SINKRONISASI STOK QUANTITY
      // =====================================================

      if (currentAsset.trackingType === "QUANTITY") {
        if (newQuantity === null) {
          throw new Error("INVALID_STOCK");
        }

        const currentStock = {
          availableQuantity: currentAsset.availableQuantity,
          borrowedQuantity: currentAsset.borrowedQuantity,
          damagedQuantity: currentAsset.damagedQuantity,
          maintenanceQuantity: currentAsset.maintenanceQuantity,
          disposedQuantity: currentAsset.disposedQuantity,
        };

        const currentTotal =
          currentStock.availableQuantity +
          currentStock.borrowedQuantity +
          currentStock.damagedQuantity +
          currentStock.maintenanceQuantity +
          currentStock.disposedQuantity;

        if (
          !Number.isSafeInteger(currentAsset.quantity) ||
          currentAsset.quantity < 1 ||
          currentTotal !== currentAsset.quantity ||
          Object.values(currentStock).some(
            (value) =>
              !Number.isSafeInteger(value) || value < 0
          )
        ) {
          throw new Error("INVALID_STOCK");
        }

        // Selisih perubahan total aset.
        const difference =
          newQuantity - currentAsset.quantity;

        const newAvailableQuantity =
          currentStock.availableQuantity + difference;

        // Pengurangan hanya boleh mengambil stok tersedia.
        if (
          newAvailableQuantity < 0 ||
          !Number.isSafeInteger(newAvailableQuantity)
        ) {
          throw new Error("INVALID_STOCK");
        }

        const newStock = {
          quantity: newQuantity,
          availableQuantity: newAvailableQuantity,
          borrowedQuantity: currentStock.borrowedQuantity,
          damagedQuantity: currentStock.damagedQuantity,
          maintenanceQuantity: currentStock.maintenanceQuantity,
          disposedQuantity: currentStock.disposedQuantity,
        };

        const newStockTotal =
          newStock.availableQuantity +
          newStock.borrowedQuantity +
          newStock.damagedQuantity +
          newStock.maintenanceQuantity +
          newStock.disposedQuantity;

        if (newStockTotal !== newStock.quantity) {
          throw new Error("INVALID_STOCK");
        }

        // =================================================
        // SINKRONISASI STOCK LOCATION
        // =================================================

        if (difference !== 0) {
          let locations =
            await tx.assetStockLocation.findMany({
              where: {
                assetId: id,
              },
              orderBy: {
                locationKey: "asc",
              },
              select: {
                id: true,
                assetId: true,
                roomId: true,
                locationKey: true,
                availableQuantity: true,
                borrowedQuantity: true,
                damagedQuantity: true,
                maintenanceQuantity: true,
                disposedQuantity: true,
              },
            });

          if (locations.length === 0) {
            throw new Error("INVALID_STOCK");
          }

          const locationTotals = {
            availableQuantity: 0,
            borrowedQuantity: 0,
            damagedQuantity: 0,
            maintenanceQuantity: 0,
            disposedQuantity: 0,
          };

          for (const location of locations) {
            for (const field of Object.keys(
              locationTotals
            ) as Array<keyof typeof locationTotals>) {
              const value = location[field];

              if (
                !Number.isSafeInteger(value) ||
                value < 0
              ) {
                throw new Error("INVALID_STOCK");
              }

              locationTotals[field] += value;
            }
          }

          // ===============================================
          // PERBAIKAN SELISIH STOK LAMA
          // ===============================================

          const nonAvailableFields = [
            "borrowedQuantity",
            "damagedQuantity",
            "maintenanceQuantity",
            "disposedQuantity",
          ] as const;

          // Bucket selain tersedia tidak boleh diperbaiki
          // otomatis karena dapat berkaitan dengan transaksi.
          for (const field of nonAvailableFields) {
            if (
              locationTotals[field] !== currentStock[field]
            ) {
              throw new Error("INVALID_STOCK");
            }
          }

          // Hitung selisih stok tersedia antara agregat
          // dan seluruh lokasi.
          const availableDifference =
            currentStock.availableQuantity -
            locationTotals.availableQuantity;

          if (
            !Number.isSafeInteger(availableDifference)
          ) {
            throw new Error("INVALID_STOCK");
          }

          if (availableDifference !== 0) {
            const repairRoomId = oldRoomId;
            const repairLocationKey =
              repairRoomId ?? "UNASSIGNED";

            let repairLocation =
              locations.find(
                (location) =>
                  location.locationKey ===
                  repairLocationKey
              );

            // Jika saldo agregat lebih besar daripada lokasi,
            // selisih ditambahkan ke lokasi penempatan lama.
            if (availableDifference > 0) {
              if (!repairLocation) {
                repairLocation =
                  await tx.assetStockLocation.create({
                    data: {
                      assetId: id,
                      roomId: repairRoomId,
                      locationKey: repairLocationKey,
                      availableQuantity: 0,
                      borrowedQuantity: 0,
                      damagedQuantity: 0,
                      maintenanceQuantity: 0,
                      disposedQuantity: 0,
                    },
                    select: {
                      id: true,
                      assetId: true,
                      roomId: true,
                      locationKey: true,
                      availableQuantity: true,
                      borrowedQuantity: true,
                      damagedQuantity: true,
                      maintenanceQuantity: true,
                      disposedQuantity: true,
                    },
                  });

                locations = [...locations, repairLocation];
              }

              if (
                repairLocation.roomId !== repairRoomId
              ) {
                throw new Error("INVALID_STOCK");
              }

              const repaired =
                await tx.assetStockLocation.updateMany({
                  where: {
                    id: repairLocation.id,
                    assetId: id,
                    roomId: repairRoomId,
                    locationKey: repairLocationKey,
                    availableQuantity:
                      repairLocation.availableQuantity,
                    borrowedQuantity:
                      repairLocation.borrowedQuantity,
                    damagedQuantity:
                      repairLocation.damagedQuantity,
                    maintenanceQuantity:
                      repairLocation.maintenanceQuantity,
                    disposedQuantity:
                      repairLocation.disposedQuantity,
                  },
                  data: {
                    availableQuantity: {
                      increment: availableDifference,
                    },
                  },
                });

              if (repaired.count !== 1) {
                throw new Error("INVALID_STOCK");
              }
            }

            // Jika saldo lokasi lebih besar daripada agregat,
            // kurangi selisih dari stok tersedia lokasi lama.
            if (availableDifference < 0) {
              const amountToRemove =
                Math.abs(availableDifference);

              if (
                !repairLocation ||
                repairLocation.roomId !== repairRoomId ||
                repairLocation.availableQuantity <
                  amountToRemove
              ) {
                throw new Error("INVALID_STOCK");
              }

              const repaired =
                await tx.assetStockLocation.updateMany({
                  where: {
                    id: repairLocation.id,
                    assetId: id,
                    roomId: repairRoomId,
                    locationKey: repairLocationKey,
                    availableQuantity:
                      repairLocation.availableQuantity,
                    borrowedQuantity:
                      repairLocation.borrowedQuantity,
                    damagedQuantity:
                      repairLocation.damagedQuantity,
                    maintenanceQuantity:
                      repairLocation.maintenanceQuantity,
                    disposedQuantity:
                      repairLocation.disposedQuantity,
                  },
                  data: {
                    availableQuantity: {
                      decrement: amountToRemove,
                    },
                  },
                });

              if (repaired.count !== 1) {
                throw new Error("INVALID_STOCK");
              }
            }

            // Ambil ulang seluruh lokasi setelah rekonsiliasi.
            locations =
              await tx.assetStockLocation.findMany({
                where: {
                  assetId: id,
                },
                orderBy: {
                  locationKey: "asc",
                },
                select: {
                  id: true,
                  assetId: true,
                  roomId: true,
                  locationKey: true,
                  availableQuantity: true,
                  borrowedQuantity: true,
                  damagedQuantity: true,
                  maintenanceQuantity: true,
                  disposedQuantity: true,
                },
              });
          }

          // ===============================================
          // VALIDASI ULANG SELURUH SALDO LOKASI
          // ===============================================

          const verifiedTotals = {
            availableQuantity: 0,
            borrowedQuantity: 0,
            damagedQuantity: 0,
            maintenanceQuantity: 0,
            disposedQuantity: 0,
          };

          for (const location of locations) {
            for (const field of Object.keys(
              verifiedTotals
            ) as Array<keyof typeof verifiedTotals>) {
              const value = location[field];

              if (
                !Number.isSafeInteger(value) ||
                value < 0
              ) {
                throw new Error("INVALID_STOCK");
              }

              verifiedTotals[field] += value;
            }
          }

          for (const field of Object.keys(
            currentStock
          ) as Array<keyof typeof currentStock>) {
            if (
              verifiedTotals[field] !== currentStock[field]
            ) {
              throw new Error("INVALID_STOCK");
            }
          }

          // ===============================================
          // PENAMBAHAN STOK
          // ===============================================

          if (difference > 0) {
            const targetRoomId = newRoomId;
            const targetLocationKey =
              targetRoomId ?? "UNASSIGNED";

            let targetLocation =
              locations.find(
                (location) =>
                  location.locationKey ===
                  targetLocationKey
              );

            if (!targetLocation) {
              await tx.assetStockLocation.create({
                data: {
                  assetId: id,
                  roomId: targetRoomId,
                  locationKey: targetLocationKey,
                  availableQuantity: difference,
                  borrowedQuantity: 0,
                  damagedQuantity: 0,
                  maintenanceQuantity: 0,
                  disposedQuantity: 0,
                },
              });
            } else {
              if (
                targetLocation.roomId !== targetRoomId
              ) {
                throw new Error("INVALID_STOCK");
              }

              const updatedLocation =
                await tx.assetStockLocation.updateMany({
                  where: {
                    id: targetLocation.id,
                    assetId: id,
                    roomId: targetRoomId,
                    locationKey: targetLocationKey,
                    availableQuantity:
                      targetLocation.availableQuantity,
                    borrowedQuantity:
                      targetLocation.borrowedQuantity,
                    damagedQuantity:
                      targetLocation.damagedQuantity,
                    maintenanceQuantity:
                      targetLocation.maintenanceQuantity,
                    disposedQuantity:
                      targetLocation.disposedQuantity,
                  },
                  data: {
                    availableQuantity: {
                      increment: difference,
                    },
                  },
                });

              if (updatedLocation.count !== 1) {
                throw new Error("INVALID_STOCK");
              }
            }
          }

          // ===============================================
          // PENGURANGAN STOK
          // ===============================================

          if (difference < 0) {
            let remaining = Math.abs(difference);

            const targetLocationKey =
              newRoomId ?? "UNASSIGNED";

            const orderedLocations = [
              ...locations.filter(
                (location) =>
                  location.locationKey ===
                  targetLocationKey
              ),
              ...locations.filter(
                (location) =>
                  location.locationKey !==
                  targetLocationKey
              ),
            ];

            for (const location of orderedLocations) {
              if (remaining <= 0) break;

              if (location.availableQuantity <= 0) {
                continue;
              }

              const allocated = Math.min(
                location.availableQuantity,
                remaining
              );

              const updatedLocation =
                await tx.assetStockLocation.updateMany({
                  where: {
                    id: location.id,
                    assetId: id,
                    roomId: location.roomId,
                    locationKey: location.locationKey,
                    availableQuantity:
                      location.availableQuantity,
                    borrowedQuantity:
                      location.borrowedQuantity,
                    damagedQuantity:
                      location.damagedQuantity,
                    maintenanceQuantity:
                      location.maintenanceQuantity,
                    disposedQuantity:
                      location.disposedQuantity,
                  },
                  data: {
                    availableQuantity: {
                      decrement: allocated,
                    },
                  },
                });

              if (updatedLocation.count !== 1) {
                throw new Error("INVALID_STOCK");
              }

              remaining -= allocated;
            }

            if (remaining !== 0) {
              throw new Error("INVALID_STOCK");
            }
          }
        }

        stockUpdate = newStock;
        finalStatus = calculateQuantityAssetStatus(newStock);
      }

      // =====================================================
      // PERUBAHAN RIWAYAT PENEMPATAN
      // =====================================================

      if (newRoomId !== oldRoomId) {
        if (currentPlacement) {
          await tx.assetPlacement.update({
            where: {
              id: currentPlacement.id,
            },
            data: {
              endDate: new Date(),
            },
          });
        }

        if (newRoomId) {
          await tx.assetPlacement.create({
            data: {
              assetId: id,
              roomId: newRoomId,
              assignedBy: user.id,
              startDate: new Date(),
              endDate: null,
              notes: "Perubahan lokasi melalui edit inventaris.",
            },
          });
        }
      }

      // =====================================================
      // PERBARUI INFORMASI ASET
      // =====================================================

      const updatedAsset = await tx.asset.update({
        where: { id },
        data: {
          assetCode,
          name,
          categoryId,
          brand: brand || null,
          model: model || null,
          serialNumber: serialNumber || null,
          acquisitionDate,
          acquisitionSource: acquisitionSource || null,
          acquisitionCost,

          ...(currentAsset.trackingType === "INDIVIDUAL"
            ? {
                condition: condition as
                  | "GOOD"
                  | "MINOR_DAMAGE"
                  | "MAJOR_DAMAGE",
              }
            : {}),

          status: finalStatus,
          description: description || null,
          ...stockUpdate,

          ...(uploadedPhoto
            ? { photoUrl: uploadedPhoto.photoUrl }
            : {}),
        },
      });

      // Ambil lokasi terbaru.
      const newPlacement = await tx.assetPlacement.findFirst({
        where: {
          assetId: id,
          endDate: null,
        },
        include: {
          room: {
            include: {
              building: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },
        },
        orderBy: {
          startDate: "desc",
        },
      });

      return {
        asset: updatedAsset,
        placement: newPlacement,
      };
    });
  } catch (error) {
    // Hapus foto baru jika proses database gagal.
    if (uploadedPhoto) {
      try {
        await unlink(uploadedPhoto.photoPath);
      } catch {
        // File mungkin sudah tidak tersedia.
      }
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_ASSET_LOCATION"
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=location`);
    }

    if (
      error instanceof Error &&
      error.message === "ASSET_ACCESS_DENIED"
    ) {
      redirect("/dashboard/assets?error=notfound");
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_STOCK"
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=stock`);
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      redirect(`/dashboard/assets/${id}/edit?error=duplicate`);
    }

    throw error;
  }

  // =====================================================
  // 15. AUDIT LOG
  // =====================================================

  const updatedAsset = result.asset;
  const newPlacement = result.placement;

  const newValues = {
    assetCode: updatedAsset.assetCode,
    name: updatedAsset.name,
    categoryId: updatedAsset.categoryId,
    trackingType: updatedAsset.trackingType,
    quantity: updatedAsset.quantity,
    availableQuantity: updatedAsset.availableQuantity,
    borrowedQuantity: updatedAsset.borrowedQuantity,
    damagedQuantity: updatedAsset.damagedQuantity,
    maintenanceQuantity: updatedAsset.maintenanceQuantity,
    disposedQuantity: updatedAsset.disposedQuantity,
    brand: updatedAsset.brand,
    model: updatedAsset.model,
    serialNumber: updatedAsset.serialNumber,
    acquisitionDate: updatedAsset.acquisitionDate,
    acquisitionSource: updatedAsset.acquisitionSource,
    acquisitionCost:
      updatedAsset.acquisitionCost?.toString() ?? null,
    condition: updatedAsset.condition,
    status: updatedAsset.status,
    photoUrl: updatedAsset.photoUrl,
    description: updatedAsset.description,
    location: newPlacement
      ? {
          buildingId: newPlacement.room.buildingId,
          buildingName: newPlacement.room.building.name,
          roomId: newPlacement.roomId,
          roomName: newPlacement.room.name,
          roomCode: newPlacement.room.code,
          managementUnit: newPlacement.room.managementUnit,
        }
      : null,
  };

  await createAuditLog({
    userId: user.id,
    action: "UPDATE",
    entityType: "ASSET",
    entityId: id,
    oldValues,
    newValues,
  });

  // =====================================================
  // 16. HAPUS FOTO LAMA
  // =====================================================

  if (
    uploadedPhoto &&
    existingAsset.photoUrl !== uploadedPhoto.photoUrl
  ) {
    await deleteOldAssetPhoto(existingAsset.photoUrl);
  }

  redirect(`/dashboard/assets/${id}?success=updated`);
}

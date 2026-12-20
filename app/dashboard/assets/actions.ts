
"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";

import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import {
  requireAssetUser,
  getManagedUnit,
  getAssetScopeWhere,
  requireAssetRoomAccess,
  requireAssetOwnership,
} from "@/src/lib/asset-access";

import { applyAssetStockChange } from "@/src/lib/asset-stock";

import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

type StockData = {
  quantity: number;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
};

type AssetStatus =
  | "AVAILABLE"
  | "BORROWED"
  | "MAINTENANCE"
  | "DISPOSED";

function validateStockBalance(stock: StockData) {
  const values = [
    stock.quantity,
    stock.availableQuantity,
    stock.borrowedQuantity,
    stock.damagedQuantity,
    stock.maintenanceQuantity,
    stock.disposedQuantity,
  ];

  if (
    values.some(
      (value) =>
        !Number.isSafeInteger(value) || value < 0
    )
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  const total =
    stock.availableQuantity +
    stock.borrowedQuantity +
    stock.damagedQuantity +
    stock.maintenanceQuantity +
    stock.disposedQuantity;

  if (total !== stock.quantity) {
    throw new Error("STOCK_BALANCE_INVALID");
  }
}

function calculateAssetStatus(stock: StockData): AssetStatus {
  if (
    stock.disposedQuantity >= stock.quantity &&
    stock.quantity > 0
  ) {
    return "DISPOSED";
  }

  if (stock.availableQuantity > 0) {
    return "AVAILABLE";
  }

  if (stock.borrowedQuantity > 0) {
    return "BORROWED";
  }

  if (
    stock.maintenanceQuantity > 0 ||
    stock.damagedQuantity > 0
  ) {
    return "MAINTENANCE";
  }

  return "AVAILABLE";
}

/**
 * MEMBUAT ASET BARU
 *
 * Setiap aset langsung mendapatkan satu AssetStockLocation.
 *
 * Jika ruangan dipilih:
 * - Stok masuk ke ruangan tersebut.
 *
 * Jika ruangan tidak dipilih:
 * - Stok masuk ke UNASSIGNED.
 */
export async function createAsset(formData: FormData) {
  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);

  const assetCode = String(formData.get("assetCode") ?? "")
    .trim()
    .toUpperCase();

  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  const serialNumber = String(formData.get("serialNumber") ?? "").trim();

  const trackingTypeValue = String(
    formData.get("trackingType") ?? "INDIVIDUAL"
  );

  const quantityValue = String(
    formData.get("quantity") ?? "1"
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

  const condition = String(formData.get("condition") ?? "GOOD");
  const status = String(formData.get("status") ?? "AVAILABLE");

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  const buildingId = String(
    formData.get("buildingId") ?? ""
  ).trim();

  const roomId = String(
    formData.get("roomId") ?? ""
  ).trim();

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

  if (
    trackingTypeValue !== "INDIVIDUAL" &&
    trackingTypeValue !== "QUANTITY"
  ) {
    redirect("/dashboard/assets/create?error=invalid");
  }

  const trackingType = trackingTypeValue as
    | "INDIVIDUAL"
    | "QUANTITY";

  let quantity = 1;

  if (trackingType === "QUANTITY") {
    const parsedQuantity = Number(quantityValue);

    if (
      !Number.isSafeInteger(parsedQuantity) ||
      parsedQuantity < 1 ||
      parsedQuantity > 100000
    ) {
      redirect("/dashboard/assets/create?error=invalid");
    }

    quantity = parsedQuantity;
  }
  console.log("[CREATE ASSET DEBUG]", {
  trackingTypeValue,
  quantityValue,
  quantity,
  });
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

  let selectedRoom: {
    id: string;
    name: string;
    code: string;
    buildingId: string;
    managementUnit: "UMUM" | "LABORATORIUM" | "TU";
    building: {
      name: string;
      code: string;
    };
  } | null = null;

  if (Boolean(buildingId) !== Boolean(roomId)) {
    redirect("/dashboard/assets/create?error=location");
  }

  if (managedUnit !== null && (!buildingId || !roomId)) {
    redirect("/dashboard/assets/create?error=location");
  }

  if (buildingId && roomId) {
    const accessibleRoom = await requireAssetRoomAccess(
      roomId,
      buildingId,
      user.role
    );

    if (!accessibleRoom) {
      redirect("/dashboard/assets/create?error=location");
    }

    selectedRoom = await prisma.room.findFirst({
      where: {
        id: accessibleRoom.id,
        buildingId,
        status: "ACTIVE",
        ...(managedUnit
          ? {
              managementUnit: managedUnit,
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        code: true,
        buildingId: true,
        managementUnit: true,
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

  const availableQuantity =
    status === "AVAILABLE" ? quantity : 0;

  const maintenanceQuantity =
    status === "MAINTENANCE" ? quantity : 0;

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

  let asset;

  try {
    asset = await prisma.$transaction(
      async (tx) => {
        if (selectedRoom) {
          const validRoom = await tx.room.findFirst({
            where: {
              id: selectedRoom.id,
              buildingId: selectedRoom.buildingId,
              status: "ACTIVE",
              ...(managedUnit
                ? {
                    managementUnit: managedUnit,
                  }
                : {}),
            },
            select: {
              id: true,
            },
          });

          if (!validRoom) {
            throw new Error("INVALID_ASSET_LOCATION");
          }
        }

        const createdAsset = await tx.asset.create({
          data: {
            assetCode,
            name,
            categoryId,
            createdBy: user.id,

            trackingType,
            quantity,
            availableQuantity,
            borrowedQuantity: 0,
            damagedQuantity: 0,
            maintenanceQuantity,
            disposedQuantity: 0,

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

        // Buat saldo awal lokasi stok.
        await tx.assetStockLocation.create({
          data: {
            assetId: createdAsset.id,
            roomId: selectedRoom?.id ?? null,
            locationKey: selectedRoom?.id ?? "UNASSIGNED",

            availableQuantity,
            borrowedQuantity: 0,
            damagedQuantity: 0,
            maintenanceQuantity,
            disposedQuantity: 0,
          },
        });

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
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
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

  await createAuditLog({
    userId: user.id,
    action: "CREATE",
    entityType: "ASSET",
    entityId: asset.id,
    newValues: {
      assetCode: asset.assetCode,
      name: asset.name,
      categoryId: asset.categoryId,

      trackingType: asset.trackingType,
      quantity: asset.quantity,
      availableQuantity: asset.availableQuantity,
      borrowedQuantity: asset.borrowedQuantity,
      damagedQuantity: asset.damagedQuantity,
      maintenanceQuantity: asset.maintenanceQuantity,
      disposedQuantity: asset.disposedQuantity,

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

      buildingId: selectedRoom?.buildingId ?? null,
      buildingName: selectedRoom?.building.name ?? null,
      roomId: selectedRoom?.id ?? null,
      roomName: selectedRoom?.name ?? null,
      managementUnit: selectedRoom?.managementUnit ?? null,
      locationKey: selectedRoom?.id ?? "UNASSIGNED",
    },
  });

  revalidatePath("/dashboard/assets");

  redirect("/dashboard/assets?success=created");
}

/**
 * MEMULIHKAN BARANG RUSAK MENJADI BAIK
 *
 * damagedQuantity -> availableQuantity
 *
 * Stok dipulihkan dari lokasi yang tercatat
 * pada MaintenanceReport.
 */
export async function restoreDamagedStock(formData: FormData) {
  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);

  const assetId = String(formData.get("assetId") ?? "").trim();

  const maintenanceReportId = String(
    formData.get("maintenanceReportId") ?? ""
  ).trim();

  const quantityValue = String(
    formData.get("quantity") ?? ""
  ).trim();

  const quantity = Number(quantityValue);

  if (
    !assetId ||
    !maintenanceReportId ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 100000
  ) {
    redirect(`/dashboard/assets/${assetId}?error=restore_invalid`);
  }

  await requireAssetOwnership(assetId, user.role);

  try {
    await prisma.$transaction(
      async (tx) => {
        const asset = await tx.asset.findFirst({
          where: {
            id: assetId,
            ...getAssetScopeWhere(user.role),
          },
          select: {
            id: true,
            trackingType: true,
            quantity: true,
            availableQuantity: true,
            borrowedQuantity: true,
            damagedQuantity: true,
            maintenanceQuantity: true,
            disposedQuantity: true,
            condition: true,
          },
        });

        if (!asset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        validateStockBalance(asset);

        if (
          asset.trackingType === "INDIVIDUAL" &&
          (asset.quantity !== 1 || quantity !== 1)
        ) {
          throw new Error("INDIVIDUAL_QUANTITY_INVALID");
        }

        const report = await tx.maintenanceReport.findFirst({
          where: {
            id: maintenanceReportId,
            assetId,
            status: "REPORTED",
            asset: {
              ...getAssetScopeWhere(user.role),
            },
          },
          select: {
            id: true,
            stockLocationId: true,
            quantity: true,
            restoredQuantity: true,
            severity: true,
            description: true,
          },
        });

        if (!report) {
          throw new Error("MAINTENANCE_REPORT_NOT_FOUND");
        }

        if (
          asset.trackingType === "INDIVIDUAL" &&
          report.quantity !== 1
        ) {
          throw new Error("INDIVIDUAL_QUANTITY_INVALID");
        }

        // Pastikan lokasi laporan benar-benar termasuk
        // unit yang boleh dikelola pengguna.
        const stockLocation =
          await tx.assetStockLocation.findFirst({
            where: {
              id: report.stockLocationId,
              assetId,
              ...(managedUnit
                ? {
                    room: {
                      is: {
                        managementUnit: managedUnit,
                      },
                    },
                  }
                : {}),
            },
            select: {
              id: true,
              roomId: true,
              locationKey: true,
              damagedQuantity: true,
            },
          });

        if (!stockLocation) {
          throw new Error("STOCK_LOCATION_NOT_FOUND");
        }

        const remainingQuantity =
          report.quantity - report.restoredQuantity;

        if (
          remainingQuantity <= 0 ||
          quantity > remainingQuantity ||
          quantity > stockLocation.damagedQuantity
        ) {
          throw new Error("DAMAGED_STOCK_INVALID");
        }

        const previousStock: StockData = {
          quantity: asset.quantity,
          availableQuantity: asset.availableQuantity,
          borrowedQuantity: asset.borrowedQuantity,
          damagedQuantity: asset.damagedQuantity,
          maintenanceQuantity: asset.maintenanceQuantity,
          disposedQuantity: asset.disposedQuantity,
        };

        const movement = await applyAssetStockChange(tx, {
          assetId,
          roomId: stockLocation.roomId,
          changes: {
            damagedQuantity: -quantity,
            availableQuantity: quantity,
          },
        });

        const nextStock: StockData = {
          quantity: asset.quantity,
          ...movement.nextAsset,
        };

        validateStockBalance(nextStock);

        const newRestoredQuantity =
          report.restoredQuantity + quantity;

        const isFullyRestored =
          newRestoredQuantity === report.quantity;

        const updatedReport =
          await tx.maintenanceReport.updateMany({
            where: {
              id: report.id,
              assetId,
              stockLocationId: stockLocation.id,
              status: "REPORTED",
              restoredQuantity: report.restoredQuantity,
            },
            data: {
              restoredQuantity: newRestoredQuantity,
              ...(isFullyRestored
                ? {
                    status: "COMPLETED",
                    completedAt: new Date(),
                  }
                : {}),
            },
          });

        if (updatedReport.count !== 1) {
          throw new Error("MAINTENANCE_REPORT_UPDATE_FAILED");
        }

        await tx.maintenanceHistory.create({
          data: {
            maintenanceReportId: report.id,
            performedBy: user.id,
            action:
              asset.trackingType === "INDIVIDUAL"
                ? "Pemulihan barang rusak menjadi baik"
                : `Pemulihan ${quantity} unit barang rusak menjadi baik`,
            performedAt: new Date(),
            notes: isFullyRestored
              ? "Seluruh unit dalam laporan berhasil dipulihkan."
              : `Pemulihan sebagian. Sisa unit yang belum dipulihkan: ${
                  report.quantity - newRestoredQuantity
                }.`,
          },
        });

        const activeReports =
          await tx.maintenanceReport.findMany({
            where: {
              assetId,
              status: {
                in: ["REPORTED", "IN_PROGRESS"],
              },
            },
            select: {
              severity: true,
            },
          });

        const nextCondition =
          activeReports.length === 0
            ? "GOOD"
            : activeReports.some(
                  (item) =>
                    item.severity === "HIGH" ||
                    item.severity === "CRITICAL"
                )
              ? "MAJOR_DAMAGE"
              : "MINOR_DAMAGE";

        await tx.asset.update({
          where: {
            id: assetId,
          },
          data: {
            condition: nextCondition,
          },
        });

        await createAuditLog(
          {
            userId: user.id,
            action: "RESTORE",
            entityType: "ASSET",
            entityId: assetId,
            oldValues: {
              ...previousStock,
              condition: asset.condition,
            },
            newValues: {
              ...nextStock,
              restoredQuantity: quantity,
              condition: nextCondition,
              stockMovement: "DAMAGED_TO_AVAILABLE",
              maintenanceReportId: report.id,
              stockLocationId: stockLocation.id,
              locationKey: stockLocation.locationKey,
              maintenanceReportStatus: isFullyRestored
                ? "COMPLETED"
                : "REPORTED",
              totalRestoredQuantity: newRestoredQuantity,
            },
          },
          tx
        );
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    console.error("RESTORE DAMAGED STOCK ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "ASSET_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      (
        error.message === "MAINTENANCE_REPORT_NOT_FOUND" ||
        error.message === "MAINTENANCE_REPORT_UPDATE_FAILED" ||
        error.message === "STOCK_LOCATION_NOT_FOUND"
      )
    ) {
      redirect(
        `/dashboard/assets/${assetId}?error=restore_report_invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "INDIVIDUAL_QUANTITY_INVALID"
    ) {
      redirect(
        `/dashboard/assets/${assetId}?error=restore_invalid`
      );
    }

    if (
      error instanceof Error &&
      (
        error.message === "STOCK_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "DAMAGED_STOCK_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
    ) {
      redirect(
        `/dashboard/assets/${assetId}?error=restore_stock_invalid`
      );
    }

    redirect(`/dashboard/assets/${assetId}?error=restore_failed`);
  }

  revalidatePath(`/dashboard/assets/${assetId}`);
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard/maintenance");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/borrowings");
  revalidatePath("/dashboard");

  redirect(`/dashboard/assets/${assetId}?success=restored`);
}

/**
 * PENGHAPUSAN ASET LANGSUNG
 *
 * Stok rusak diprioritaskan.
 * Jika stok rusak tidak mencukupi, gunakan stok tersedia.
 *
 * Stok dapat diambil dari beberapa lokasi.
 * quantity asli aset tidak berubah.
 */
export async function disposeAsset(formData: FormData) {
  const user = await requireAssetUser();
  const managedUnit = getManagedUnit(user.role);

  const assetId = String(
    formData.get("assetId") ?? ""
  ).trim();

  const quantityValue = String(
    formData.get("quantity") ?? ""
  ).trim();

  const reason = String(
    formData.get("reason") ?? ""
  ).trim();

  const conditionNotes = String(
    formData.get("conditionNotes") ?? ""
  ).trim();

  const quantity = Number(quantityValue);

  if (
    !assetId ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 100000 ||
    !reason ||
    reason.length > 5000 ||
    conditionNotes.length > 5000
  ) {
    redirect("/dashboard/assets?error=dispose_invalid");
  }

  await requireAssetOwnership(assetId, user.role);

  try {
    await prisma.$transaction(
      async (tx) => {
        const asset = await tx.asset.findFirst({
          where: {
            id: assetId,
            ...getAssetScopeWhere(user.role),
          },
          select: {
            id: true,
            assetCode: true,
            name: true,
            trackingType: true,
            quantity: true,
            availableQuantity: true,
            borrowedQuantity: true,
            damagedQuantity: true,
            maintenanceQuantity: true,
            disposedQuantity: true,
            status: true,
            condition: true,
          },
        });

        if (!asset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const previousStock: StockData = {
          quantity: asset.quantity,
          availableQuantity: asset.availableQuantity,
          borrowedQuantity: asset.borrowedQuantity,
          damagedQuantity: asset.damagedQuantity,
          maintenanceQuantity: asset.maintenanceQuantity,
          disposedQuantity: asset.disposedQuantity,
        };

        validateStockBalance(previousStock);

        if (
          asset.trackingType === "INDIVIDUAL" &&
          (asset.quantity !== 1 || quantity !== 1)
        ) {
          throw new Error("INDIVIDUAL_QUANTITY_INVALID");
        }

        // Ambil semua lokasi yang boleh dikelola pengguna.
        // KEPALA_LAB dan KEPALA_TU tidak boleh mengambil
        // stok dari unit lain atau lokasi UNASSIGNED.
        const stockLocations =
          await tx.assetStockLocation.findMany({
            where: {
              assetId,
              ...(managedUnit
                ? {
                    room: {
                      is: {
                        managementUnit: managedUnit,
                      },
                    },
                  }
                : {}),
            },
            orderBy: {
              locationKey: "asc",
            },
            select: {
              id: true,
              roomId: true,
              locationKey: true,
              availableQuantity: true,
              damagedQuantity: true,
            },
          });

        // Hitung stok yang boleh dihapus.
        const eligibleQuantity = stockLocations.reduce(
          (total, location) =>
            total +
            location.availableQuantity +
            location.damagedQuantity,
          0
        );

        if (
          eligibleQuantity < 1 ||
          quantity > eligibleQuantity
        ) {
          throw new Error("DISPOSAL_STOCK_INVALID");
        }

        /**
         * Alokasi penghapusan.
         *
         * Tahap pertama:
         * Ambil stok rusak dari semua lokasi.
         *
         * Tahap kedua:
         * Jika masih kurang, ambil stok tersedia.
         */
        type DisposalAllocation = {
          stockLocationId: string;
          roomId: string | null;
          locationKey: string;
          damagedQuantity: number;
          availableQuantity: number;
        };

        const allocationMap = new Map<
          string,
          DisposalAllocation
        >();

        let remainingDamaged = quantity;

        for (const location of stockLocations) {
          if (remainingDamaged <= 0) {
            break;
          }

          const allocated = Math.min(
            location.damagedQuantity,
            remainingDamaged
          );

          if (allocated <= 0) {
            continue;
          }

          allocationMap.set(location.id, {
            stockLocationId: location.id,
            roomId: location.roomId,
            locationKey: location.locationKey,
            damagedQuantity: allocated,
            availableQuantity: 0,
          });

          remainingDamaged -= allocated;
        }

        let remainingAvailable = remainingDamaged;

        for (const location of stockLocations) {
          if (remainingAvailable <= 0) {
            break;
          }

          const allocated = Math.min(
            location.availableQuantity,
            remainingAvailable
          );

          if (allocated <= 0) {
            continue;
          }

          const existing = allocationMap.get(location.id);

          if (existing) {
            existing.availableQuantity += allocated;
          } else {
            allocationMap.set(location.id, {
              stockLocationId: location.id,
              roomId: location.roomId,
              locationKey: location.locationKey,
              damagedQuantity: 0,
              availableQuantity: allocated,
            });
          }

          remainingAvailable -= allocated;
        }

        if (remainingAvailable !== 0) {
          throw new Error("DISPOSAL_STOCK_INVALID");
        }

        const allocations = Array.from(
          allocationMap.values()
        );

        const allocatedTotal = allocations.reduce(
          (total, allocation) =>
            total +
            allocation.damagedQuantity +
            allocation.availableQuantity,
          0
        );

        if (allocatedTotal !== quantity) {
          throw new Error("DISPOSAL_STOCK_INVALID");
        }

        // Perbarui setiap lokasi dan agregat aset
        // melalui helper stok yang sama.
        for (const allocation of allocations) {
          const locationQuantity =
            allocation.damagedQuantity +
            allocation.availableQuantity;

          await applyAssetStockChange(tx, {
            assetId,
            roomId: allocation.roomId,
            changes: {
              damagedQuantity:
                -allocation.damagedQuantity,

              availableQuantity:
                -allocation.availableQuantity,

              disposedQuantity: locationQuantity,
            },
          });
        }

        // Baca saldo agregat terakhir setelah seluruh alokasi.
        const updatedAsset = await tx.asset.findUnique({
          where: {
            id: assetId,
          },
          select: {
            quantity: true,
            availableQuantity: true,
            borrowedQuantity: true,
            damagedQuantity: true,
            maintenanceQuantity: true,
            disposedQuantity: true,
            status: true,
          },
        });

        if (!updatedAsset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const nextStock: StockData = {
          quantity: updatedAsset.quantity,
          availableQuantity: updatedAsset.availableQuantity,
          borrowedQuantity: updatedAsset.borrowedQuantity,
          damagedQuantity: updatedAsset.damagedQuantity,
          maintenanceQuantity: updatedAsset.maintenanceQuantity,
          disposedQuantity: updatedAsset.disposedQuantity,
        };

        validateStockBalance(nextStock);

        const now = new Date();

        const dateCode = now
          .toISOString()
          .slice(0, 10)
          .replace(/-/g, "");

        const disposalCode =
          `HPS-${dateCode}-${randomUUID()
            .replace(/-/g, "")
            .slice(0, 8)
            .toUpperCase()}`;

        const disposal = await tx.disposal.create({
          data: {
            disposalCode,
            requestedBy: user.id,
            approvedBy: null,
            requestDate: now,
            approvalDate: null,
            completedAt: now,
            status: "COMPLETED",
            reason,
            items: {
              create: allocations.map((allocation) => ({
                assetId: asset.id,
                stockLocationId: allocation.stockLocationId,
                quantity:
                  allocation.damagedQuantity +
                  allocation.availableQuantity,
                conditionNotes: conditionNotes || null,
              })),
            },
          },
          select: {
            id: true,
            disposalCode: true,
          },
        });

        const damagedDisposed = allocations.reduce(
          (total, allocation) =>
            total + allocation.damagedQuantity,
          0
        );

        const availableDisposed = allocations.reduce(
          (total, allocation) =>
            total + allocation.availableQuantity,
          0
        );

        await createAuditLog(
          {
            userId: user.id,
            action: "DISPOSE",
            entityType: "ASSET",
            entityId: asset.id,
            oldValues: {
              ...previousStock,
              status: asset.status,
            },
            newValues: {
              ...nextStock,
              status: updatedAsset.status,
              disposalId: disposal.id,
              disposalCode: disposal.disposalCode,
              disposalQuantity: quantity,
              damagedDisposed,
              availableDisposed,
              allocations: allocations.map((allocation) => ({
                stockLocationId: allocation.stockLocationId,
                roomId: allocation.roomId,
                locationKey: allocation.locationKey,
                damagedQuantity: allocation.damagedQuantity,
                availableQuantity: allocation.availableQuantity,
              })),
              reason,
              conditionNotes: conditionNotes || null,
            },
          },
          tx
        );
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    console.error("DISPOSE ASSET ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "ASSET_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      error.message === "INDIVIDUAL_QUANTITY_INVALID"
    ) {
      redirect("/dashboard/assets?error=dispose_invalid");
    }

    if (
      error instanceof Error &&
      (
        error.message === "DISPOSAL_STOCK_INVALID" ||
        error.message === "STOCK_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
    ) {
      redirect("/dashboard/assets?error=dispose_stock_invalid");
    }

    redirect("/dashboard/assets?error=dispose_failed");
  }

  revalidatePath("/dashboard/assets");
  revalidatePath(`/dashboard/assets/${assetId}`);
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/reports/disposals");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/audit-logs");

  redirect("/dashboard/assets?success=disposed");
}

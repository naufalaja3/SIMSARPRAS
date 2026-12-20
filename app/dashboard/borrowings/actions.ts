
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import {
  parseJakartaDate,
  getJakartaTodayString,
} from "@/src/lib/business-date";

import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";
import { applyAssetStockChange } from "@/src/lib/asset-stock";

type BorrowingCondition =
  | "GOOD"
  | "MINOR_DAMAGE"
  | "MAJOR_DAMAGE";

type StockData = {
  quantity: number;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
};

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isCondition(value: string): value is BorrowingCondition {
  return (
    value === "GOOD" ||
    value === "MINOR_DAMAGE" ||
    value === "MAJOR_DAMAGE"
  );
}

function generateBorrowingCode() {
  return `PJM-${Date.now()}-${randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase()}`;
}

function generateMaintenanceReportCode() {
  const date = new Date();

  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("");

  return `MNT-${datePart}-${randomUUID()
    .slice(0, 8)
    .toUpperCase()}`;
}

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
      (value) => !Number.isSafeInteger(value) || value < 0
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

function getStockData(stock: {
  quantity: number;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
}): StockData {
  return {
    quantity: stock.quantity,
    availableQuantity: stock.availableQuantity,
    borrowedQuantity: stock.borrowedQuantity,
    damagedQuantity: stock.damagedQuantity,
    maintenanceQuantity: stock.maintenanceQuantity,
    disposedQuantity: stock.disposedQuantity,
  };
}

function getBorrowingAssetScope(role: string) {
  return getAssetScopeWhere(
    role as "WAKASEK_SARPRAS" | "KEPALA_LAB" | "KEPALA_TU"
  );
}

function canAccessLocation(
  location: {
    roomId: string | null;
    room: {
      managementUnit: string;
    } | null;
  },
  role: string
) {
  if (role === "WAKASEK_SARPRAS") {
    return true;
  }

  if (role === "KEPALA_LAB") {
    return location.room?.managementUnit === "LABORATORIUM";
  }

  if (role === "KEPALA_TU") {
    return location.room?.managementUnit === "TU";
  }

  return false;
}

function refreshBorrowingPages() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/borrowings");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard/reports");
}

/**
 * MEMBUAT PEMINJAMAN BARU
 *
 * Stok otomatis dialokasikan dari beberapa ruangan
 * jika stok satu aset tersebar di beberapa lokasi.
 *
 * Setiap lokasi menghasilkan satu BorrowingItem.
 */
export async function createBorrowing(formData: FormData) {
  const user = await requireAssetUser();

  const borrowerName = getString(formData, "borrowerName");
  const borrowerInstitution = getString(
    formData,
    "borrowerInstitution"
  );
  const borrowerDetails = getString(
    formData,
    "borrowerDetails"
  );
  const purpose = getString(formData, "purpose");
  const borrowDateValue = getString(formData, "borrowDate");
  const expectedReturnDateValue = getString(
    formData,
    "expectedReturnDate"
  );
  const notes = getString(formData, "notes");

  const borrowDate = parseJakartaDate(borrowDateValue);
  const expectedReturnDate = parseJakartaDate(
    expectedReturnDateValue
  );

  if (
    borrowerName.length < 2 ||
    borrowerName.length > 150 ||
    purpose.length < 3 ||
    purpose.length > 2000 ||
    !borrowDate ||
    !expectedReturnDate
  ) {
    redirect("/dashboard/borrowings/create?error=invalid");
  }

  if (borrowDateValue < getJakartaTodayString()) {
    redirect(
      "/dashboard/borrowings/create?error=past_borrow_date"
    );
  }

  if (expectedReturnDate.getTime() < borrowDate.getTime()) {
    redirect("/dashboard/borrowings/create?error=invalid_date");
  }

  if (
    borrowerInstitution.length > 150 ||
    borrowerDetails.length > 2000 ||
    notes.length > 2000
  ) {
    redirect("/dashboard/borrowings/create?error=invalid");
  }

  const assetIds = [
    ...new Set(
      formData
        .getAll("assetIds")
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0
        )
        .map((value) => value.trim())
    ),
  ];

  if (assetIds.length === 0 || assetIds.length > 100) {
    redirect("/dashboard/borrowings/create?error=no_assets");
  }

  const assetScope = getBorrowingAssetScope(user.role);

  const requestedAssets: Array<{
    assetId: string;
    quantity: number;
  }> = [];

  for (const assetId of assetIds) {
    const asset = await prisma.asset.findFirst({
      where: {
        id: assetId,
        ...assetScope,
      },
      select: {
        id: true,
        trackingType: true,
        condition: true,
        quantity: true,
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    });

    if (!asset) {
      redirect(
        "/dashboard/borrowings/create?error=asset_unavailable"
      );
    }

    const requestedQuantity =
      asset.trackingType === "INDIVIDUAL"
        ? 1
        : Number(getString(formData, `quantity_${asset.id}`));

    if (
      !Number.isSafeInteger(requestedQuantity) ||
      requestedQuantity < 1 ||
      requestedQuantity > asset.availableQuantity
    ) {
      redirect(
        "/dashboard/borrowings/create?error=invalid_quantity"
      );
    }

    if (
      asset.trackingType === "INDIVIDUAL" &&
      (asset.quantity !== 1 || asset.condition !== "GOOD")
    ) {
      redirect(
        "/dashboard/borrowings/create?error=asset_unavailable"
      );
    }

    requestedAssets.push({
      assetId: asset.id,
      quantity: requestedQuantity,
    });
  }

  const borrowingCode = generateBorrowingCode();
  let borrowingId = "";

  try {
    const borrowing = await prisma.$transaction(
      async (tx) => {
        const transactionItems: Array<{
          assetId: string;
          stockLocationId: string;
          quantity: number;
          conditionBefore: BorrowingCondition;
        }> = [];

        const auditChanges: Array<{
          assetId: string;
          assetCode: string;
          assetName: string;
          stockLocationId: string;
          roomId: string | null;
          quantity: number;
          before: StockData;
          after: StockData;
        }> = [];

        for (const requested of requestedAssets) {
          const asset = await tx.asset.findFirst({
            where: {
              id: requested.assetId,
              ...assetScope,
            },
            select: {
              id: true,
              assetCode: true,
              name: true,
              trackingType: true,
              condition: true,
              quantity: true,
              availableQuantity: true,
              borrowedQuantity: true,
              damagedQuantity: true,
              maintenanceQuantity: true,
              disposedQuantity: true,
            },
          });

          if (!asset) {
            throw new Error("ASSET_UNAVAILABLE");
          }

          const assetStock = getStockData(asset);
          validateStockBalance(assetStock);

          if (
            asset.trackingType === "INDIVIDUAL" &&
            (
              asset.quantity !== 1 ||
              requested.quantity !== 1 ||
              asset.condition !== "GOOD"
            )
          ) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          const locations = await tx.assetStockLocation.findMany({
            where: {
              assetId: asset.id,
              availableQuantity: {
                gt: 0,
              },
              ...(user.role === "KEPALA_LAB"
                ? {
                    room: {
                      managementUnit: "LABORATORIUM",
                    },
                  }
                : user.role === "KEPALA_TU"
                  ? {
                      room: {
                        managementUnit: "TU",
                      },
                    }
                  : {}),
            },
            orderBy: [
              {
                roomId: "asc",
              },
              {
                id: "asc",
              },
            ],
            include: {
              room: {
                select: {
                  id: true,
                  managementUnit: true,
                },
              },
            },
          });

          const availableInLocations = locations.reduce(
          (sum, location) =>
          sum + location.availableQuantity,
            0
          );

          if (availableInLocations < requested.quantity) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          let remaining = requested.quantity;

          for (const location of locations) {
            if (remaining <= 0) break;

            const allocated = Math.min(
              remaining,
              location.availableQuantity
            );

            if (allocated <= 0) continue;

            const before = assetStock;

            const result = await applyAssetStockChange(tx, {
              assetId: asset.id,
              roomId: location.roomId,
              changes: {
                availableQuantity: -allocated,
                borrowedQuantity: allocated,
              },
            });

            transactionItems.push({
              assetId: asset.id,
              stockLocationId: location.id,
              quantity: allocated,
              conditionBefore:
                asset.trackingType === "QUANTITY"
                  ? "GOOD"
                  : asset.condition,
            });

            auditChanges.push({
              assetId: asset.id,
              assetCode: asset.assetCode,
              assetName: asset.name,
              stockLocationId: location.id,
              roomId: location.roomId,
              quantity: allocated,
              before: {
                quantity: before.quantity,
                availableQuantity:
                  result.previousAsset.availableQuantity,
                borrowedQuantity:
                  result.previousAsset.borrowedQuantity,
                damagedQuantity:
                  result.previousAsset.damagedQuantity,
                maintenanceQuantity:
                  result.previousAsset.maintenanceQuantity,
                disposedQuantity:
                  result.previousAsset.disposedQuantity,
              },
              after: {
                quantity: before.quantity,
                availableQuantity:
                  result.nextAsset.availableQuantity,
                borrowedQuantity:
                  result.nextAsset.borrowedQuantity,
                damagedQuantity:
                  result.nextAsset.damagedQuantity,
                maintenanceQuantity:
                  result.nextAsset.maintenanceQuantity,
                disposedQuantity:
                  result.nextAsset.disposedQuantity,
              },
            });

            remaining -= allocated;
          }

          if (remaining !== 0) {
            throw new Error("STOCK_UNAVAILABLE");
          }
        }

        const created = await tx.borrowing.create({
          data: {
            borrowingCode,
            borrowerId: null,
            borrowerName,
            borrowerInstitution: borrowerInstitution || null,
            borrowerDetails: borrowerDetails || null,
            recordedBy: user.id,
            purpose,
            borrowDate,
            expectedReturnDate,
            notes: notes || null,
            status: "BORROWED",
            items: {
              create: transactionItems,
            },
          },
        });

        await createAuditLog(
          {
            userId: user.id,
            action: "CREATE",
            entityType: "BORROWING",
            entityId: created.id,
            newValues: {
              borrowingCode,
              borrowerName,
              borrowerInstitution: borrowerInstitution || null,
              borrowerDetails: borrowerDetails || null,
              purpose,
              borrowDate,
              expectedReturnDate,
              status: "BORROWED",
              recordedBy: user.id,
              items: transactionItems,
              stockChanges: auditChanges,
            },
          },
          tx
        );

        return created;
      },
      {
        isolationLevel: "Serializable",
      }
    );

    borrowingId = borrowing.id;
  } catch (error) {
    console.error("CREATE BORROWING ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "STOCK_BALANCE_INVALID"
    ) {
      redirect("/dashboard/borrowings/create?error=stock_invalid");
    }

    if (
      error instanceof Error &&
      error.message === "STOCK_LOCATION_BALANCE_INVALID"
    ) {
      redirect("/dashboard/borrowings/create?error=stock_invalid");
    }

    if (
      error instanceof Error &&
      (
        error.message === "STOCK_UNAVAILABLE" ||
        error.message === "ASSET_UNAVAILABLE"
      )
    ) {
      redirect(
        "/dashboard/borrowings/create?error=asset_unavailable"
      );
    }

    redirect("/dashboard/borrowings/create?error=failed");
  }

  refreshBorrowingPages();

  redirect(
    `/dashboard/borrowings/${borrowingId}?success=created`
  );
}

/**
 * MENCATAT PENGEMBALIAN BARANG
 *
 * Barang dikembalikan ke lokasi asal peminjaman.
 * Pengembalian sebagian tetap didukung.
 */
export async function returnBorrowingItem(formData: FormData) {
  const user = await requireAssetUser();

  const borrowingId = getString(formData, "borrowingId");
  const itemId = getString(formData, "itemId");
  const conditionValue = getString(formData, "conditionAfter");
  const notes = getString(formData, "notes");
  const returnQuantityValue = getString(
    formData,
    "returnQuantity"
  );

  if (
    !borrowingId ||
    !itemId ||
    !isCondition(conditionValue) ||
    notes.length > 2000
  ) {
    redirect("/dashboard/borrowings?error=invalid");
  }

  const assetScope = getBorrowingAssetScope(user.role);

  const item = await prisma.borrowingItem.findFirst({
    where: {
      id: itemId,
      borrowingId,
      borrowing: {
        status: "BORROWED",
      },
      asset: assetScope,
    },
    include: {
      borrowing: {
        select: {
          id: true,
          borrowingCode: true,
          status: true,
          borrowerName: true,
        },
      },
      asset: {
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
          condition: true,
          status: true,
        },
      },
      stockLocation: {
        include: {
          room: {
            select: {
              id: true,
              managementUnit: true,
            },
          },
        },
      },
    },
  });

  if (!item || !canAccessLocation(item.stockLocation, user.role)) {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=item_not_found`
    );
  }

  const outstandingQuantity =
    item.quantity - item.returnedQuantity;

  const returnQuantity = Number(returnQuantityValue);

  if (
    returnQuantityValue === "" ||
    !Number.isSafeInteger(returnQuantity) ||
    returnQuantity < 1 ||
    returnQuantity > outstandingQuantity
  ) {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=invalid_quantity`
    );
  }

  if (
    item.asset.trackingType === "INDIVIDUAL" &&
    (item.quantity !== 1 || returnQuantity !== 1)
  ) {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=invalid_quantity`
    );
  }

  const conditionAfter = conditionValue;
  const isGood = conditionAfter === "GOOD";
  const maintenanceReportCode = isGood
    ? null
    : generateMaintenanceReportCode();

  try {
    await prisma.$transaction(
      async (tx) => {
        const currentItem = await tx.borrowingItem.findFirst({
          where: {
            id: itemId,
            borrowingId,
            borrowing: {
              status: "BORROWED",
            },
            asset: assetScope,
          },
          include: {
            borrowing: {
              select: {
                id: true,
                borrowingCode: true,
                status: true,
                borrowerName: true,
              },
            },
            asset: {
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
                condition: true,
              },
            },
            stockLocation: {
              include: {
                room: {
                  select: {
                    id: true,
                    managementUnit: true,
                  },
                },
              },
            },
          },
        });

        if (
          !currentItem ||
          !canAccessLocation(currentItem.stockLocation, user.role)
        ) {
          throw new Error("ITEM_NOT_FOUND");
        }

        const currentOutstanding =
          currentItem.quantity - currentItem.returnedQuantity;

        if (
          currentOutstanding <= 0 ||
          returnQuantity > currentOutstanding
        ) {
          throw new Error("RETURN_ALREADY_PROCESSED");
        }

        const stockBefore = getStockData(currentItem.asset);
        validateStockBalance(stockBefore);

        const location = currentItem.stockLocation;

        const locationBucket =
          isGood ? "availableQuantity" : "damagedQuantity";

        const stockResult = await applyAssetStockChange(tx, {
          assetId: currentItem.asset.id,
          roomId: location.roomId,
          changes: {
            borrowedQuantity: -returnQuantity,
            [locationBucket]: returnQuantity,
          },
        });

        const updatedItem = await tx.borrowingItem.updateMany({
          where: {
            id: currentItem.id,
            returnedQuantity: currentItem.returnedQuantity,
          },
          data: {
            returnedQuantity: {
              increment: returnQuantity,
            },
            ...(!isGood
              ? {
                  returnedDamagedQuantity: {
                    increment: returnQuantity,
                  },
                }
              : {}),
            conditionAfter,
            notes: notes || currentItem.notes,
            returnedAt:
              returnQuantity === currentOutstanding
                ? new Date()
                : currentItem.returnedAt,
          },
        });

        if (updatedItem.count !== 1) {
          throw new Error("RETURN_ALREADY_PROCESSED");
        }

        let maintenanceReportId: string | null = null;

        if (!isGood && maintenanceReportCode) {
          const severity =
            conditionAfter === "MAJOR_DAMAGE"
              ? "HIGH"
              : "MEDIUM";

          const description =
            `Kerusakan ditemukan saat pengembalian barang ` +
            `pada peminjaman ${currentItem.borrowing.borrowingCode}. ` +
            `Peminjam: ${currentItem.borrowing.borrowerName}. ` +
            `Kondisi barang: ${conditionAfter}. ` +
            `Jumlah unit rusak: ${returnQuantity}.` +
            (notes ? ` Catatan pengembalian: ${notes}` : "");

          const report = await tx.maintenanceReport.create({
            data: {
              assetId: currentItem.asset.id,
              stockLocationId: location.id,
              reporterId: user.id,
              reportCode: maintenanceReportCode,
              description,
              severity,
              quantity: returnQuantity,
              restoredQuantity: 0,
              status: "REPORTED",
            },
          });

          maintenanceReportId = report.id;

          await createAuditLog(
            {
              userId: user.id,
              action: "CREATE",
              entityType: "MAINTENANCE_REPORT",
              entityId: report.id,
              newValues: {
                reportCode: report.reportCode,
                assetId: currentItem.asset.id,
                stockLocationId: location.id,
                assetCode: currentItem.asset.assetCode,
                assetName: currentItem.asset.name,
                borrowingId,
                borrowingCode:
                  currentItem.borrowing.borrowingCode,
                borrowingItemId: currentItem.id,
                quantity: returnQuantity,
                restoredQuantity: 0,
                description,
                severity,
                status: "REPORTED",
                source: "BORROWING_RETURN",
              },
            },
            tx
          );
        }

        let finalCondition = conditionAfter;

        if (currentItem.asset.trackingType === "QUANTITY") {
          const activeReports =
            await tx.maintenanceReport.findMany({
              where: {
                assetId: currentItem.asset.id,
                status: {
                  in: ["REPORTED", "IN_PROGRESS"],
                },
              },
              select: {
                severity: true,
              },
            });

          const hasMajorDamage = activeReports.some(
            (report) =>
              report.severity === "HIGH" ||
              report.severity === "CRITICAL"
          );

          finalCondition =
            activeReports.length === 0
              ? "GOOD"
              : hasMajorDamage
                ? "MAJOR_DAMAGE"
                : "MINOR_DAMAGE";

          await tx.asset.update({
            where: {
              id: currentItem.asset.id,
            },
            data: {
              condition: finalCondition,
            },
          });
        }

        const remainingItems =
          await tx.borrowingItem.findMany({
            where: {
              borrowingId,
            },
            select: {
              quantity: true,
              returnedQuantity: true,
            },
          });

        const allItemsReturned = remainingItems.every(
          (remainingItem) =>
            remainingItem.returnedQuantity >= remainingItem.quantity
        );

        if (allItemsReturned) {
          await tx.borrowing.update({
            where: {
              id: borrowingId,
            },
            data: {
              status: "RETURNED",
            },
          });
        }

        await createAuditLog(
          {
            userId: user.id,
            action: "RETURN",
            entityType: "BORROWING_ITEM",
            entityId: currentItem.id,
            oldValues: {
              returnedQuantity: currentItem.returnedQuantity,
              outstandingQuantity: currentOutstanding,
              stock: stockBefore,
              assetCondition: currentItem.asset.condition,
            },
            newValues: {
              borrowingId,
              borrowingCode:
                currentItem.borrowing.borrowingCode,
              assetId: currentItem.asset.id,
              assetCode: currentItem.asset.assetCode,
              assetName: currentItem.asset.name,
              stockLocationId: location.id,
              returnQuantity,
              returnedQuantity:
                currentItem.returnedQuantity + returnQuantity,
              outstandingQuantity:
                currentOutstanding - returnQuantity,
              conditionAfter,
              stockDestination: isGood ? "AVAILABLE" : "DAMAGED",
              stock: stockResult.nextAsset,
              assetCondition: finalCondition,
              maintenanceReportId,
              maintenanceReportCode,
              borrowingStatus: allItemsReturned
                ? "RETURNED"
                : currentItem.borrowing.status,
              notes: notes || currentItem.notes || null,
            },
          },
          tx
        );

        if (
          currentItem.asset.trackingType === "QUANTITY" &&
          currentItem.asset.condition !== finalCondition
        ) {
          await createAuditLog(
            {
              userId: user.id,
              action: "UPDATE",
              entityType: "ASSET",
              entityId: currentItem.asset.id,
              oldValues: {
                condition: currentItem.asset.condition,
              },
              newValues: {
                condition: finalCondition,
                source: "BORROWING_RETURN",
              },
            },
            tx
          );
        }
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    console.error("RETURN BORROWING ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "ITEM_NOT_FOUND"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=item_not_found`
      );
    }

    if (
      error instanceof Error &&
      error.message === "RETURN_ALREADY_PROCESSED"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=already_returned`
      );
    }

    if (
      error instanceof Error &&
      error.message === "STOCK_BALANCE_INVALID"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=stock_invalid`
      );
    }

    if (
      error instanceof Error &&
      (
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=stock_invalid`
      );
    }

    redirect(
      `/dashboard/borrowings/${borrowingId}?error=return_failed`
    );
  }

  refreshBorrowingPages();
  revalidatePath("/dashboard/maintenance");
  revalidatePath("/dashboard/reports/maintenance");

  redirect(
    `/dashboard/borrowings/${borrowingId}?success=returned`
  );
}

/**
 * MEMBATALKAN PEMINJAMAN
 *
 * Hanya bisa dilakukan jika belum ada pengembalian.
 * Stok dikembalikan ke lokasi asal masing-masing item.
 */
export async function cancelBorrowing(formData: FormData) {
  const user = await requireAssetUser();

  const borrowingId = getString(formData, "borrowingId");

  if (!borrowingId) {
    redirect("/dashboard/borrowings?error=invalid");
  }

  const assetScope = getBorrowingAssetScope(user.role);

  try {
    await prisma.$transaction(
      async (tx) => {
        const borrowing = await tx.borrowing.findFirst({
          where: {
            id: borrowingId,
            status: "BORROWED",
          },
          include: {
            items: {
              include: {
                asset: {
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
                  },
                },
                stockLocation: {
                  include: {
                    room: {
                      select: {
                        id: true,
                        managementUnit: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!borrowing) {
          throw new Error("BORROWING_NOT_FOUND");
        }

        if (borrowing.items.length === 0) {
          throw new Error("BORROWING_ITEMS_EMPTY");
        }

        if (
          borrowing.items.some(
            (item) => item.returnedQuantity > 0
          )
        ) {
          throw new Error("BORROWING_ALREADY_RETURNED");
        }

        const stockChanges: Array<{
          assetId: string;
          assetCode: string;
          assetName: string;
          stockLocationId: string;
          quantity: number;
          before: StockData;
          after: StockData;
        }> = [];

        for (const item of borrowing.items) {
          if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.returnedQuantity !== 0
          ) {
            throw new Error("BORROWING_DATA_INVALID");
          }

          if (
            !canAccessLocation(item.stockLocation, user.role)
          ) {
            throw new Error("ASSET_UNAVAILABLE");
          }

          const asset = await tx.asset.findFirst({
            where: {
              id: item.assetId,
              ...assetScope,
            },
            select: {
              id: true,
              assetCode: true,
              name: true,
              quantity: true,
              availableQuantity: true,
              borrowedQuantity: true,
              damagedQuantity: true,
              maintenanceQuantity: true,
              disposedQuantity: true,
            },
          });

          if (!asset) {
            throw new Error("ASSET_UNAVAILABLE");
          }

          const before = getStockData(asset);
          validateStockBalance(before);

          const result = await applyAssetStockChange(tx, {
            assetId: asset.id,
            roomId: item.stockLocation.roomId,
            changes: {
              borrowedQuantity: -item.quantity,
              availableQuantity: item.quantity,
            },
          });

          stockChanges.push({
            assetId: asset.id,
            assetCode: asset.assetCode,
            assetName: asset.name,
            stockLocationId: item.stockLocationId,
            quantity: item.quantity,
            before: {
              ...before,
              availableQuantity:
                result.previousAsset.availableQuantity,
              borrowedQuantity:
                result.previousAsset.borrowedQuantity,
            },
            after: {
              ...before,
              availableQuantity:
                result.nextAsset.availableQuantity,
              borrowedQuantity:
                result.nextAsset.borrowedQuantity,
            },
          });
        }

        const borrowingUpdate =
          await tx.borrowing.updateMany({
            where: {
              id: borrowing.id,
              status: "BORROWED",
            },
            data: {
              status: "CANCELLED",
            },
          });

        if (borrowingUpdate.count !== 1) {
          throw new Error("BORROWING_STATUS_CONFLICT");
        }

        await createAuditLog(
          {
            userId: user.id,
            action: "CANCEL",
            entityType: "BORROWING",
            entityId: borrowing.id,
            oldValues: {
              borrowingCode: borrowing.borrowingCode,
              status: borrowing.status,
              borrowerName: borrowing.borrowerName,
              items: borrowing.items.map((item) => ({
                assetId: item.assetId,
                stockLocationId: item.stockLocationId,
                quantity: item.quantity,
                returnedQuantity: item.returnedQuantity,
              })),
            },
            newValues: {
              borrowingCode: borrowing.borrowingCode,
              status: "CANCELLED",
              cancelledBy: user.id,
              cancellationReason:
                "Dibatalkan sebelum pengembalian.",
              stockChanges,
            },
          },
          tx
        );

        for (const change of stockChanges) {
          await createAuditLog(
            {
              userId: user.id,
              action: "UPDATE",
              entityType: "ASSET",
              entityId: change.assetId,
              oldValues: {
                assetCode: change.assetCode,
                stock: change.before,
              },
              newValues: {
                assetCode: change.assetCode,
                stock: change.after,
                source: "BORROWING_CANCELLATION",
                borrowingId: borrowing.id,
                borrowingCode: borrowing.borrowingCode,
                stockLocationId: change.stockLocationId,
              },
            },
            tx
          );
        }
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    console.error("CANCEL BORROWING ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "BORROWING_NOT_FOUND"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=not_found`
      );
    }

    if (
      error instanceof Error &&
      error.message === "BORROWING_ALREADY_RETURNED"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=cancel_not_allowed`
      );
    }

    if (
      error instanceof Error &&
      (
        error.message === "BORROWING_ITEMS_EMPTY" ||
        error.message === "BORROWING_DATA_INVALID"
      )
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=invalid`
      );
    }

    if (
      error instanceof Error &&
      (
        error.message === "ASSET_UNAVAILABLE" ||
        error.message === "STOCK_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=stock_invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "BORROWING_STATUS_CONFLICT"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=cancel_not_allowed`
      );
    }

    redirect(
      `/dashboard/borrowings/${borrowingId}?error=cancel_failed`
    );
  }

  refreshBorrowingPages();

  redirect(
    `/dashboard/borrowings/${borrowingId}?success=cancelled`
  );
}

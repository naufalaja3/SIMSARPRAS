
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

type BorrowingCondition =
  | "GOOD"
  | "MINOR_DAMAGE"
  | "MAJOR_DAMAGE";

type AssetStatus =
  | "AVAILABLE"
  | "BORROWED"
  | "MAINTENANCE"
  | "DISPOSED";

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
  const suffix = randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase();

  return `PJM-${Date.now()}-${suffix}`;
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

function calculateAssetStatus(stock: StockData): AssetStatus {
  if (
    stock.quantity > 0 &&
    stock.disposedQuantity >= stock.quantity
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

function getBorrowingAssetScope(role: string) {
  return getAssetScopeWhere(
    role as "WAKASEK_SARPRAS" | "KEPALA_LAB" | "KEPALA_TU"
  );
}

function refreshBorrowingPages() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/borrowings");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard/reports");
}

/**
 * MEMBUAT PEMINJAMAN BARU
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

  const today = getJakartaTodayString();

  if (borrowDateValue < today) {
    redirect(
      "/dashboard/borrowings/create?error=past_borrow_date"
    );
  }

  if (
    expectedReturnDate.getTime() < borrowDate.getTime()
  ) {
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
            typeof value === "string" &&
            value.trim().length > 0
        )
        .map((value) => value.trim())
    ),
  ];

  if (assetIds.length === 0 || assetIds.length > 100) {
    redirect("/dashboard/borrowings/create?error=no_assets");
  }

  const assetScope = getBorrowingAssetScope(user.role);

  const requestedAssets: Array<{
    asset: {
      id: string;
      assetCode: string;
      name: string;
      trackingType: "INDIVIDUAL" | "QUANTITY";
      condition: BorrowingCondition;
      quantity: number;
      availableQuantity: number;
      borrowedQuantity: number;
      damagedQuantity: number;
      maintenanceQuantity: number;
      disposedQuantity: number;
    };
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
      redirect(
        "/dashboard/borrowings/create?error=asset_unavailable"
      );
    }

    try {
      validateStockBalance(asset);
    } catch {
      redirect(
        "/dashboard/borrowings/create?error=stock_invalid"
      );
    }

    const requestedQuantity =
      asset.trackingType === "INDIVIDUAL"
        ? 1
        : Number(
            getString(formData, `quantity_${asset.id}`)
          );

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
      asset.quantity !== 1
    ) {
      redirect(
        "/dashboard/borrowings/create?error=stock_invalid"
      );
    }

    if (
      asset.trackingType === "INDIVIDUAL" &&
      asset.condition !== "GOOD"
    ) {
      redirect(
        "/dashboard/borrowings/create?error=asset_unavailable"
      );
    }

    requestedAssets.push({
      asset,
      quantity: requestedQuantity,
    });
  }

  const borrowingCode = generateBorrowingCode();

  let borrowingId = "";

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const transactionItems: Array<{
          assetId: string;
          quantity: number;
          conditionBefore: BorrowingCondition;
        }> = [];

        const changes: Array<{
          assetId: string;
          assetCode: string;
          assetName: string;
          quantityBorrowed: number;
          before: StockData;
          after: StockData;
        }> = [];

        for (const requested of requestedAssets) {
          const { asset, quantity } = requested;

          const currentAsset = await tx.asset.findFirst({
            where: {
              id: asset.id,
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

          if (!currentAsset) {
            throw new Error("ASSET_UNAVAILABLE");
          }

          validateStockBalance(currentAsset);

          if (
            currentAsset.trackingType !== asset.trackingType ||
            currentAsset.availableQuantity < quantity
          ) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          if (
            currentAsset.trackingType === "INDIVIDUAL" &&
            (
              currentAsset.quantity !== 1 ||
              quantity !== 1 ||
              currentAsset.availableQuantity !== 1
            )
          ) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          if (
            currentAsset.trackingType === "INDIVIDUAL" &&
            currentAsset.condition !== "GOOD"
          ) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          const before: StockData = {
            quantity: currentAsset.quantity,
            availableQuantity: currentAsset.availableQuantity,
            borrowedQuantity: currentAsset.borrowedQuantity,
            damagedQuantity: currentAsset.damagedQuantity,
            maintenanceQuantity: currentAsset.maintenanceQuantity,
            disposedQuantity: currentAsset.disposedQuantity,
          };

          const nextStock: StockData = {
            quantity: currentAsset.quantity,
            availableQuantity:
              currentAsset.availableQuantity - quantity,
            borrowedQuantity:
              currentAsset.borrowedQuantity + quantity,
            damagedQuantity: currentAsset.damagedQuantity,
            maintenanceQuantity:
              currentAsset.maintenanceQuantity,
            disposedQuantity: currentAsset.disposedQuantity,
          };

          validateStockBalance(nextStock);

          const stockUpdate = await tx.asset.updateMany({
            where: {
              id: currentAsset.id,
              ...assetScope,
              availableQuantity: {
                gte: quantity,
              },
              trackingType: currentAsset.trackingType,
              ...(currentAsset.trackingType === "INDIVIDUAL"
                ? {
                    condition: "GOOD",
                  }
                : {}),
            },
            data: {
              availableQuantity: {
                decrement: quantity,
              },
              borrowedQuantity: {
                increment: quantity,
              },
              status: calculateAssetStatus(nextStock),
            },
          });

          if (stockUpdate.count !== 1) {
            throw new Error("STOCK_UNAVAILABLE");
          }

          transactionItems.push({
            assetId: currentAsset.id,
            quantity,
            conditionBefore:
              currentAsset.trackingType === "QUANTITY"
                ? "GOOD"
                : currentAsset.condition,
          });

          changes.push({
            assetId: currentAsset.id,
            assetCode: asset.assetCode,
            assetName: asset.name,
            quantityBorrowed: quantity,
            before,
            after: nextStock,
          });
        }

        const borrowing = await tx.borrowing.create({
          data: {
            borrowingCode,
            borrowerId: null,
            borrowerName,
            borrowerInstitution:
              borrowerInstitution || null,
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
            entityId: borrowing.id,
            newValues: {
              borrowingCode,
              borrowerName,
              borrowerInstitution:
                borrowerInstitution || null,
              borrowerDetails:
                borrowerDetails || null,
              purpose,
              borrowDate,
              expectedReturnDate,
              status: "BORROWED",
              recordedBy: user.id,
              items: requestedAssets.map(
                ({ asset, quantity }) => ({
                  assetId: asset.id,
                  assetCode: asset.assetCode,
                  name: asset.name,
                  quantity,
                  trackingType: asset.trackingType,
                })
              ),
              stockChanges: changes,
            },
          },
          tx
        );

        return borrowing;
      },
      {
        isolationLevel: "Serializable",
      }
    );

    borrowingId = result.id;
  } catch (error) {
    console.error("CREATE BORROWING ERROR:", error);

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

    if (
      error instanceof Error &&
      error.message === "STOCK_BALANCE_INVALID"
    ) {
      redirect(
        "/dashboard/borrowings/create?error=stock_invalid"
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
 * GOOD:
 * borrowedQuantity -> availableQuantity
 *
 * MINOR_DAMAGE / MAJOR_DAMAGE:
 * borrowedQuantity -> damagedQuantity
 * + otomatis membuat MaintenanceReport.
 *
 * Mendukung pengembalian sebagian.
 */
export async function returnBorrowingItem(
  formData: FormData
) {
  const user = await requireAssetUser();

  const borrowingId = getString(formData, "borrowingId");
  const itemId = getString(formData, "itemId");
  const conditionValue = getString(
    formData,
    "conditionAfter"
  );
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
        status: {
          in: ["BORROWED", "OVERDUE"],
        },
      },
      asset: {
        ...assetScope,
      },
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
    },
  });

  if (!item) {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=item_not_found`
    );
  }

  const outstandingQuantity =
    item.quantity - item.returnedQuantity;

  if (returnQuantityValue.trim() === "") {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=invalid_quantity`
    );
  }

  const returnQuantity = Number(returnQuantityValue);

  if (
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
    (
      item.quantity !== 1 ||
      returnQuantity !== 1
    )
  ) {
    redirect(
      `/dashboard/borrowings/${borrowingId}?error=invalid_quantity`
    );
  }

  const conditionAfter = conditionValue;
  const isGood = conditionAfter === "GOOD";
  const isDamaged = !isGood;

  const maintenanceReportCode = isDamaged
    ? generateMaintenanceReportCode()
    : null;

  try {
    await prisma.$transaction(
      async (tx) => {
        const currentItem = await tx.borrowingItem.findFirst({
          where: {
            id: itemId,
            borrowingId,
            borrowing: {
              status: {
                in: ["BORROWED", "OVERDUE"],
              },
            },
            asset: {
              ...assetScope,
            },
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
          },
        });

        if (!currentItem) {
          throw new Error("ITEM_NOT_FOUND");
        }

        const currentOutstanding =
          currentItem.quantity -
          currentItem.returnedQuantity;

        if (
          returnQuantity > currentOutstanding ||
          currentOutstanding <= 0
        ) {
          throw new Error("RETURN_ALREADY_PROCESSED");
        }

        if (
          currentItem.asset.trackingType === "INDIVIDUAL" &&
          (
            currentItem.quantity !== 1 ||
            returnQuantity !== 1
          )
        ) {
          throw new Error("INVALID_RETURN_QUANTITY");
        }

        const currentStock = currentItem.asset;

        validateStockBalance(currentStock);

        if (
          currentStock.borrowedQuantity < returnQuantity
        ) {
          throw new Error("BORROWED_STOCK_INVALID");
        }

        const stockBefore: StockData = {
          quantity: currentStock.quantity,
          availableQuantity: currentStock.availableQuantity,
          borrowedQuantity: currentStock.borrowedQuantity,
          damagedQuantity: currentStock.damagedQuantity,
          maintenanceQuantity: currentStock.maintenanceQuantity,
          disposedQuantity: currentStock.disposedQuantity,
        };

        const stockAfter: StockData = {
          quantity: currentStock.quantity,
          availableQuantity:
            currentStock.availableQuantity +
            (isGood ? returnQuantity : 0),
          borrowedQuantity:
            currentStock.borrowedQuantity -
            returnQuantity,
          damagedQuantity:
            currentStock.damagedQuantity +
            (isDamaged ? returnQuantity : 0),
          maintenanceQuantity:
            currentStock.maintenanceQuantity,
          disposedQuantity: currentStock.disposedQuantity,
        };

        validateStockBalance(stockAfter);

        // 1. Perbarui jumlah pengembalian.
        const updatedItem =
          await tx.borrowingItem.updateMany({
            where: {
              id: currentItem.id,
              returnedQuantity:
                currentItem.returnedQuantity,
            },
            data: {
              returnedQuantity: {
                increment: returnQuantity,
              },
              ...(isDamaged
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

        // 2. Perbarui stok aset.
        const stockUpdate = await tx.asset.updateMany({
          where: {
            id: currentStock.id,
            ...assetScope,
            borrowedQuantity: {
              gte: returnQuantity,
            },
          },
          data: {
            borrowedQuantity: {
              decrement: returnQuantity,
            },
            ...(isGood
              ? {
                  availableQuantity: {
                    increment: returnQuantity,
                  },
                }
              : {
                  damagedQuantity: {
                    increment: returnQuantity,
                  },
                }),
            status: calculateAssetStatus(stockAfter),
            ...(currentStock.trackingType === "INDIVIDUAL"
              ? {
                  condition: conditionAfter,
                }
              : {}),
          },
        });

        if (stockUpdate.count !== 1) {
          throw new Error("BORROWED_STOCK_INVALID");
        }

        // 3. Barang rusak otomatis dibuatkan laporan pemeliharaan.
        let maintenanceReportId: string | null = null;

        if (isDamaged && maintenanceReportCode) {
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
            (notes
              ? ` Catatan pengembalian: ${notes}`
              : "");

          const report = await tx.maintenanceReport.create({
            data: {
              assetId: currentStock.id,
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
              oldValues: null,
              newValues: {
                reportCode: report.reportCode,
                assetId: currentStock.id,
                assetCode: currentStock.assetCode,
                assetName: currentStock.name,
                trackingType: currentStock.trackingType,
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

        // 4. Perbarui kondisi agregat aset QUANTITY.
        let finalCondition = conditionAfter;

        if (currentStock.trackingType === "QUANTITY") {
          const activeReports =
            await tx.maintenanceReport.findMany({
              where: {
                assetId: currentStock.id,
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
              id: currentStock.id,
            },
            data: {
              condition: finalCondition,
            },
          });
        }

        // 5. Periksa apakah semua barang sudah dikembalikan.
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
            remainingItem.returnedQuantity >=
            remainingItem.quantity
        );

        const borrowingStatusAfter = allItemsReturned
          ? "RETURNED"
          : currentItem.borrowing.status;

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

        // 6. Audit pengembalian.
        await createAuditLog(
          {
            userId: user.id,
            action: "RETURN",
            entityType: "BORROWING_ITEM",
            entityId: currentItem.id,
            oldValues: {
              returnedQuantity: currentItem.returnedQuantity,
              outstandingQuantity: currentOutstanding,
              conditionAfter: currentItem.conditionAfter,
              borrowingStatus: currentItem.borrowing.status,
              stock: stockBefore,
              assetCondition: currentStock.condition,
            },
            newValues: {
              borrowingId,
              borrowingCode:
                currentItem.borrowing.borrowingCode,
              assetId: currentStock.id,
              assetCode: currentStock.assetCode,
              assetName: currentStock.name,
              returnQuantity,
              returnedQuantity:
                currentItem.returnedQuantity + returnQuantity,
              outstandingQuantity:
                currentOutstanding - returnQuantity,
              conditionAfter,
              stockDestination: isGood
                ? "AVAILABLE"
                : "DAMAGED",
              stock: stockAfter,
              assetCondition: finalCondition,
              maintenanceReportId,
              maintenanceReportCode,
              borrowingStatus: borrowingStatusAfter,
              notes: notes || currentItem.notes || null,
            },
          },
          tx
        );

        // 7. Audit perubahan kondisi agregat aset.
        if (
          currentStock.trackingType === "QUANTITY" &&
          currentStock.condition !== finalCondition
        ) {
          await createAuditLog(
            {
              userId: user.id,
              action: "UPDATE",
              entityType: "ASSET",
              entityId: currentStock.id,
              oldValues: {
                condition: currentStock.condition,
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
      error.message === "INVALID_RETURN_QUANTITY"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=invalid_quantity`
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
      error.message === "BORROWED_STOCK_INVALID"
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
 * Ketentuan:
 * - Hanya BORROWED atau OVERDUE.
 * - Tidak boleh ada barang yang sudah dikembalikan.
 * - Seluruh stok dikembalikan dari borrowedQuantity
 *   ke availableQuantity.
 * - Semua perubahan dalam satu transaksi.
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
        // 1. Ambil data peminjaman dan seluruh item.
        const borrowing = await tx.borrowing.findFirst({
          where: {
            id: borrowingId,
            status: {
              in: ["BORROWED", "OVERDUE"],
            },
          },
          include: {
            items: {
              select: {
                id: true,
                assetId: true,
                quantity: true,
                returnedQuantity: true,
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

        // 2. Tolak jika pernah ada pengembalian.
        const hasReturnedItem = borrowing.items.some(
          (item) => item.returnedQuantity > 0
        );

        if (hasReturnedItem) {
          throw new Error("BORROWING_ALREADY_RETURNED");
        }

        // 3. Validasi seluruh item dan stok.
        const stockChanges: Array<{
          assetId: string;
          assetCode: string;
          assetName: string;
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

          const asset = await tx.asset.findFirst({
            where: {
              id: item.assetId,
              ...assetScope,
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
            },
          });

          if (!asset) {
            throw new Error("ASSET_UNAVAILABLE");
          }

          validateStockBalance(asset);

          if (
            asset.borrowedQuantity < item.quantity
          ) {
            throw new Error("BORROWED_STOCK_INVALID");
          }

          if (
            asset.trackingType === "INDIVIDUAL" &&
            (
              asset.quantity !== 1 ||
              item.quantity !== 1
            )
          ) {
            throw new Error("STOCK_BALANCE_INVALID");
          }

          const before: StockData = {
            quantity: asset.quantity,
            availableQuantity: asset.availableQuantity,
            borrowedQuantity: asset.borrowedQuantity,
            damagedQuantity: asset.damagedQuantity,
            maintenanceQuantity: asset.maintenanceQuantity,
            disposedQuantity: asset.disposedQuantity,
          };

          const after: StockData = {
            quantity: asset.quantity,
            availableQuantity:
              asset.availableQuantity + item.quantity,
            borrowedQuantity:
              asset.borrowedQuantity - item.quantity,
            damagedQuantity: asset.damagedQuantity,
            maintenanceQuantity: asset.maintenanceQuantity,
            disposedQuantity: asset.disposedQuantity,
          };

          validateStockBalance(after);

          // 4. Kembalikan stok ke tersedia.
          const stockUpdate = await tx.asset.updateMany({
            where: {
              id: asset.id,
              ...assetScope,
              trackingType: asset.trackingType,
              quantity: asset.quantity,
              availableQuantity: asset.availableQuantity,
              borrowedQuantity: {
                equals: asset.borrowedQuantity,
                gte: item.quantity,
              },
              damagedQuantity: asset.damagedQuantity,
              maintenanceQuantity: asset.maintenanceQuantity,
              disposedQuantity: asset.disposedQuantity,
            },
            data: {
              availableQuantity: {
                increment: item.quantity,
              },
              borrowedQuantity: {
                decrement: item.quantity,
              },
              status: calculateAssetStatus(after),
            },
          });

          if (stockUpdate.count !== 1) {
            throw new Error("STOCK_UPDATE_FAILED");
          }

          stockChanges.push({
            assetId: asset.id,
            assetCode: asset.assetCode,
            assetName: asset.name,
            quantity: item.quantity,
            before,
            after,
          });
        }

        // 5. Ubah status peminjaman secara bersyarat.
        const borrowingUpdate =
          await tx.borrowing.updateMany({
            where: {
              id: borrowing.id,
              status: {
                in: ["BORROWED", "OVERDUE"],
              },
            },
            data: {
              status: "CANCELLED",
            },
          });

        if (borrowingUpdate.count !== 1) {
          throw new Error("BORROWING_STATUS_CONFLICT");
        }

        // 6. Catat audit pembatalan.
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
                quantity: item.quantity,
                returnedQuantity: item.returnedQuantity,
              })),
            },
            newValues: {
              borrowingCode: borrowing.borrowingCode,
              status: "CANCELLED",
              cancelledBy: user.id,
              cancellationReason: "Dibatalkan sebelum pengembalian.",
              stockChanges,
            },
          },
          tx
        );

        // 7. Audit perubahan stok setiap aset.
        for (const change of stockChanges) {
          await createAuditLog(
            {
              userId: user.id,
              action: "UPDATE",
              entityType: "ASSET",
              entityId: change.assetId,
              oldValues: {
                assetCode: change.assetCode,
                availableQuantity:
                  change.before.availableQuantity,
                borrowedQuantity:
                  change.before.borrowedQuantity,
                stock: change.before,
              },
              newValues: {
                assetCode: change.assetCode,
                availableQuantity:
                  change.after.availableQuantity,
                borrowedQuantity:
                  change.after.borrowedQuantity,
                stock: change.after,
                source: "BORROWING_CANCELLATION",
                borrowingId: borrowing.id,
                borrowingCode: borrowing.borrowingCode,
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
      error.message === "BORROWING_ITEMS_EMPTY"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "BORROWING_DATA_INVALID"
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=invalid`
      );
    }

    if (
      error instanceof Error &&
      (
        error.message === "ASSET_UNAVAILABLE" ||
        error.message === "BORROWED_STOCK_INVALID" ||
        error.message === "STOCK_UPDATE_FAILED"
      )
    ) {
      redirect(
        `/dashboard/borrowings/${borrowingId}?error=stock_invalid`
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


"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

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

function parseDate(value: string) {
  if (!value) return null;

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

function generateBorrowingCode() {
  const suffix = randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase();

  return `PJM-${Date.now()}-${suffix}`;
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
      (value) => !Number.isInteger(value) || value < 0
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
  if (stock.disposedQuantity >= stock.quantity && stock.quantity > 0) {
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

  const borrowDate = parseDate(borrowDateValue);
  const expectedReturnDate = parseDate(
    expectedReturnDateValue
  );

  if (
    borrowerName.length < 2 ||
    borrowerName.length > 150 ||
    purpose.length < 3 ||
    !borrowDate ||
    !expectedReturnDate
  ) {
    redirect("/dashboard/borrowings/create?error=invalid");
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
      !Number.isInteger(requestedQuantity) ||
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

    requestedAssets.push({
      asset,
      quantity: requestedQuantity,
    });
  }

  const borrowingCode = generateBorrowingCode();
  let borrowingId = "";

  try {
    const borrowing = await prisma.$transaction(
      async (tx) => {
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
              availableQuantity: {
                gte: quantity,
              },
              trackingType: currentAsset.trackingType,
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
        }

        return tx.borrowing.create({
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
              create: requestedAssets.map(
                ({ asset, quantity }) => ({
                  assetId: asset.id,
                  quantity,
                  returnedQuantity: 0,
                  returnedDamagedQuantity: 0,
                  returnedMaintenanceQuantity: 0,
                  conditionBefore: asset.condition,
                })
              ),
            },
          },
        });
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

  try {
    await createAuditLog({
      userId: user.id,
      action: "CREATE",
      entityType: "BORROWING",
      entityId: borrowingId,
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
        items: requestedAssets.map(
          ({ asset, quantity }) => ({
            assetId: asset.id,
            assetCode: asset.assetCode,
            name: asset.name,
            quantity,
            trackingType: asset.trackingType,
          })
        ),
      },
    });
  } catch (error) {
    console.error("CREATE BORROWING AUDIT ERROR:", error);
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

  const returnQuantity = returnQuantityValue
    ? Number(returnQuantityValue)
    : outstandingQuantity;

  if (
    !Number.isInteger(returnQuantity) ||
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
              },
            },
            asset: {
              select: {
                id: true,
                trackingType: true,
                quantity: true,
                availableQuantity: true,
                borrowedQuantity: true,
                damagedQuantity: true,
                maintenanceQuantity: true,
                disposedQuantity: true,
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

        const nextStock: StockData = {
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

        validateStockBalance(nextStock);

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
                  : null,
            },
          });

        if (updatedItem.count !== 1) {
          throw new Error("RETURN_ALREADY_PROCESSED");
        }

        const stockUpdate = await tx.asset.updateMany({
          where: {
            id: currentStock.id,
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
            status: calculateAssetStatus(nextStock),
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

  try {
    await createAuditLog({
      userId: user.id,
      action: "RETURN",
      entityType: "BORROWING_ITEM",
      entityId: item.id,
      oldValues: {
        returnedQuantity: item.returnedQuantity,
        outstandingQuantity,
        borrowingStatus: item.borrowing.status,
      },
      newValues: {
        borrowingId,
        borrowingCode: item.borrowing.borrowingCode,
        assetId: item.asset.id,
        assetCode: item.asset.assetCode,
        assetName: item.asset.name,
        returnQuantity,
        conditionAfter,
        stockDestination: isGood
          ? "AVAILABLE"
          : "DAMAGED",
        notes: notes || null,
      },
    });
  } catch (error) {
    console.error("RETURN BORROWING AUDIT ERROR:", error);
  }

  refreshBorrowingPages();

  redirect(
    `/dashboard/borrowings/${borrowingId}?success=returned`
  );
}

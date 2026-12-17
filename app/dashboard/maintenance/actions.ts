
"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";

import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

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

type MaintenanceSeverity =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

const VALID_SEVERITIES: MaintenanceSeverity[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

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

function calculateAssetStatus(
  stock: StockData
): AssetStatus {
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

function getConditionFromSeverity(
  severity: MaintenanceSeverity
) {
  if (
    severity === "HIGH" ||
    severity === "CRITICAL"
  ) {
    return "MAJOR_DAMAGE" as const;
  }

  return "MINOR_DAMAGE" as const;
}

function generateReportCode() {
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

/**
 * MEMBUAT LAPORAN KERUSAKAN BARANG
 *
 * Aturan:
 * 1. Barang INDIVIDUAL hanya boleh dilaporkan sebanyak 1 unit.
 * 2. Jika barang sudah tercatat rusak, gunakan stok rusak tersebut.
 * 3. Jika stok rusak belum mencukupi, ambil kekurangannya
 *    dari stok tersedia.
 * 4. Jangan mengurangi stok rusak yang sudah tercatat.
 * 5. Cegah laporan aktif ganda pada aset yang sama.
 */
export async function createMaintenanceReport(
  formData: FormData
) {
  const user = await requireAssetUser();

  const assetId = String(
    formData.get("assetId") ?? ""
  ).trim();

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  const severityValue = String(
    formData.get("severity") ?? ""
  ).trim();

  const quantityValue = String(
    formData.get("quantity") ?? "1"
  ).trim();

  if (!assetId) {
    redirect(
      "/dashboard/maintenance/create?error=asset_required"
    );
  }

  if (description.length < 5) {
    redirect(
      "/dashboard/maintenance/create?error=description_invalid"
    );
  }

  if (description.length > 5000) {
    redirect(
      "/dashboard/maintenance/create?error=description_too_long"
    );
  }

  if (
    !VALID_SEVERITIES.includes(
      severityValue as MaintenanceSeverity
    )
  ) {
    redirect(
      "/dashboard/maintenance/create?error=severity_invalid"
    );
  }

  const severity =
    severityValue as MaintenanceSeverity;

  const requestedQuantity = Number(quantityValue);

  if (
    !Number.isSafeInteger(requestedQuantity) ||
    requestedQuantity < 1 ||
    requestedQuantity > 100000
  ) {
    redirect(
      "/dashboard/maintenance/create?error=quantity_invalid"
    );
  }

  const reportCode = generateReportCode();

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
            condition: true,
            status: true,
          },
        });

        if (!asset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        // Validasi khusus barang individual.
        // Barang individual hanya memiliki satu unit.
        if (
          asset.trackingType === "INDIVIDUAL" &&
          (requestedQuantity !== 1 || asset.quantity !== 1)
        ) {
          throw new Error("INVALID_TRACKING_QUANTITY");
        }

        const reportQuantity =
          asset.trackingType === "INDIVIDUAL"
            ? 1
            : requestedQuantity;

        const previousStock: StockData = {
          quantity: asset.quantity,
          availableQuantity: asset.availableQuantity,
          borrowedQuantity: asset.borrowedQuantity,
          damagedQuantity: asset.damagedQuantity,
          maintenanceQuantity: asset.maintenanceQuantity,
          disposedQuantity: asset.disposedQuantity,
        };

        validateStockBalance(previousStock);

        // Cegah laporan aktif ganda pada aset yang sama.
        const existingReport =
          await tx.maintenanceReport.findFirst({
            where: {
              assetId: asset.id,
              status: {
                in: ["REPORTED", "IN_PROGRESS"],
              },
            },
            select: {
              id: true,
              reportCode: true,
            },
          });

        if (existingReport) {
          throw new Error("ACTIVE_REPORT_EXISTS");
        }

        // Jumlah barang yang bisa dilaporkan adalah
        // stok tersedia + stok rusak.
        const reportableQuantity =
          asset.availableQuantity +
          asset.damagedQuantity;

        if (reportQuantity > reportableQuantity) {
          throw new Error("INSUFFICIENT_AVAILABLE_STOCK");
        }

        // Gunakan stok rusak yang sudah ada terlebih dahulu.
        const existingDamagedUsed = Math.min(
          reportQuantity,
          asset.damagedQuantity
        );

        // Hanya kekurangannya yang dipindahkan
        // dari stok tersedia menjadi stok rusak.
        const availableToDamage =
          reportQuantity - existingDamagedUsed;

        const nextStock: StockData = {
          quantity: asset.quantity,
          availableQuantity:
            asset.availableQuantity - availableToDamage,
          borrowedQuantity: asset.borrowedQuantity,
          damagedQuantity:
            asset.damagedQuantity + availableToDamage,
          maintenanceQuantity: asset.maintenanceQuantity,
          disposedQuantity: asset.disposedQuantity,
        };

        validateStockBalance(nextStock);

        const nextCondition =
          getConditionFromSeverity(severity);

        const finalCondition =
          asset.condition === "MAJOR_DAMAGE" ||
          nextCondition === "MAJOR_DAMAGE"
            ? "MAJOR_DAMAGE"
            : "MINOR_DAMAGE";

        const nextStatus =
          calculateAssetStatus(nextStock);

        const updated = await tx.asset.updateMany({
          where: {
            id: asset.id,
            availableQuantity: {
              gte: availableToDamage,
            },
            damagedQuantity: {
              gte: existingDamagedUsed,
            },
            ...getAssetScopeWhere(user.role),
          },
          data: {
            availableQuantity: {
              decrement: availableToDamage,
            },
            damagedQuantity: {
              increment: availableToDamage,
            },
            condition: finalCondition,
            status: nextStatus,
          },
        });

        if (updated.count !== 1) {
          throw new Error(
            "INSUFFICIENT_AVAILABLE_STOCK"
          );
        }

        const report =
          await tx.maintenanceReport.create({
            data: {
              assetId: asset.id,
              reporterId: user.id,
              reportCode,
              description,
              severity,
              quantity: reportQuantity,
              restoredQuantity: 0,
              status: "REPORTED",
            },
          });

        await createAuditLog(
          {
            userId: user.id,
            action: "CREATE",
            entityType: "MAINTENANCE_REPORT",
            entityId: report.id,
            oldValues: null,
            newValues: {
              reportCode: report.reportCode,
              assetId: asset.id,
              assetCode: asset.assetCode,
              assetName: asset.name,
              trackingType: asset.trackingType,
              quantity: reportQuantity,
              restoredQuantity: 0,
              description,
              severity,
              status: "REPORTED",
            },
          },
          tx
        );

        await createAuditLog(
          {
            userId: user.id,
            action: "UPDATE",
            entityType: "ASSET",
            entityId: asset.id,
            oldValues: {
              ...previousStock,
              condition: asset.condition,
              status: asset.status,
            },
            newValues: {
              ...nextStock,
              condition: finalCondition,
              status: nextStatus,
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
    console.error(
      "CREATE MAINTENANCE REPORT ERROR:",
      error
    );

    if (
      error instanceof Error &&
      error.message === "ASSET_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_TRACKING_QUANTITY"
    ) {
      redirect(
        "/dashboard/maintenance/create?error=individual_quantity_invalid"
      );
    }

    if (
      error instanceof Error &&
      error.message === "ACTIVE_REPORT_EXISTS"
    ) {
      redirect(
        "/dashboard/maintenance/create?error=active_report_exists"
      );
    }

    if (
      error instanceof Error &&
      error.message === "INSUFFICIENT_AVAILABLE_STOCK"
    ) {
      redirect(
        "/dashboard/maintenance/create?error=insufficient_stock"
      );
    }

    if (
      error instanceof Error &&
      error.message === "STOCK_BALANCE_INVALID"
    ) {
      redirect(
        "/dashboard/maintenance/create?error=stock_invalid"
      );
    }

    redirect(
      "/dashboard/maintenance/create?error=create_failed"
    );
  }

  revalidatePath("/dashboard/maintenance");
  revalidatePath("/dashboard/reports/maintenance");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");

  redirect(
    "/dashboard/maintenance?success=created"
  );
}

/**
 * MEMULAI PROSES PERBAIKAN
 *
 * Hanya sisa unit yang belum dipulihkan yang dipindahkan:
 * damagedQuantity -> maintenanceQuantity.
 */
export async function startMaintenance(reportId: string) {
  const user = await requireAssetUser();

  try {
    await prisma.$transaction(
      async (tx) => {
        const report = await tx.maintenanceReport.findFirst({
          where: {
            id: reportId,
            asset: getAssetScopeWhere(user.role),
          },
          include: {
            asset: {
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
                status: true,
                condition: true,
              },
            },
          },
        });

        if (!report) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (report.status !== "REPORTED") {
          throw new Error("INVALID_REPORT_STATUS");
        }

        const asset = report.asset;

        const remainingQuantity =
          report.quantity - report.restoredQuantity;

        if (
          !Number.isSafeInteger(remainingQuantity) ||
          remainingQuantity <= 0
        ) {
          throw new Error("NO_REMAINING_QUANTITY");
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
          remainingQuantity > asset.damagedQuantity
        ) {
          throw new Error("DAMAGED_STOCK_INVALID");
        }

        const nextStock: StockData = {
          ...previousStock,
          damagedQuantity:
            asset.damagedQuantity - remainingQuantity,
          maintenanceQuantity:
            asset.maintenanceQuantity + remainingQuantity,
        };

        validateStockBalance(nextStock);

        const nextStatus =
          calculateAssetStatus(nextStock);

        const updatedAsset = await tx.asset.updateMany({
          where: {
            id: asset.id,
            damagedQuantity: {
              gte: remainingQuantity,
            },
            ...getAssetScopeWhere(user.role),
          },
          data: {
            damagedQuantity: {
              decrement: remainingQuantity,
            },
            maintenanceQuantity: {
              increment: remainingQuantity,
            },
            status: nextStatus,
          },
        });

        if (updatedAsset.count !== 1) {
          throw new Error("DAMAGED_STOCK_INVALID");
        }

        const updatedReport =
          await tx.maintenanceReport.updateMany({
            where: {
              id: report.id,
              status: "REPORTED",
              restoredQuantity: report.restoredQuantity,
            },
            data: {
              status: "IN_PROGRESS",
            },
          });

        if (updatedReport.count !== 1) {
          throw new Error("INVALID_REPORT_STATUS");
        }

        await tx.maintenanceHistory.create({
          data: {
            maintenanceReportId: report.id,
            performedBy: user.id,
            action: `Memulai proses perbaikan untuk ${remainingQuantity} unit barang`,
            performedAt: new Date(),
            notes:
              `${remainingQuantity} unit mulai masuk proses pemeliharaan. ` +
              `${report.restoredQuantity} unit sebelumnya telah dipulihkan.`,
          },
        });

        await createAuditLog(
          {
            userId: user.id,
            action: "START_MAINTENANCE",
            entityType: "MAINTENANCE_REPORT",
            entityId: report.id,
            oldValues: {
              status: "REPORTED",
              quantity: report.quantity,
              restoredQuantity: report.restoredQuantity,
            },
            newValues: {
              status: "IN_PROGRESS",
              quantity: report.quantity,
              restoredQuantity: report.restoredQuantity,
              maintenanceQuantity: remainingQuantity,
            },
          },
          tx
        );

        await createAuditLog(
          {
            userId: user.id,
            action: "UPDATE",
            entityType: "ASSET",
            entityId: asset.id,
            oldValues: previousStock,
            newValues: {
              ...nextStock,
              status: nextStatus,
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
    console.error("START MAINTENANCE ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "REPORT_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_REPORT_STATUS"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=invalid_status`
      );
    }

    if (
      error instanceof Error &&
      error.message === "NO_REMAINING_QUANTITY"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=quantity_invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "DAMAGED_STOCK_INVALID"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=stock_invalid`
      );
    }

    redirect(
      `/dashboard/maintenance/${reportId}?error=action_failed`
    );
  }

  revalidatePath("/dashboard/maintenance");
  revalidatePath(`/dashboard/maintenance/${reportId}`);
  revalidatePath("/dashboard/reports/maintenance");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");

  redirect(
    `/dashboard/maintenance/${reportId}?success=started`
  );
}

/**
 * MENAMBAHKAN RIWAYAT TINDAKAN PEMELIHARAAN
 */
export async function addMaintenanceHistory(
  reportId: string,
  formData: FormData
) {
  const user = await requireAssetUser();

  const action = String(
    formData.get("action") ?? ""
  ).trim();

  const notes = String(
    formData.get("notes") ?? ""
  ).trim();

  const vendorId = String(
    formData.get("vendorId") ?? ""
  ).trim();

  const costValue = String(
    formData.get("cost") ?? ""
  ).trim();

  const performedAtValue = String(
    formData.get("performedAt") ?? ""
  ).trim();

  if (action.length < 3 || action.length > 2000) {
    redirect(
      `/dashboard/maintenance/${reportId}?error=history_invalid`
    );
  }

  if (notes.length > 5000) {
    redirect(
      `/dashboard/maintenance/${reportId}?error=notes_invalid`
    );
  }

  let cost: number | null = null;

  if (costValue !== "") {
    cost = Number(costValue);

    if (!Number.isFinite(cost) || cost < 0) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=cost_invalid`
      );
    }
  }

  const performedAt = performedAtValue
    ? new Date(performedAtValue)
    : new Date();

  if (Number.isNaN(performedAt.getTime())) {
    redirect(
      `/dashboard/maintenance/${reportId}?error=date_invalid`
    );
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const report = await tx.maintenanceReport.findFirst({
          where: {
            id: reportId,
            asset: getAssetScopeWhere(user.role),
          },
          select: {
            id: true,
            reportCode: true,
            status: true,
          },
        });

        if (!report) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (report.status !== "IN_PROGRESS") {
          throw new Error("INVALID_REPORT_STATUS");
        }

        if (vendorId) {
          const vendor = await tx.vendor.findUnique({
            where: {
              id: vendorId,
            },
            select: {
              id: true,
            },
          });

          if (!vendor) {
            throw new Error("VENDOR_NOT_FOUND");
          }
        }

        const history = await tx.maintenanceHistory.create({
          data: {
            maintenanceReportId: report.id,
            performedBy: user.id,
            vendorId: vendorId || null,
            action,
            cost,
            performedAt,
            notes: notes || null,
          },
        });

        await createAuditLog(
          {
            userId: user.id,
            action: "CREATE",
            entityType: "MAINTENANCE_HISTORY",
            entityId: history.id,
            oldValues: null,
            newValues: {
              reportCode: report.reportCode,
              action,
              cost,
              performedAt,
              notes: notes || null,
              vendorId: vendorId || null,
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
    console.error("ADD MAINTENANCE HISTORY ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "REPORT_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_REPORT_STATUS"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=invalid_status`
      );
    }

    if (
      error instanceof Error &&
      error.message === "VENDOR_NOT_FOUND"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=vendor_invalid`
      );
    }

    redirect(
      `/dashboard/maintenance/${reportId}?error=history_failed`
    );
  }

  revalidatePath(`/dashboard/maintenance/${reportId}`);
  revalidatePath("/dashboard/maintenance");

  redirect(
    `/dashboard/maintenance/${reportId}?success=history_added`
  );
}

/**
 * MENYELESAIKAN PERBAIKAN
 *
 * Hanya unit yang masuk proses pemeliharaan yang dikembalikan:
 * maintenanceQuantity -> availableQuantity.
 *
 * Setelah selesai, seluruh quantity laporan dianggap pulih.
 */

export async function completeMaintenance(reportId: string) {
  const user = await requireAssetUser();

  try {
    await prisma.$transaction(
      async (tx) => {
        const report = await tx.maintenanceReport.findFirst({
          where: {
            id: reportId,
            asset: getAssetScopeWhere(user.role),
          },
          include: {
            asset: {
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
                status: true,
                condition: true,
              },
            },
          },
        });

        if (!report) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (report.status !== "IN_PROGRESS") {
          throw new Error("INVALID_REPORT_STATUS");
        }

        const asset = report.asset;

        const remainingQuantity =
          report.quantity - report.restoredQuantity;

        if (
          !Number.isSafeInteger(remainingQuantity) ||
          remainingQuantity <= 0
        ) {
          throw new Error("NO_REMAINING_QUANTITY");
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
          remainingQuantity > asset.maintenanceQuantity
        ) {
          throw new Error("MAINTENANCE_STOCK_INVALID");
        }

        const nextStock: StockData = {
          ...previousStock,
          availableQuantity:
            asset.availableQuantity + remainingQuantity,
          maintenanceQuantity:
            asset.maintenanceQuantity - remainingQuantity,
        };

        validateStockBalance(nextStock);

        const nextStatus =
          calculateAssetStatus(nextStock);

        const completedAt = new Date();

        // 1. Kunci penyelesaian laporan secara kondisional.
        // Jika sudah diproses transaksi lain, count akan 0.
        const updatedReport =
          await tx.maintenanceReport.updateMany({
            where: {
              id: report.id,
              assetId: asset.id,
              status: "IN_PROGRESS",
              quantity: report.quantity,
              restoredQuantity: report.restoredQuantity,
            },
            data: {
              status: "COMPLETED",
              restoredQuantity: report.quantity,
              completedAt,
            },
          });

        if (updatedReport.count !== 1) {
          throw new Error("INVALID_REPORT_STATUS");
        }

        // 2. Update stok menggunakan optimistic condition.
        // Semua nilai stok harus masih sama dengan data
        // yang dibaca sebelumnya.
        const updatedAsset = await tx.asset.updateMany({
          where: {
            id: asset.id,
            quantity: asset.quantity,
            availableQuantity: asset.availableQuantity,
            borrowedQuantity: asset.borrowedQuantity,
            damagedQuantity: asset.damagedQuantity,
            maintenanceQuantity: {
              equals: asset.maintenanceQuantity,
              gte: remainingQuantity,
            },
            disposedQuantity: asset.disposedQuantity,
            ...getAssetScopeWhere(user.role),
          },
          data: {
            availableQuantity: {
              increment: remainingQuantity,
            },
            maintenanceQuantity: {
              decrement: remainingQuantity,
            },
            status: nextStatus,
          },
        });

        if (updatedAsset.count !== 1) {
          throw new Error("MAINTENANCE_STOCK_INVALID");
        }

        // 3. Hitung kondisi berdasarkan laporan lain yang aktif.
        const remainingReports =
          await tx.maintenanceReport.findMany({
            where: {
              assetId: asset.id,
              id: {
                not: report.id,
              },
              status: {
                in: ["REPORTED", "IN_PROGRESS"],
              },
            },
            select: {
              severity: true,
            },
          });

        const hasMajorDamage = remainingReports.some(
          (item) =>
            item.severity === "HIGH" ||
            item.severity === "CRITICAL"
        );

        const nextCondition =
          remainingReports.length > 0
            ? hasMajorDamage
              ? "MAJOR_DAMAGE"
              : "MINOR_DAMAGE"
            : asset.damagedQuantity > 0
              ? asset.condition
              : "GOOD";

        // 4. Update kondisi aset setelah stok berhasil diubah.
        const updatedCondition = await tx.asset.updateMany({
          where: {
            id: asset.id,
            quantity: nextStock.quantity,
            availableQuantity: nextStock.availableQuantity,
            borrowedQuantity: nextStock.borrowedQuantity,
            damagedQuantity: nextStock.damagedQuantity,
            maintenanceQuantity:
              nextStock.maintenanceQuantity,
            disposedQuantity: nextStock.disposedQuantity,
            ...getAssetScopeWhere(user.role),
          },
          data: {
            condition: nextCondition,
          },
        });

        if (updatedCondition.count !== 1) {
          throw new Error("ASSET_UPDATE_FAILED");
        }

        // 5. Catat riwayat penyelesaian.
        await tx.maintenanceHistory.create({
          data: {
            maintenanceReportId: report.id,
            performedBy: user.id,
            action:
              `Perbaikan selesai untuk ${remainingQuantity} unit barang`,
            performedAt: completedAt,
            notes:
              `${remainingQuantity} unit telah selesai diperbaiki ` +
              `dan dikembalikan ke stok tersedia. ` +
              `Total unit pulih pada laporan ini: ${report.quantity}.`,
          },
        });

        // 6. Audit perubahan laporan.
        await createAuditLog(
          {
            userId: user.id,
            action: "COMPLETE_MAINTENANCE",
            entityType: "MAINTENANCE_REPORT",
            entityId: report.id,
            oldValues: {
              status: "IN_PROGRESS",
              quantity: report.quantity,
              restoredQuantity: report.restoredQuantity,
            },
            newValues: {
              status: "COMPLETED",
              quantity: report.quantity,
              restoredQuantity: report.quantity,
              completedQuantity: remainingQuantity,
              completedAt,
            },
          },
          tx
        );

        // 7. Audit perubahan aset.
        await createAuditLog(
          {
            userId: user.id,
            action: "UPDATE",
            entityType: "ASSET",
            entityId: asset.id,
            oldValues: {
              ...previousStock,
              condition: asset.condition,
              status: asset.status,
            },
            newValues: {
              ...nextStock,
              condition: nextCondition,
              status: nextStatus,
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
    console.error("COMPLETE MAINTENANCE ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "REPORT_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_REPORT_STATUS"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=invalid_status`
      );
    }

    if (
      error instanceof Error &&
      error.message === "NO_REMAINING_QUANTITY"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=quantity_invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "MAINTENANCE_STOCK_INVALID"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=stock_invalid`
      );
    }

    if (
      error instanceof Error &&
      error.message === "ASSET_UPDATE_FAILED"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=stock_conflict`
      );
    }

    // Prisma P2034: konflik transaksi / write conflict.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=transaction_conflict`
      );
    }

    redirect(
      `/dashboard/maintenance/${reportId}?error=complete_failed`
    );
  }

  revalidatePath("/dashboard/maintenance");
  revalidatePath(`/dashboard/maintenance/${reportId}`);
  revalidatePath("/dashboard/reports/maintenance");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");

  redirect(
    `/dashboard/maintenance/${reportId}?success=completed`
  );
}


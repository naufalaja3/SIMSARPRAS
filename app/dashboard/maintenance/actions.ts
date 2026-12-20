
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
import { applyAssetStockChange } from "@/src/lib/asset-stock";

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

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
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

function refreshMaintenancePages(reportId?: string) {
  revalidatePath("/dashboard/maintenance");
  revalidatePath("/dashboard/reports/maintenance");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");

  if (reportId) {
    revalidatePath(`/dashboard/maintenance/${reportId}`);
  }
}

/**
 * MEMBUAT LAPORAN KERUSAKAN BARANG
 *
 * Satu laporan hanya untuk satu lokasi stok.
 * Jika stok berada di beberapa ruangan, buat laporan
 * terpisah untuk masing-masing lokasi.
 */
export async function createMaintenanceReport(
  formData: FormData
) {
  const user = await requireAssetUser();

  const assetId = getString(formData, "assetId");
  const stockLocationId = getString(
    formData,
    "stockLocationId"
  );
  const description = getString(formData, "description");
  const severityValue = getString(formData, "severity");
  const quantityValue = getString(formData, "quantity");

  if (!assetId) {
    redirect(
      "/dashboard/maintenance/create?error=asset_required"
    );
  }

  if (!stockLocationId) {
    redirect(
      "/dashboard/maintenance/create?error=location_required"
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

  const severity = severityValue as MaintenanceSeverity;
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
            condition: true,
            status: true,
            quantity: true,
          },
        });

        if (!asset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const location =
          await tx.assetStockLocation.findFirst({
            where: {
              id: stockLocationId,
              assetId: asset.id,
            },
            include: {
              room: {
                select: {
                  id: true,
                  managementUnit: true,
                },
              },
            },
          });

        if (
          !location ||
          !canAccessLocation(location, user.role)
        ) {
          throw new Error("STOCK_LOCATION_NOT_FOUND");
        }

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

        // Laporan aktif hanya dicegah pada lokasi yang sama.
        const existingReport =
          await tx.maintenanceReport.findFirst({
            where: {
              assetId: asset.id,
              stockLocationId: location.id,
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

        const reportableQuantity =
          location.availableQuantity +
          location.damagedQuantity;

        if (reportQuantity > reportableQuantity) {
          throw new Error("INSUFFICIENT_AVAILABLE_STOCK");
        }

        // Gunakan stok rusak terlebih dahulu.
        // Hanya kekurangannya yang dipindahkan
        // dari tersedia menjadi rusak.
        const existingDamagedUsed = Math.min(
          reportQuantity,
          location.damagedQuantity
        );

        const availableToDamage =
          reportQuantity - existingDamagedUsed;

        const previousAsset =
          await tx.asset.findUnique({
            where: {
              id: asset.id,
            },
            select: {
              quantity: true,
              availableQuantity: true,
              borrowedQuantity: true,
              damagedQuantity: true,
              maintenanceQuantity: true,
              disposedQuantity: true,
            },
          });

        if (!previousAsset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const nextCondition =
          getConditionFromSeverity(severity);

        const finalCondition =
          asset.condition === "MAJOR_DAMAGE" ||
          nextCondition === "MAJOR_DAMAGE"
            ? "MAJOR_DAMAGE"
            : "MINOR_DAMAGE";

        const result =
          availableToDamage > 0
            ? await applyAssetStockChange(tx, {
                assetId: asset.id,
                roomId: location.roomId,
                changes: {
                  availableQuantity: -availableToDamage,
                  damagedQuantity: availableToDamage,
                },
              })
            : null;

        if (!result) {
          // Tidak ada perpindahan stok jika unit yang dilaporkan
          // memang sudah tercatat sebagai stok rusak.
          // Namun helper tetap perlu dipanggil agar saldo lokasi
          // dan agregat diverifikasi sebelum laporan dibuat.
          const aggregate =
            await tx.assetStockLocation.aggregate({
              where: {
                assetId: asset.id,
              },
              _sum: {
                availableQuantity: true,
                borrowedQuantity: true,
                damagedQuantity: true,
                maintenanceQuantity: true,
                disposedQuantity: true,
              },
            });

          const totals = aggregate._sum;

          if (
            (totals.availableQuantity ?? 0) !==
              previousAsset.availableQuantity ||
            (totals.borrowedQuantity ?? 0) !==
              previousAsset.borrowedQuantity ||
            (totals.damagedQuantity ?? 0) !==
              previousAsset.damagedQuantity ||
            (totals.maintenanceQuantity ?? 0) !==
              previousAsset.maintenanceQuantity ||
            (totals.disposedQuantity ?? 0) !==
              previousAsset.disposedQuantity
          ) {
            throw new Error("STOCK_LOCATION_BALANCE_INVALID");
          }
        }

        await tx.asset.update({
          where: {
            id: asset.id,
          },
          data: {
            condition: finalCondition,
          },
        });

        const report =
          await tx.maintenanceReport.create({
            data: {
              assetId: asset.id,
              stockLocationId: location.id,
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
              stockLocationId: location.id,
              roomId: location.roomId,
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
              ...previousAsset,
              condition: asset.condition,
              status: asset.status,
            },
            newValues: {
              ...(result?.nextAsset ?? previousAsset),
              condition: finalCondition,
              status: result?.status ?? asset.status,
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
      error.message === "STOCK_LOCATION_NOT_FOUND"
    ) {
      redirect(
        "/dashboard/maintenance/create?error=location_invalid"
      );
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
      (
        error.message === "STOCK_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID"
      )
    ) {
      redirect(
        "/dashboard/maintenance/create?error=stock_invalid"
      );
    }

    redirect(
      "/dashboard/maintenance/create?error=create_failed"
    );
  }

  refreshMaintenancePages();

  redirect("/dashboard/maintenance?success=created");
}

/**
 * MEMULAI PROSES PERBAIKAN
 *
 * damagedQuantity -> maintenanceQuantity
 *
 * Perubahan dilakukan pada lokasi laporan.
 */
export async function startMaintenance(reportId: string) {
  const user = await requireAssetUser();

  try {
    await prisma.$transaction(
      async (tx) => {
        const report =
          await tx.maintenanceReport.findFirst({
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

        if (!report) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (
          !canAccessLocation(report.stockLocation, user.role)
        ) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (report.status !== "REPORTED") {
          throw new Error("INVALID_REPORT_STATUS");
        }

        const remainingQuantity =
          report.quantity - report.restoredQuantity;

        if (
          !Number.isSafeInteger(remainingQuantity) ||
          remainingQuantity <= 0
        ) {
          throw new Error("NO_REMAINING_QUANTITY");
        }

        const location = report.stockLocation;

        if (location.damagedQuantity < remainingQuantity) {
          throw new Error("DAMAGED_STOCK_INVALID");
        }

        const result = await applyAssetStockChange(tx, {
          assetId: report.assetId,
          roomId: location.roomId,
          changes: {
            damagedQuantity: -remainingQuantity,
            maintenanceQuantity: remainingQuantity,
          },
        });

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
            action:
              `Memulai proses perbaikan untuk ${remainingQuantity} unit barang`,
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
              stockLocationId: location.id,
            },
            newValues: {
              status: "IN_PROGRESS",
              quantity: report.quantity,
              restoredQuantity: report.restoredQuantity,
              maintenanceQuantity: remainingQuantity,
              stockLocationId: location.id,
            },
          },
          tx
        );

        await createAuditLog(
          {
            userId: user.id,
            action: "UPDATE",
            entityType: "ASSET",
            entityId: report.assetId,
            oldValues: result.previousAsset,
            newValues: result.nextAsset,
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
      (
        error.message === "DAMAGED_STOCK_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
    ) {
      redirect(
        `/dashboard/maintenance/${reportId}?error=stock_invalid`
      );
    }

    redirect(
      `/dashboard/maintenance/${reportId}?error=action_failed`
    );
  }

  refreshMaintenancePages(reportId);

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

  const action = getString(formData, "action");
  const notes = getString(formData, "notes");
  const vendorId = getString(formData, "vendorId");
  const costValue = getString(formData, "cost");
  const performedAtValue = getString(formData, "performedAt");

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
        const report =
          await tx.maintenanceReport.findFirst({
            where: {
              id: reportId,
              asset: getAssetScopeWhere(user.role),
            },
            select: {
              id: true,
              reportCode: true,
              status: true,
              stockLocation: {
                select: {
                  roomId: true,
                  room: {
                    select: {
                      managementUnit: true,
                    },
                  },
                },
              },
            },
          });

        if (
          !report ||
          !canAccessLocation(report.stockLocation, user.role)
        ) {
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
 * maintenanceQuantity -> availableQuantity
 *
 * Perubahan dilakukan pada lokasi asal laporan.
 */
export async function completeMaintenance(reportId: string) {
  const user = await requireAssetUser();

  try {
    await prisma.$transaction(
      async (tx) => {
        const report =
          await tx.maintenanceReport.findFirst({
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

        if (!report) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (
          !canAccessLocation(report.stockLocation, user.role)
        ) {
          throw new Error("REPORT_NOT_FOUND");
        }

        if (report.status !== "IN_PROGRESS") {
          throw new Error("INVALID_REPORT_STATUS");
        }

        const remainingQuantity =
          report.quantity - report.restoredQuantity;

        if (
          !Number.isSafeInteger(remainingQuantity) ||
          remainingQuantity <= 0
        ) {
          throw new Error("NO_REMAINING_QUANTITY");
        }

        const location = report.stockLocation;

        if (
          location.maintenanceQuantity < remainingQuantity
        ) {
          throw new Error("MAINTENANCE_STOCK_INVALID");
        }

        const completedAt = new Date();

        // Ubah stok pada lokasi yang sama dengan laporan.
        const result = await applyAssetStockChange(tx, {
          assetId: report.assetId,
          roomId: location.roomId,
          changes: {
            maintenanceQuantity: -remainingQuantity,
            availableQuantity: remainingQuantity,
          },
        });

        // Periksa laporan lain yang masih aktif.
        const remainingReports =
          await tx.maintenanceReport.findMany({
            where: {
              assetId: report.assetId,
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
            : "GOOD";

        const updatedCondition = await tx.asset.updateMany({
          where: {
            id: report.assetId,
          },
          data: {
            condition: nextCondition,
          },
        });

        if (updatedCondition.count !== 1) {
          throw new Error("ASSET_UPDATE_FAILED");
        }

        // Selesaikan laporan.
        const updatedReport =
          await tx.maintenanceReport.updateMany({
            where: {
              id: report.id,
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
              stockLocationId: location.id,
            },
            newValues: {
              status: "COMPLETED",
              quantity: report.quantity,
              restoredQuantity: report.quantity,
              completedQuantity: remainingQuantity,
              completedAt,
              stockLocationId: location.id,
            },
          },
          tx
        );

        await createAuditLog(
          {
            userId: user.id,
            action: "UPDATE",
            entityType: "ASSET",
            entityId: report.assetId,
            oldValues: {
              ...result.previousAsset,
              condition: report.asset.condition,
            },
            newValues: {
              ...result.nextAsset,
              condition: nextCondition,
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
      (
        error.message === "MAINTENANCE_STOCK_INVALID" ||
        error.message === "STOCK_LOCATION_BALANCE_INVALID" ||
        error.message === "STOCK_LOCATION_UPDATE_FAILED" ||
        error.message === "ASSET_STOCK_UPDATE_FAILED"
      )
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

  refreshMaintenancePages(reportId);

  redirect(
    `/dashboard/maintenance/${reportId}?success=completed`
  );
}

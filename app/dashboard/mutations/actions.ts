
"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import {
  requireAssetUser,
  getManagedUnit,
  getAssetScopeWhere,
  type AppUserRole,
} from "@/src/lib/asset-access";
import { transferAssetStock } from "@/src/lib/asset-stock";

type MutationItemInput = {
  assetId: string;
  fromRoomId: string | null;
  toRoomId: string;
  quantity: number;
  notes?: string;
};

type MutationActionResult = {
  success: boolean;
  message: string;
  mutationId?: string;
};

type MutationAsset = {
  id: string;
  assetCode: string;
  name: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
};

const MUTATION_PATH = "/dashboard/mutations";

function isWakasek(role: AppUserRole) {
  return role === "WAKASEK_SARPRAS";
}

function getErrorMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return "Terjadi kesalahan. Silakan coba kembali.";
  }

  const messages: Record<string, string> = {
    MUTATION_NOT_FOUND:
      "Data mutasi tidak ditemukan.",

    MUTATION_ALREADY_PROCESSED:
      "Permintaan mutasi sudah diproses.",

    MUTATION_NOT_APPROVED:
      "Mutasi harus disetujui sebelum dapat diselesaikan.",

    MUTATION_ITEMS_INVALID:
      "Data barang mutasi tidak valid.",

    ASSET_NOT_FOUND:
      "Aset tidak ditemukan.",

    ASSET_ACCESS_DENIED:
      "Kamu tidak memiliki akses ke aset tersebut.",

    SOURCE_LOCATION_INVALID:
      "Lokasi asal stok tidak valid.",

    DESTINATION_ROOM_INVALID:
      "Ruang tujuan tidak valid atau tidak aktif.",

    SOURCE_DESTINATION_SAME:
      "Lokasi asal dan tujuan tidak boleh sama.",

    STOCK_INSUFFICIENT:
      "Stok tersedia di lokasi asal tidak mencukupi.",

    STOCK_LOCATION_BALANCE_INVALID:
      "Saldo stok lokasi tidak konsisten. Periksa data stok terlebih dahulu.",

    STOCK_BALANCE_INVALID:
      "Saldo stok aset tidak konsisten.",

    STOCK_LOCATION_INVALID:
      "Lokasi stok tidak valid.",

    STOCK_CHANGE_INVALID:
      "Perubahan stok tidak valid.",

    STOCK_LOCATION_UPDATE_FAILED:
      "Gagal memperbarui stok lokasi. Silakan coba kembali.",

    INDIVIDUAL_QUANTITY_INVALID:
      "Aset individual hanya dapat dimutasi sebanyak satu unit.",

    INDIVIDUAL_PLACEMENT_INVALID:
      "Riwayat penempatan aset individual tidak konsisten. Periksa lokasi aset terlebih dahulu.",

    ROLE_ACCESS_DENIED:
      "Kamu tidak memiliki izin untuk melakukan tindakan ini.",
  };

  return (
    messages[error.message] ??
    "Terjadi kesalahan saat memproses mutasi. Silakan coba kembali."
  );
}

// =====================================================
// PARSE ITEM MUTASI
// =====================================================

function parseMutationItems(
  raw: FormDataEntryValue | null,
): MutationItemInput[] {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("MUTATION_ITEMS_INVALID");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("MUTATION_ITEMS_INVALID");
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("MUTATION_ITEMS_INVALID");
  }

  const items: MutationItemInput[] = parsed.map((item) => {
    if (!item || typeof item !== "object") {
      throw new Error("MUTATION_ITEMS_INVALID");
    }

    const value = item as Record<string, unknown>;

    const assetId =
      typeof value.assetId === "string"
        ? value.assetId.trim()
        : "";

    const fromRoomId =
      value.fromRoomId === null
        ? null
        : typeof value.fromRoomId === "string"
          ? value.fromRoomId.trim()
          : "";

    const toRoomId =
      typeof value.toRoomId === "string"
        ? value.toRoomId.trim()
        : "";

    const quantity = Number(value.quantity);

    const notes =
      typeof value.notes === "string"
        ? value.notes.trim()
        : "";

    if (
      !assetId ||
      fromRoomId === "" ||
      !toRoomId ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    ) {
      throw new Error("MUTATION_ITEMS_INVALID");
    }

    return {
      assetId,
      fromRoomId,
      toRoomId,
      quantity,
      notes: notes || undefined,
    };
  });

  // Satu aset dari satu lokasi asal hanya boleh
  // dimasukkan satu kali dalam satu permintaan.
  const uniqueKeys = new Set<string>();

  for (const item of items) {
    const key = `${item.assetId}:${item.fromRoomId ?? "UNASSIGNED"}`;

    if (uniqueKeys.has(key)) {
      throw new Error("MUTATION_ITEMS_INVALID");
    }

    uniqueKeys.add(key);
  }

  return items;
}

// =====================================================
// VALIDASI AKSES ASET DI DALAM TRANSAKSI
// =====================================================

async function validateAssetAccessInTransaction(
  tx: Prisma.TransactionClient,
  assetId: string,
  role: AppUserRole,
): Promise<MutationAsset> {
  const asset = await tx.asset.findFirst({
    where: {
      id: assetId,
      ...getAssetScopeWhere(role),
    },
    select: {
      id: true,
      assetCode: true,
      name: true,
      trackingType: true,
    },
  });

  if (!asset) {
    const exists = await tx.asset.findUnique({
      where: { id: assetId },
      select: { id: true },
    });

    if (!exists) {
      throw new Error("ASSET_NOT_FOUND");
    }

    throw new Error("ASSET_ACCESS_DENIED");
  }

  return asset as MutationAsset;
}

// =====================================================
// VALIDASI RUANG TUJUAN
// =====================================================

async function validateRoomAccessInTransaction(
  tx: Prisma.TransactionClient,
  roomId: string,
  role: AppUserRole,
) {
  const room = await tx.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      buildingId: true,
      name: true,
      code: true,
      status: true,
      managementUnit: true,
    },
  });

  if (!room || room.status !== "ACTIVE") {
    throw new Error("DESTINATION_ROOM_INVALID");
  }

  const managedUnit = getManagedUnit(role);

  if (
    managedUnit &&
    room.managementUnit !== managedUnit
  ) {
    throw new Error("ROLE_ACCESS_DENIED");
  }

  return room;
}

// =====================================================
// VALIDASI LOKASI SUMBER
// =====================================================

async function validateMutationSource(
  tx: Prisma.TransactionClient,
  input: MutationItemInput,
  role: AppUserRole,
) {
  if (input.fromRoomId === null && !isWakasek(role)) {
    throw new Error("SOURCE_LOCATION_INVALID");
  }

  if (input.fromRoomId !== null) {
    const sourceRoom = await tx.room.findUnique({
      where: { id: input.fromRoomId },
      select: {
        id: true,
        managementUnit: true,
      },
    });

    if (!sourceRoom) {
      throw new Error("SOURCE_LOCATION_INVALID");
    }

    const managedUnit = getManagedUnit(role);

    if (
      managedUnit &&
      sourceRoom.managementUnit !== managedUnit
    ) {
      throw new Error("ROLE_ACCESS_DENIED");
    }
  }

  const locationKey =
    input.fromRoomId ?? "UNASSIGNED";

  const location = await tx.assetStockLocation.findUnique({
    where: {
      assetId_locationKey: {
        assetId: input.assetId,
        locationKey,
      },
    },
    select: {
      id: true,
      assetId: true,
      roomId: true,
      locationKey: true,
      availableQuantity: true,
    },
  });

  if (
    !location ||
    location.assetId !== input.assetId ||
    location.roomId !== input.fromRoomId ||
    location.locationKey !== locationKey
  ) {
    throw new Error("SOURCE_LOCATION_INVALID");
  }

  if (location.availableQuantity < input.quantity) {
    throw new Error("STOCK_INSUFFICIENT");
  }

  return location;
}

// =====================================================
// VALIDASI PENEMPATAN ASET INDIVIDUAL
// =====================================================

async function validateIndividualPlacement(
  tx: Prisma.TransactionClient,
  assetId: string,
  fromRoomId: string | null,
) {
  const activePlacements = await tx.assetPlacement.findMany({
    where: {
      assetId,
      endDate: null,
    },
    select: {
      id: true,
      roomId: true,
    },
  });

  // Aset individual yang berada di UNASSIGNED
  // tidak boleh mempunyai penempatan aktif.
  if (fromRoomId === null) {
    if (activePlacements.length !== 0) {
      throw new Error("INDIVIDUAL_PLACEMENT_INVALID");
    }

    return;
  }

  // Aset individual yang berada di ruangan
  // harus mempunyai tepat satu penempatan aktif.
  if (
    activePlacements.length !== 1 ||
    activePlacements[0].roomId !== fromRoomId
  ) {
    throw new Error("INDIVIDUAL_PLACEMENT_INVALID");
  }
}

// =====================================================
// CREATE MUTATION
// =====================================================

/**
 * Membuat permintaan mutasi.
 *
 * Stok belum berpindah pada tahap ini.
 */
export async function createMutation(
  formData: FormData,
): Promise<MutationActionResult> {
  const user = await requireAssetUser();

  try {
    const mutationDateValue = String(
      formData.get("mutationDate") ?? "",
    );

    const reason = String(
      formData.get("reason") ?? "",
    ).trim();

    const notes = String(
      formData.get("notes") ?? "",
    ).trim();

    const items = parseMutationItems(
      formData.get("items"),
    );

    const mutationDate = mutationDateValue
      ? new Date(`${mutationDateValue}T00:00:00`)
      : new Date();

    if (
      !Number.isFinite(mutationDate.getTime()) ||
      !reason
    ) {
      throw new Error("MUTATION_ITEMS_INVALID");
    }

    const mutationCode = `MUT-${Date.now()}-${randomUUID()
      .slice(0, 6)
      .toUpperCase()}`;

    const mutation = await prisma.$transaction(
      async (tx) => {
        for (const item of items) {
          if (item.fromRoomId === item.toRoomId) {
            throw new Error("SOURCE_DESTINATION_SAME");
          }

          const asset = await validateAssetAccessInTransaction(
            tx,
            item.assetId,
            user.role,
          );

          if (
            asset.trackingType === "INDIVIDUAL" &&
            item.quantity !== 1
          ) {
            throw new Error(
              "INDIVIDUAL_QUANTITY_INVALID",
            );
          }

          await validateRoomAccessInTransaction(
            tx,
            item.toRoomId,
            user.role,
          );

          await validateMutationSource(
            tx,
            item,
            user.role,
          );
        }

        const created = await tx.mutation.create({
          data: {
            mutationCode,
            mutationDate,
            reason,
            notes: notes || null,
            requestedBy: user.id,
            status: "PENDING",
            items: {
              create: items.map((item) => ({
                assetId: item.assetId,
                fromRoomId: item.fromRoomId,
                toRoomId: item.toRoomId,
                quantity: item.quantity,
                notes: item.notes ?? null,
              })),
            },
          },
          select: {
            id: true,
            mutationCode: true,
            status: true,
            reason: true,
            mutationDate: true,
          },
        });

        await createAuditLog(
          {
            userId: user.id,
            action: "CREATE",
            entityType: "MUTATION",
            entityId: created.id,
            newValues: {
              mutationCode: created.mutationCode,
              status: created.status,
              reason: created.reason,
              mutationDate: created.mutationDate,
              items,
            },
          },
          tx,
        );

        return created;
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    revalidatePath(MUTATION_PATH);

    return {
      success: true,
      message: `Permintaan ${mutation.mutationCode} berhasil dibuat.`,
      mutationId: mutation.id,
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error),
    };
  }
}

// =====================================================
// APPROVE MUTATION
// =====================================================

/**
 * Menyetujui permintaan mutasi.
 *
 * Hanya WAKASEK_SARPRAS.
 * Tidak mengubah saldo stok.
 */
export async function approveMutation(
  mutationId: string,
): Promise<MutationActionResult> {
  const user = await requireAssetUser();

  if (!isWakasek(user.role)) {
    return {
      success: false,
      message:
        "Hanya WAKASEK yang dapat menyetujui mutasi.",
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const mutation = await tx.mutation.findUnique({
          where: { id: mutationId },
          select: {
            id: true,
            mutationCode: true,
            status: true,
          },
        });

        if (!mutation) {
          throw new Error("MUTATION_NOT_FOUND");
        }

        if (mutation.status !== "PENDING") {
          throw new Error("MUTATION_ALREADY_PROCESSED");
        }

        const updated = await tx.mutation.updateMany({
          where: {
            id: mutation.id,
            status: "PENDING",
          },
          data: {
            status: "APPROVED",
            approvedBy: user.id,
          },
        });

        if (updated.count !== 1) {
          throw new Error("MUTATION_ALREADY_PROCESSED");
        }

        await createAuditLog(
          {
            userId: user.id,
            action: "APPROVE",
            entityType: "MUTATION",
            entityId: mutation.id,
            oldValues: {
              status: "PENDING",
            },
            newValues: {
              status: "APPROVED",
              approvedBy: user.id,
            },
          },
          tx,
        );
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    revalidatePath(MUTATION_PATH);
    revalidatePath(`${MUTATION_PATH}/${mutationId}`);

    return {
      success: true,
      message: "Permintaan mutasi berhasil disetujui.",
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error),
    };
  }
}

// =====================================================
// REJECT MUTATION
// =====================================================

/**
 * Menolak permintaan mutasi.
 *
 * Hanya WAKASEK_SARPRAS.
 */
export async function rejectMutation(
  mutationId: string,
  rejectionNotes: string,
): Promise<MutationActionResult> {
  const user = await requireAssetUser();

  if (!isWakasek(user.role)) {
    return {
      success: false,
      message:
        "Hanya WAKASEK yang dapat menolak mutasi.",
    };
  }

  try {
    const notes =
      typeof rejectionNotes === "string"
        ? rejectionNotes.trim()
        : "";

    if (!notes) {
      return {
        success: false,
        message: "Alasan penolakan wajib diisi.",
      };
    }

    await prisma.$transaction(
      async (tx) => {
        const mutation = await tx.mutation.findUnique({
          where: { id: mutationId },
          select: {
            id: true,
            status: true,
            notes: true,
          },
        });

        if (!mutation) {
          throw new Error("MUTATION_NOT_FOUND");
        }

        if (mutation.status !== "PENDING") {
          throw new Error("MUTATION_ALREADY_PROCESSED");
        }

        const updated = await tx.mutation.updateMany({
          where: {
            id: mutation.id,
            status: "PENDING",
          },
          data: {
            status: "REJECTED",
            approvedBy: user.id,
            notes: mutation.notes
              ? `${mutation.notes}\n\nAlasan penolakan: ${notes}`
              : `Alasan penolakan: ${notes}`,
          },
        });

        if (updated.count !== 1) {
          throw new Error("MUTATION_ALREADY_PROCESSED");
        }

        await createAuditLog(
          {
            userId: user.id,
            action: "REJECT",
            entityType: "MUTATION",
            entityId: mutation.id,
            oldValues: {
              status: "PENDING",
            },
            newValues: {
              status: "REJECTED",
              rejectionNotes: notes,
              approvedBy: user.id,
            },
          },
          tx,
        );
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    revalidatePath(MUTATION_PATH);
    revalidatePath(`${MUTATION_PATH}/${mutationId}`);

    return {
      success: true,
      message: "Permintaan mutasi berhasil ditolak.",
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error),
    };
  }
}

// =====================================================
// COMPLETE MUTATION
// =====================================================

/**
 * Menyelesaikan mutasi yang telah disetujui.
 *
 * Stok dipindahkan dari lokasi asal ke tujuan
 * tanpa mengubah agregat stok pada Asset.
 *
 * Seluruh perubahan dilakukan dalam satu transaksi.
 */
export async function completeMutation(
  mutationId: string,
): Promise<MutationActionResult> {
  const user = await requireAssetUser();

  if (!isWakasek(user.role)) {
    return {
      success: false,
      message:
        "Hanya WAKASEK yang dapat menyelesaikan mutasi.",
    };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const mutation = await tx.mutation.findUnique({
          where: { id: mutationId },
          include: {
            items: {
              include: {
                asset: {
                  select: {
                    id: true,
                    assetCode: true,
                    name: true,
                    trackingType: true,
                  },
                },
              },
            },
          },
        });

        if (!mutation) {
          throw new Error("MUTATION_NOT_FOUND");
        }

        if (mutation.status !== "APPROVED") {
          throw new Error("MUTATION_NOT_APPROVED");
        }

        if (mutation.items.length === 0) {
          throw new Error("MUTATION_ITEMS_INVALID");
        }

        const completedItems: Array<Record<string, unknown>> = [];

        for (const item of mutation.items) {
          if (!item.toRoomId) {
            throw new Error("DESTINATION_ROOM_INVALID");
          }

          if (item.fromRoomId === item.toRoomId) {
            throw new Error("SOURCE_DESTINATION_SAME");
          }

          if (
            item.quantity < 1 ||
            !Number.isSafeInteger(item.quantity)
          ) {
            throw new Error("MUTATION_ITEMS_INVALID");
          }

          const asset = await validateAssetAccessInTransaction(
            tx,
            item.assetId,
            user.role,
          );

          if (
            asset.trackingType === "INDIVIDUAL" &&
            item.quantity !== 1
          ) {
            throw new Error(
              "INDIVIDUAL_QUANTITY_INVALID",
            );
          }

          const destination =
            await validateRoomAccessInTransaction(
              tx,
              item.toRoomId,
              user.role,
            );

          // Periksa ulang sumber ketika mutasi diselesaikan.
          // Ruang sumber boleh tidak aktif karena stok tetap
          // harus bisa dipindahkan keluar dari ruang tersebut.
          const source = await validateMutationSource(
            tx,
            {
              assetId: item.assetId,
              fromRoomId: item.fromRoomId,
              toRoomId: item.toRoomId,
              quantity: item.quantity,
              notes: item.notes ?? undefined,
            },
            user.role,
          );

          if (asset.trackingType === "INDIVIDUAL") {
            await validateIndividualPlacement(
              tx,
              item.assetId,
              item.fromRoomId,
            );
          }

          // Pindahkan stok antar lokasi.
          // Agregat stok Asset tidak berubah.
          const stockTransfer = await transferAssetStock(
            tx,
            {
              assetId: item.assetId,
              fromRoomId: item.fromRoomId,
              toRoomId: destination.id,
              quantity: item.quantity,
            },
          );

          // Riwayat AssetPlacement hanya digunakan
          // untuk aset INDIVIDUAL.
          if (asset.trackingType === "INDIVIDUAL") {
            const now = new Date();

            if (item.fromRoomId !== null) {
              const closed = await tx.assetPlacement.updateMany({
                where: {
                  assetId: item.assetId,
                  roomId: item.fromRoomId,
                  endDate: null,
                },
                data: {
                  endDate: now,
                },
              });

              if (closed.count !== 1) {
                throw new Error(
                  "INDIVIDUAL_PLACEMENT_INVALID",
                );
              }
            }

            await tx.assetPlacement.create({
              data: {
                assetId: item.assetId,
                roomId: destination.id,
                assignedBy: user.id,
                startDate: now,
                notes: `Mutasi ${mutation.mutationCode}`,
              },
            });
          }

          completedItems.push({
            assetId: item.assetId,
            assetCode: item.asset.assetCode,
            assetName: item.asset.name,
            quantity: item.quantity,
            fromRoomId: item.fromRoomId,
            toRoomId: destination.id,
            sourceLocationId:
              stockTransfer.sourceLocationId,
            destinationLocationId:
              stockTransfer.destinationLocationId,
            sourceBalanceAfter:
              stockTransfer.nextSource.availableQuantity,
            destinationBalanceAfter:
              stockTransfer.nextDestination.availableQuantity,
          });
        }

        // Perubahan status dilakukan setelah seluruh
        // item berhasil dipindahkan.
        const updated = await tx.mutation.updateMany({
          where: {
            id: mutation.id,
            status: "APPROVED",
          },
          data: {
            status: "COMPLETED",
          },
        });

        if (updated.count !== 1) {
          throw new Error("MUTATION_ALREADY_PROCESSED");
        }

        await createAuditLog(
          {
            userId: user.id,
            action: "COMPLETE",
            entityType: "MUTATION",
            entityId: mutation.id,
            oldValues: {
              status: "APPROVED",
            },
            newValues: {
              status: "COMPLETED",
              items: completedItems,
            },
          },
          tx,
        );
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    revalidatePath(MUTATION_PATH);
    revalidatePath(`${MUTATION_PATH}/${mutationId}`);
    revalidatePath("/dashboard/assets");
    revalidatePath("/dashboard/reports");

    return {
      success: true,
      message:
        "Mutasi berhasil diselesaikan dan stok telah dipindahkan.",
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error),
    };
  }
}

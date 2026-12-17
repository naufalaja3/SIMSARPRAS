
import {
  getJakartaTodayString,
  parseJakartaDate,
} from "@/src/lib/business-date";

import {
  getAssetScopeWhere,
  type AppUserRole,
} from "@/src/lib/asset-access";

import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

type UpdateOverdueResult = {
  updated: number;
};

/**
 * Membuat scope transaksi berdasarkan role.
 *
 * WAKASEK_SARPRAS:
 * - Seluruh transaksi.
 *
 * KEPALA_LAB:
 * - Hanya transaksi yang seluruh barangnya
 *   berada di unit LABORATORIUM.
 *
 * KEPALA_TU:
 * - Hanya transaksi yang seluruh barangnya
 *   berada di unit TU.
 *
 * Transaksi campuran tidak diproses oleh Kepala Lab
 * maupun Kepala TU.
 */
function getOverdueBorrowingScope(role: AppUserRole) {
  const assetScope = getAssetScopeWhere(role);

  if (Object.keys(assetScope).length === 0) {
    return {};
  }

  return {
    items: {
      some: {
        asset: {
          is: assetScope,
        },
      },
      every: {
        asset: {
          is: assetScope,
        },
      },
    },
  };
}

export async function updateOverdueBorrowings(
  userId: string,
  role: AppUserRole,
): Promise<UpdateOverdueResult> {
  const today = getJakartaTodayString();
  const todayStart = parseJakartaDate(today);

  if (!todayStart) {
    throw new Error("INVALID_JAKARTA_DATE");
  }

  const scopeWhere = getOverdueBorrowingScope(role);

  return prisma.$transaction(
    async (tx) => {
      const overdueCandidates = await tx.borrowing.findMany({
        where: {
          status: "BORROWED",
          expectedReturnDate: {
            lt: todayStart,
          },
          ...scopeWhere,
        },
        select: {
          id: true,
          borrowingCode: true,
          borrowerName: true,
          expectedReturnDate: true,
        },
      });

      let updated = 0;

      for (const borrowing of overdueCandidates) {
        const result = await tx.borrowing.updateMany({
          where: {
            id: borrowing.id,
            status: "BORROWED",
            expectedReturnDate: {
              lt: todayStart,
            },
            ...scopeWhere,
          },
          data: {
            status: "OVERDUE",
          },
        });

        if (result.count !== 1) {
          continue;
        }

        await createAuditLog(
          {
            userId,
            action: "UPDATE",
            entityType: "BORROWING",
            entityId: borrowing.id,
            oldValues: {
              borrowingCode: borrowing.borrowingCode,
              borrowerName: borrowing.borrowerName,
              status: "BORROWED",
              expectedReturnDate: borrowing.expectedReturnDate,
            },
            newValues: {
              borrowingCode: borrowing.borrowingCode,
              borrowerName: borrowing.borrowerName,
              status: "OVERDUE",
              expectedReturnDate: borrowing.expectedReturnDate,
              source: "AUTOMATIC_DUE_DATE_CHECK",
            },
          },
          tx,
        );

        updated++;
      }

      return {
        updated,
      };
    },
    {
      isolationLevel: "Serializable",
    },
  );
}

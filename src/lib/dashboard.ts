import { connection } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  AssetStatus,
  MaintenanceStatus,
  BorrowingStatus,
  RoomStatus,
} from "@/src/generated/prisma/client";

export async function getDashboardStats() {
  // Menandai bahwa proses ini harus berjalan saat request berlangsung
  await connection();

  const [
    totalAssets,
    totalBuildings,
    totalRooms,
    activeBorrowings,
    activeMaintenance,
  ] = await Promise.all([
    prisma.asset.count({
      where: {
        status: {
          not: AssetStatus.DISPOSED,
        },
      },
    }),

    prisma.building.count(),

    prisma.room.count({
      where: {
        status: RoomStatus.ACTIVE,
      },
    }),

    prisma.borrowing.count({
      where: {
        status: BorrowingStatus.BORROWED,
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        status: {
          in: [
            MaintenanceStatus.REPORTED,
            MaintenanceStatus.IN_PROGRESS,
          ],
        },
      },
    }),
  ]);

  return {
    totalAssets,
    totalBuildings,
    totalRooms,
    activeBorrowings,
    activeMaintenance,
  };
}
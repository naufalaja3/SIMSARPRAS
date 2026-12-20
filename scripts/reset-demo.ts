
import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import { prisma } from "../src/lib/prisma";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum dikonfigurasi di file .env");
  }

  const databaseName = decodeURIComponent(
    new URL(databaseUrl).pathname.slice(1)
  );

  console.log("\n======================================");
  console.log("       SIMSARPRAS DEMO RESET");
  console.log("======================================");
  console.log(`Database tujuan: ${databaseName}`);

  // Hitung data yang akan dipertahankan.
  const [userCount, schoolSettingCount] = await Promise.all([
    prisma.user.count(),
    prisma.schoolSetting.count(),
  ]);

  console.log("\nData yang akan dipertahankan:");
  console.log(`- Akun pengguna: ${userCount}`);
  console.log(`- Pengaturan sekolah: ${schoolSettingCount}`);

  console.log("\nPERINGATAN:");
  console.log("Seluruh data operasional akan dihapus.");
  console.log("Proses ini tidak dapat dibatalkan setelah berhasil.");
  console.log("Pastikan backup database sudah tersedia.\n");

  const rl = readline.createInterface({ input, output });

  try {
    const confirmation = await rl.question(
      'Ketik "RESET-OPERATIONAL-DATA" untuk melanjutkan: '
    );

    if (confirmation !== "RESET-OPERATIONAL-DATA") {
      console.log("\nReset dibatalkan. Tidak ada data yang dihapus.");
      return;
    }
  } finally {
    rl.close();
  }

  console.log("\nMemulai reset data operasional...\n");

  await prisma.$transaction(
    async (tx) => {
      // 1. Hapus tabel anak transaksi terlebih dahulu.
      await tx.maintenanceHistory.deleteMany();
      await tx.borrowingItem.deleteMany();
      await tx.maintenanceReport.deleteMany();
      await tx.mutationItem.deleteMany();
      await tx.disposalItem.deleteMany();
      await tx.procurementItem.deleteMany();

      // 2. Hapus data transaksi utama.
      await tx.borrowing.deleteMany();
      await tx.mutation.deleteMany();
      await tx.disposal.deleteMany();
      await tx.procurement.deleteMany();

      // 3. Hapus riwayat penempatan dan stok lokasi.
      await tx.assetPlacement.deleteMany();
      await tx.assetStockLocation.deleteMany();

      // 4. Hapus inventaris.
      await tx.asset.deleteMany();

      // 5. Hapus ruangan dan gedung.
      await tx.room.deleteMany();
      await tx.building.deleteMany();

      // 6. Hapus kategori dan vendor.
      await tx.category.deleteMany();
      await tx.vendor.deleteMany();

      // 7. Hapus notifikasi dan riwayat aktivitas.
      await tx.notification.deleteMany();
      await tx.auditLog.deleteMany();
    },
    {
      maxWait: 10000,
      timeout: 30000,
    }
  );

  // Pastikan data yang seharusnya dipertahankan tetap ada.
  const [remainingUsers, remainingSchoolSettings] = await Promise.all([
    prisma.user.count(),
    prisma.schoolSetting.count(),
  ]);

  if (
    remainingUsers !== userCount ||
    remainingSchoolSettings !== schoolSettingCount
  ) {
    throw new Error(
      "Pemeriksaan gagal: jumlah akun atau pengaturan sekolah berubah."
    );
  }

  console.log("======================================");
  console.log("RESET BERHASIL!");
  console.log("======================================");
  console.log("Data operasional berhasil dibersihkan.");
  console.log(`Akun pengguna tetap tersedia: ${remainingUsers}`);
  console.log(
    `Pengaturan sekolah tetap tersedia: ${remainingSchoolSettings}`
  );
  console.log("\nDatabase siap digunakan untuk demonstrasi.");
}

main()
  .catch((error) => {
    console.error("\nRESET GAGAL:");
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

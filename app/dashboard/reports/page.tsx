
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  FileBarChart,
  Package,
  ClipboardList,
  Wrench,
  MapPin,
  ArrowUpRight,
  Boxes,
  Building2,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Trash2,
} from "lucide-react";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

// ==========================================
// FORMAT ANGKA
// ==========================================

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

// ==========================================
// LABEL UNIT
// ==========================================

function getUnitLabel(unit: string | null) {
  switch (unit) {
    case "LABORATORIUM":
      return "Laboratorium";
    case "TU":
      return "Tata Usaha";
    default:
      return "Seluruh Unit";
  }
}

// ==========================================
// REPORT CONTENT
// ==========================================

async function ReportsContent() {
  await connection();

  const user = await requireAssetUser();

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  const roomWhere = managedUnit
    ? { managementUnit: managedUnit }
    : {};

  // ========================================
  // BATASAN LOKASI STOK
  // ========================================

  // Kepala unit hanya mendapatkan stock location
  // yang berada di unit pengelolaannya.
  //
  // WAKASEK mendapatkan seluruh lokasi, termasuk
  // lokasi UNASSIGNED (roomId = null).

  const stockLocationWhere = managedUnit
    ? {
        room: {
          is: {
            managementUnit: managedUnit,
          },
        },
      }
    : {};

  // ========================================
  // BATASAN TRANSAKSI PEMINJAMAN
  // ========================================

  // Transaksi hanya dihitung jika seluruh item
  // peminjamannya berasal dari lokasi yang dapat
  // diakses oleh pengguna.
  //
  // Ini mencegah transaksi unit lain ikut terbaca
  // hanya karena menggunakan aset yang sama.

  const borrowingScope = managedUnit
    ? {
        items: {
          some: {
            stockLocation: {
              is: stockLocationWhere,
            },
          },
          every: {
            stockLocation: {
              is: stockLocationWhere,
            },
          },
        },
      }
    : {};

  // ========================================
  // BATASAN DATA PEMELIHARAAN
  // ========================================

  const maintenanceScope = managedUnit
    ? {
        stockLocation: {
          is: stockLocationWhere,
        },
      }
    : {};

  // ========================================
  // AMBIL DATA STATISTIK
  // ========================================

  const [
    totalAssets,
    stockLocations,
    totalRooms,
    totalBuildings,
    activeBorrowings,
    totalBorrowings,
    activeMaintenance,
    completedMaintenance,
  ] = await Promise.all([
    // Jumlah jenis aset yang memiliki stok
    // pada unit yang dapat diakses.
    prisma.asset.count({
      where: assetScope,
    }),

    // Ambil rincian stok berdasarkan lokasi.
    // Jangan gunakan agregat Asset karena satu aset
    // dapat tersebar di beberapa unit.
    prisma.assetStockLocation.findMany({
      where: {
        asset: {
          is: assetScope,
        },
        ...stockLocationWhere,
      },
      select: {
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    }),

    // Ruangan aktif
    prisma.room.count({
      where: {
        ...roomWhere,
        status: "ACTIVE",
      },
    }),

    // Gedung
    prisma.building.count({
      where: managedUnit
        ? {
            rooms: {
              some: roomWhere,
            },
          }
        : {},
    }),

    // Peminjaman aktif
    prisma.borrowing.count({
      where: {
        ...borrowingScope,
        status: {
          in: ["APPROVED", "BORROWED"],
        },
      },
    }),

    // Seluruh transaksi peminjaman
    prisma.borrowing.count({
      where: borrowingScope,
    }),

    // Pemeliharaan belum selesai
    prisma.maintenanceReport.count({
      where: {
        ...maintenanceScope,
        status: {
          in: ["REPORTED", "IN_PROGRESS"],
        },
      },
    }),

    // Pemeliharaan selesai
    prisma.maintenanceReport.count({
      where: {
        ...maintenanceScope,
        status: "COMPLETED",
      },
    }),
  ]);

  // ========================================
  // HITUNG TOTAL STOK DARI STOCK LOCATIONS
  // ========================================

  const stockSummary = stockLocations.reduce(
    (total, location) => {
      total.available += location.availableQuantity;
      total.borrowed += location.borrowedQuantity;
      total.damaged += location.damagedQuantity;
      total.maintenance += location.maintenanceQuantity;
      total.disposed += location.disposedQuantity;

      return total;
    },
    {
      available: 0,
      borrowed: 0,
      damaged: 0,
      maintenance: 0,
      disposed: 0,
    },
  );

  const availableQuantity = stockSummary.available;
  const borrowedQuantity = stockSummary.borrowed;
  const damagedQuantity = stockSummary.damaged;
  const maintenanceQuantity = stockSummary.maintenance;
  const disposedQuantity = stockSummary.disposed;

  const totalQuantity =
    availableQuantity +
    borrowedQuantity +
    damagedQuantity +
    maintenanceQuantity +
    disposedQuantity;

  // ========================================
  // KARTU STATISTIK
  // ========================================

  const statistics = [
    {
      label: "Jenis Inventaris",
      value: totalAssets,
      description: "Jumlah data aset tercatat",
      icon: Package,
      iconColor: "text-blue-600",
      iconBg: "bg-blue-50",
    },
    {
      label: "Total Barang",
      value: totalQuantity,
      description: "Jumlah seluruh unit barang",
      icon: Boxes,
      iconColor: "text-violet-600",
      iconBg: "bg-violet-50",
    },
    {
      label: "Stok Tersedia",
      value: availableQuantity,
      description: "Barang yang dapat digunakan",
      icon: CheckCircle2,
      iconColor: "text-emerald-600",
      iconBg: "bg-emerald-50",
    },
    {
      label: "Stok Rusak",
      value: damagedQuantity,
      description: "Barang dalam kondisi rusak",
      icon: AlertTriangle,
      iconColor: "text-red-600",
      iconBg: "bg-red-50",
    },
  ];

  // ========================================
  // DAFTAR JENIS LAPORAN
  // ========================================

  const reports = [
    {
      title: "Laporan Inventaris",
      description:
        "Lihat daftar aset, kode barang, kategori, jumlah stok, kondisi, dan status inventaris.",
      href: "/dashboard/reports/inventory",
      icon: Package,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      label: "Data Aset",
    },
    {
      title: "Laporan Peminjaman",
      description:
        "Lihat riwayat transaksi peminjaman, identitas peminjam, barang, dan pengembalian.",
      href: "/dashboard/reports/borrowings",
      icon: ClipboardList,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      label: "Transaksi",
    },
    {
      title: "Laporan Kerusakan & Pemeliharaan",
      description:
        "Pantau laporan kerusakan, tingkat keparahan, proses perbaikan, dan biaya pemeliharaan.",
      href: "/dashboard/reports/maintenance",
      icon: Wrench,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      label: "Pemeliharaan",
    },
    {
      title: "Laporan Lokasi Aset",
      description:
        "Lihat persebaran aset berdasarkan gedung, ruangan, dan unit pengelolanya.",
      href: "/dashboard/reports/locations",
      icon: MapPin,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      label: "Lokasi",
    },
    {
      title: "Laporan Penghapusan Aset",
      description:
        "Lihat riwayat aset yang telah dihapus, jumlah barang, alasan penghapusan, petugas, dan tanggal transaksi. Tersedia export Excel dan PDF.",
      href: "/dashboard/reports/disposals",
      icon: Trash2,
      iconBg: "bg-red-50",
      iconColor: "text-red-600",
      label: "Penghapusan",
    },
  ];

  return (
    <div className="space-y-6">
      {/* ======================================
          HEADER
      ====================================== */}

      <section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
              <FileBarChart size={15} />
              <span>SIMSARPRAS / LAPORAN</span>
            </div>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
              Laporan & Rekapitulasi
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Ringkasan dan laporan pengelolaan sarana prasarana sekolah.
            </p>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
            <Building2 size={18} className="text-blue-600" />

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-500">
                Unit Pengelolaan
              </p>
              <p className="text-sm font-bold text-blue-800">
                {getUnitLabel(managedUnit)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================
          STATISTIK UTAMA
      ====================================== */}

      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-800">
            Ringkasan Inventaris
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Statistik berdasarkan hak akses unit pengguna.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statistics.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor}`}
                  >
                    <Icon size={22} />
                  </div>
                </div>

                <p className="mt-4 text-sm font-medium text-slate-500">
                  {item.label}
                </p>

                <h3 className="mt-1 text-3xl font-extrabold text-slate-900">
                  {formatNumber(item.value)}
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ======================================
          RINGKASAN OPERASIONAL
      ====================================== */}

      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-800">
            Ringkasan Operasional
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Kondisi aktivitas inventaris saat ini.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ClipboardList size={20} />
              </div>
              <p className="text-sm font-semibold text-slate-600">
                Peminjaman Aktif
              </p>
            </div>
            <p className="mt-4 text-2xl font-extrabold text-slate-900">
              {formatNumber(activeBorrowings)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Transaksi belum selesai
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wrench size={20} />
              </div>
              <p className="text-sm font-semibold text-slate-600">
                Pemeliharaan Aktif
              </p>
            </div>
            <p className="mt-4 text-2xl font-extrabold text-slate-900">
              {formatNumber(activeMaintenance)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Laporan belum selesai
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Building2 size={20} />
              </div>
              <p className="text-sm font-semibold text-slate-600">
                Gedung & Ruangan
              </p>
            </div>
            <p className="mt-4 text-2xl font-extrabold text-slate-900">
              {formatNumber(totalBuildings)} / {formatNumber(totalRooms)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Gedung dan ruangan aktif
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <FileSpreadsheet size={20} />
              </div>
              <p className="text-sm font-semibold text-slate-600">
                Transaksi Peminjaman
              </p>
            </div>
            <p className="mt-4 text-2xl font-extrabold text-slate-900">
              {formatNumber(totalBorrowings)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Seluruh riwayat transaksi
            </p>
          </div>
        </div>
      </section>

      {/* ======================================
          RINGKASAN STOK
      ====================================== */}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Boxes size={21} />
          </div>

          <div>
            <h2 className="text-base font-bold text-slate-800">
              Distribusi Stok Barang
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Rincian jumlah barang berdasarkan status stok.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: "Tersedia",
              value: availableQuantity,
              color: "text-emerald-700",
              bg: "bg-emerald-50",
            },
            {
              label: "Rusak",
              value: damagedQuantity,
              color: "text-red-700",
              bg: "bg-red-50",
            },
            {
              label: "Pemeliharaan",
              value: maintenanceQuantity,
              color: "text-amber-700",
              bg: "bg-amber-50",
            },
            {
              label: "Dihapus",
              value: disposedQuantity,
              color: "text-slate-700",
              bg: "bg-slate-100",
            },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-xl p-4 ${item.bg}`}
            >
              <p className={`text-xs font-semibold ${item.color}`}>
                {item.label}
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatNumber(item.value)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Total jumlah barang tercatat
          </p>
          <p className="text-sm font-bold text-slate-800">
            {formatNumber(totalQuantity)} unit
          </p>
        </div>
      </section>

      {/* ======================================
          PILIHAN LAPORAN
      ====================================== */}

      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-800">
            Jenis Laporan
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilih laporan untuk melihat data lebih terperinci.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((report) => {
            const Icon = report.icon;

            return (
              <Link
                key={report.href}
                href={report.href}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${report.iconBg} ${report.iconColor}`}
                  >
                    <Icon size={23} />
                  </div>

                  <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-500">
                    {report.label}
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-800 transition-colors group-hover:text-blue-700">
                      {report.title}
                    </h3>

                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      {report.description}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-lg p-2 text-slate-400 transition-all group-hover:bg-blue-50 group-hover:text-blue-600">
                    <ArrowUpRight size={20} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ======================================
          INFORMASI
      ====================================== */}

      <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
        <div className="flex items-start gap-3">
          <FileBarChart
            size={21}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <div>
            <h3 className="text-sm font-bold text-blue-900">
              Informasi Laporan
            </h3>
            <p className="mt-1 text-xs leading-5 text-blue-800/80">
              Data laporan ditampilkan sesuai unit pengelolaan dan
              hak akses akun. Pengguna Wakasek Sarpras dapat melihat
              seluruh unit, sedangkan Kepala Laboratorium dan Kepala
              TU hanya dapat melihat aset pada unit masing-masing.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

// ==========================================
// SKELETON
// ==========================================

function ReportsSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-3">
        <div className="h-3 w-32 rounded bg-slate-200" />
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      <div className="h-52 rounded-2xl border border-slate-200 bg-white" />

      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-44 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

// ==========================================
// MAIN PAGE
// ==========================================

export default function ReportsPage() {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsContent />
    </Suspense>
  );
}

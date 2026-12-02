
import { Suspense } from "react";
import {
  Package,
  Building2,
  ClipboardList,
  Wrench,
} from "lucide-react";
import { getDashboardStats } from "@/src/lib/dashboard";

// Komponen untuk mengambil data statistik dari database
async function DashboardStats() {
  const stats = await getDashboardStats();

  const cards = [
    {
      label: "Total Inventaris",
      value: stats.totalAssets,
      description: "Seluruh aset yang masih tercatat",
      icon: Package,
    },
    {
      label: "Gedung & Ruangan",
      value: `${stats.totalBuildings} / ${stats.totalRooms}`,
      description: "Total gedung dan ruangan aktif",
      icon: Building2,
    },
    {
      label: "Peminjaman Aktif",
      value: stats.activeBorrowings,
      description: "Barang sedang dipinjam",
      icon: ClipboardList,
    },
    {
      label: "Pemeliharaan",
      value: stats.activeMaintenance,
      description: "Laporan belum selesai",
      icon: Wrench,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Dashboard */}
      <div>
        <p className="text-sm font-medium text-blue-700">
          OVERVIEW
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Ringkasan informasi sarana dan prasarana sekolah.
        </p>
      </div>

      {/* Kartu Statistik */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                  <Icon size={23} />
                </div>

                <span className="text-xs text-slate-400">
                  SIMSARPRAS
                </span>
              </div>

              <h2 className="mt-5 text-3xl font-bold text-slate-900">
                {card.value}
              </h2>

              <p className="mt-1 font-medium text-slate-700">
                {card.label}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {card.description}
              </p>
            </div>
          );
        })}
      </section>

      {/* Informasi Sistem */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800">
          Selamat Datang di SIMSARPRAS
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Sistem ini digunakan untuk mengelola inventaris,
          peminjaman, pemeliharaan, mutasi, pengadaan,
          dan penghapusan sarana prasarana sekolah.
        </p>
      </section>
    </div>
  );
}

// Halaman utama dengan Suspense
export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-44 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        </div>
      }
    >
      <DashboardStats />
    </Suspense>
  );
}

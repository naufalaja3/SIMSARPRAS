
import { Suspense } from "react";
import Link from "next/link";
import {
  Package,
  Building2,
  ClipboardList,
  Wrench,
  School,
  ArrowUpRight,
  Activity,
  History,
} from "lucide-react";

import {
  getDashboardStats,
  getRecentActivities,
} from "@/src/lib/dashboard";

// ==========================================
// LABEL AKTIVITAS
// ==========================================

const actionStyles: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-blue-50 text-blue-700",
  ACTIVATE: "bg-emerald-50 text-emerald-700",
  DEACTIVATE: "bg-amber-50 text-amber-700",
  DELETE: "bg-red-50 text-red-700",
};

const actionLabels: Record<string, string> = {
  CREATE: "Membuat",
  UPDATE: "Memperbarui",
  ACTIVATE: "Mengaktifkan",
  DEACTIVATE: "Menonaktifkan",
  DELETE: "Menghapus",
};

const entityLabels: Record<string, string> = {
  USER: "Pengguna",
  CATEGORY: "Kategori",
  ASSET: "Aset",
  BUILDING: "Gedung",
  ROOM: "Ruangan",
};

// ==========================================
// DASHBOARD CONTENT
// ==========================================

async function DashboardStats() {
  const [stats, recentActivities] = await Promise.all([
    getDashboardStats(),
    getRecentActivities(),
  ]);

  // Statistik utama
  const cards = [
    {
      label: "Total Inventaris",
      value: stats.totalAssets,
      description: "Seluruh aset yang masih tercatat",
      icon: Package,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      accent: "bg-blue-600",
    },
    {
      label: "Gedung & Ruangan",
      value: `${stats.totalBuildings} / ${stats.totalRooms}`,
      description: "Total gedung dan ruangan aktif",
      icon: Building2,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      accent: "bg-violet-600",
    },
    {
      label: "Peminjaman Aktif",
      value: stats.activeBorrowings,
      description: "Barang sedang dipinjam",
      icon: ClipboardList,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      accent: "bg-amber-500",
    },
    {
      label: "Pemeliharaan",
      value: stats.activeMaintenance,
      description: "Laporan belum selesai",
      icon: Wrench,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      accent: "bg-emerald-600",
    },
  ];

  // Data kondisi inventaris
  const conditionData = [
    {
      label: "Baik",
      value: stats.assetConditions.good,
      color: "bg-emerald-500",
      textColor: "text-emerald-700",
      lightColor: "bg-emerald-50",
    },
    {
      label: "Rusak Ringan",
      value: stats.assetConditions.minorDamage,
      color: "bg-amber-500",
      textColor: "text-amber-700",
      lightColor: "bg-amber-50",
    },
    {
      label: "Rusak Berat",
      value: stats.assetConditions.majorDamage,
      color: "bg-red-500",
      textColor: "text-red-700",
      lightColor: "bg-red-50",
    },
  ];

  const conditionTotal = conditionData.reduce(
    (total, item) => total + item.value,
    0
  );

  return (
    <div className="space-y-6">

      {/* ======================================
          STATISTIK UTAMA
      ====================================== */}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Ringkasan Data
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Informasi utama SIMSARPRAS
            </p>
          </div>

          <span className="rounded-lg bg-slate-200/70 px-3 py-1.5 text-[10px] font-bold tracking-wide text-slate-600">
            STATISTIK
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;

            const displayValue =
              typeof card.value === "number"
                ? card.value.toLocaleString("id-ID")
                : card.value;

            return (
              <div
                key={card.label}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-slate-200/60"
              >
                <div
                  className={`absolute left-0 top-0 h-1 w-full ${card.accent}`}
                />

                <div className="flex items-start justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg} ${card.iconColor}`}
                  >
                    <Icon size={22} strokeWidth={2} />
                  </div>

                  <div className="rounded-lg p-1.5 text-slate-300 transition-colors group-hover:bg-slate-50 group-hover:text-slate-500">
                    <ArrowUpRight size={18} />
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-sm font-medium text-slate-500">
                    {card.label}
                  </p>

                  <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    {displayValue}
                  </h3>

                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    {card.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ======================================
          GRAFIK DAN AKTIVITAS
      ====================================== */}

      <section className="grid items-start gap-5 xl:grid-cols-2">

        {/* GRAFIK KONDISI INVENTARIS */}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Activity size={21} />
              </div>

              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Kondisi Inventaris
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Distribusi kondisi aset
                </p>
              </div>
            </div>

            <div className="w-fit rounded-lg bg-slate-100 px-3 py-2">
              <p className="text-xs font-medium text-slate-500">
                Total Aset
              </p>

              <p className="text-lg font-bold text-slate-800">
                {conditionTotal.toLocaleString("id-ID")}
              </p>
            </div>
          </div>

          {/* Progress Kondisi */}

          <div className="mt-6 space-y-5">
            {conditionData.map((item) => {
              const percentage =
                conditionTotal > 0
                  ? (item.value / conditionTotal) * 100
                  : 0;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.color}`}
                      />

                      <span className="text-sm font-medium text-slate-700">
                        {item.label}
                      </span>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-sm font-bold text-slate-800">
                        {item.value}
                      </span>

                      <span className="ml-2 text-xs text-slate-400">
                        ({percentage.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                      style={{
                        width: `${percentage}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ringkasan Kondisi */}

          <div className="mt-6 grid grid-cols-3 gap-2">
            {conditionData.map((item) => (
              <div
                key={item.label}
                className={`min-w-0 rounded-xl p-3 ${item.lightColor}`}
              >
                <p
                  className={`text-xs font-semibold ${item.textColor}`}
                >
                  {item.label}
                </p>

                <p className="mt-1 text-xl font-extrabold text-slate-800">
                  {item.value.toLocaleString("id-ID")}
                </p>
              </div>
            ))}
          </div>

          {conditionTotal === 0 && (
            <p className="mt-4 rounded-xl bg-slate-50 p-3 text-center text-sm text-slate-500">
              Belum ada data inventaris untuk ditampilkan.
            </p>
          )}
        </div>

        {/* AKTIVITAS TERBARU */}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <History size={21} />
              </div>

              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Aktivitas Terbaru
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  3 aktivitas terakhir pengguna
                </p>
              </div>
            </div>

            <Link
              href="/dashboard/audit-logs"
              className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              Lihat Semua
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {recentActivities.length > 0 ? (
              recentActivities.map((activity) => {
                const action = activity.action.toUpperCase();

                const actionLabel =
                  actionLabels[action] ?? activity.action;

                const entityLabel =
                  entityLabels[activity.entityType.toUpperCase()] ??
                  activity.entityType;

                const formattedDate = new Intl.DateTimeFormat(
                  "id-ID",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Jakarta",
                  }
                ).format(activity.createdAt);

                return (
                  <div
                    key={activity.id}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                        <History size={17} />
                      </div>

                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-800">
                          {activity.user?.name ??
                            "Pengguna tidak tersedia"}
                        </p>

                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {actionLabel} data {entityLabel}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400 sm:hidden">
                          {formattedDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 pl-12 sm:pl-0">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          actionStyles[action] ??
                          "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {action}
                      </span>

                      <span className="hidden text-xs text-slate-400 sm:block">
                        {formattedDate}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-5 py-10 text-center">
                <History
                  size={30}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-3 text-sm font-semibold text-slate-600">
                  Belum ada aktivitas
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Aktivitas pengguna akan muncul di sini.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ======================================
          WELCOME PANEL
      ====================================== */}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 p-5 shadow-lg shadow-blue-950/10 sm:p-6">
        {/* Dekorasi Background */}

        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/[0.04]" />

        <div className="pointer-events-none absolute -bottom-24 right-32 h-56 w-56 rounded-full border-[25px] border-white/[0.04]" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/10 px-3 py-1.5">
              <School size={15} className="text-blue-300" />

              <span className="text-[11px] font-semibold tracking-wide text-blue-100">
                SISTEM INFORMASI SEKOLAH
              </span>
            </div>

            <h2 className="text-xl font-bold text-white sm:text-2xl">
              Selamat Datang di SIMSARPRAS
            </h2>

            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/75">
              Kelola data inventaris, gedung, ruangan, peminjaman,
              pemeliharaan, mutasi, pengadaan, dan penghapusan
              sarana prasarana sekolah secara terintegrasi.
            </p>
          </div>

          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/10 sm:flex">
            <School
              size={34}
              strokeWidth={1.5}
              className="text-blue-200"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

// ==========================================
// DASHBOARD SKELETON
// ==========================================

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      {/* Header */}

      <div className="space-y-3">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="h-8 w-48 rounded bg-slate-200" />
        <div className="h-4 w-72 max-w-full rounded bg-slate-200" />
      </div>

      {/* Statistik */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-44 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      {/* Grafik dan Aktivitas */}

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-80 rounded-2xl bg-slate-200" />
        <div className="h-80 rounded-2xl bg-slate-200" />
      </div>

      {/* Welcome */}

      <div className="h-36 rounded-2xl bg-slate-200" />
    </div>
  );
}

// ==========================================
// MAIN DASHBOARD PAGE
// ==========================================

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardStats />
    </Suspense>
  );
}

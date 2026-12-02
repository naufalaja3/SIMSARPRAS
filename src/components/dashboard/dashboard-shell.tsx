
"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  Package,
  Tags,
  Building2,
  ClipboardList,
  Wrench,
  ArrowLeftRight,
  ShoppingCart,
  Trash2,
  FileBarChart,
  Settings,
  Menu,
  X,
  LogOut,
  School,
  ChevronRight,
  History,
} from "lucide-react";

type UserRole = "ADMIN" | "SARPRAS" | "TEACHER" | "PRINCIPAL";

type DashboardShellProps = {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
};

const navigation = {
  ADMIN: [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Manajemen Pengguna", href: "/dashboard/users", icon: Users },
  { label: "Riwayat Aktivitas", href: "/dashboard/audit-logs", icon: History },
  { label: "Data Inventaris", href: "/dashboard/assets", icon: Package },
  { label: "Kategori", href: "/dashboard/categories", icon: Tags },
  { label: "Gedung & Ruangan", href: "/dashboard/rooms", icon: Building2 },
  { label: "Laporan", href: "/dashboard/reports", icon: FileBarChart },
  { label: "Pengaturan", href: "/dashboard/settings", icon: Settings },
  ],
  SARPRAS: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Data Inventaris", href: "/dashboard/assets", icon: Package },
    { label: "Gedung & Ruangan", href: "/dashboard/rooms", icon: Building2 },
    { label: "Peminjaman", href: "/dashboard/borrowings", icon: ClipboardList },
    { label: "Pemeliharaan", href: "/dashboard/maintenance", icon: Wrench },
    { label: "Mutasi Barang", href: "/dashboard/mutations", icon: ArrowLeftRight },
    { label: "Pengadaan", href: "/dashboard/procurements", icon: ShoppingCart },
    { label: "Penghapusan", href: "/dashboard/disposals", icon: Trash2 },
    { label: "Laporan", href: "/dashboard/reports", icon: FileBarChart },
  ],
  TEACHER: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Lihat Inventaris", href: "/dashboard/assets", icon: Package },
    { label: "Pengajuan Peminjaman", href: "/dashboard/borrowings", icon: ClipboardList },
    { label: "Laporan Kerusakan", href: "/dashboard/maintenance", icon: Wrench },
    { label: "Riwayat Peminjaman", href: "/dashboard/history", icon: FileBarChart },
  ],
  PRINCIPAL: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Ringkasan Inventaris", href: "/dashboard/assets", icon: Package },
    { label: "Persetujuan Pengadaan", href: "/dashboard/procurements", icon: ShoppingCart },
    { label: "Persetujuan Penghapusan", href: "/dashboard/disposals", icon: Trash2 },
    { label: "Laporan", href: "/dashboard/reports", icon: FileBarChart },
  ],
};

const roleLabels: Record<UserRole, string> = {
  ADMIN: "Administrator",
  SARPRAS: "Petugas Sarpras",
  TEACHER: "Guru / Staff",
  PRINCIPAL: "Kepala Sekolah",
};

export default function DashboardShell({
  children,
  user,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = navigation[user.role] ?? [];

  return (
    <div className="min-h-screen bg-slate-100">
      {sidebarOpen && (
        <button
          aria-label="Tutup menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-slate-950 text-white transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
              <School size={24} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-wide">SIMSARPRAS</h1>
              <p className="text-xs text-slate-400">Manajemen Sarpras Sekolah</p>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Tutup sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-5 pb-3 pt-6">
          <p className="px-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Menu Utama
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 pb-5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                  active
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={19} />
                <span className="flex-1">{item.label}</span>
                {active && <ChevronRight size={16} />}
              </a>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 font-semibold">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-slate-400">
                {roleLabels[user.role]}
              </p>
            </div>
          </div>

          <button
            onClick={() => signOut({ redirectTo: "/login" })}
            className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-300 transition hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut size={19} />
            Keluar
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-72">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-slate-800">
                SIMSARPRAS
              </h2>
              <p className="hidden text-xs text-slate-500 sm:block">
                Sistem Informasi Manajemen Sarana dan Prasarana
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-3 sm:flex">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-800">
                {user.name}
              </p>
              <p className="text-xs text-slate-500">
                {roleLabels[user.role]}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-800">
              {user.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

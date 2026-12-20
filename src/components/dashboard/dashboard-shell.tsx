
"use client";

import DialogProvider from "@/src/components/ui/dialog-provider";
import Image from "next/image";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  Package,
  Tags,
  Building2,
  ClipboardList,
  FileBarChart,
  Settings,
  Menu,
  X,
  LogOut,
  School,
  ChevronRight,
  History,
  DoorOpen,
  Wrench,
  ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";

type UserRole =
  | "WAKASEK_SARPRAS"
  | "KEPALA_LAB"
  | "KEPALA_TU";

type MenuItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

type MenuGroup = {
  title: string;
  items: MenuItem[];
};

type DashboardShellProps = {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  school: {
    name: string;
    logoUrl: string | null;
  };
};

const navigation: Record<UserRole, MenuGroup[]> = {
  WAKASEK_SARPRAS: [
    {
      title: "UTAMA",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      title: "DATA MASTER",
      items: [
        {
          label: "Inventaris Aset",
          href: "/dashboard/assets",
          icon: Package,
        },
        {
          label: "Kategori",
          href: "/dashboard/categories",
          icon: Tags,
        },
        {
          label: "Gedung",
          href: "/dashboard/buildings",
          icon: Building2,
        },
        {
          label: "Ruangan",
          href: "/dashboard/rooms",
          icon: DoorOpen,
        },
      ],
    },
    {
      title: "OPERASIONAL",
      items: [
        {
          label: "Peminjaman",
          href: "/dashboard/borrowings",
          icon: ClipboardList,
        },
        {
          label: "Mutasi Aset",
          href: "/dashboard/mutations",
          icon: ArrowLeftRight,
        },
        {
          label: "Pemeliharaan",
          href: "/dashboard/maintenance",
          icon: Wrench,
        },
      ],
    },
    {
      title: "ADMINISTRASI",
      items: [
        {
          label: "Manajemen Pengguna",
          href: "/dashboard/users",
          icon: Users,
        },
        {
          label: "Riwayat Aktivitas",
          href: "/dashboard/audit-logs",
          icon: History,
        },
      ],
    },
    {
      title: "LAINNYA",
      items: [
        {
          label: "Laporan",
          href: "/dashboard/reports",
          icon: FileBarChart,
        },
        {
          label: "Pengaturan",
          href: "/dashboard/settings",
          icon: Settings,
        },
      ],
    },
  ],

  KEPALA_LAB: [
    {
      title: "UTAMA",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      title: "PENGELOLAAN LABORATORIUM",
      items: [
        {
          label: "Inventaris Aset",
          href: "/dashboard/assets",
          icon: Package,
        },
        {
          label: "Peminjaman",
          href: "/dashboard/borrowings",
          icon: ClipboardList,
        },
        {
          label: "Mutasi Aset",
          href: "/dashboard/mutations",
          icon: ArrowLeftRight,
        },
        {
          label: "Pemeliharaan",
          href: "/dashboard/maintenance",
          icon: Wrench,
        },
        {
          label: "Laporan",
          href: "/dashboard/reports",
          icon: FileBarChart,
        },
      ],
    },
  ],

  KEPALA_TU: [
    {
      title: "UTAMA",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      title: "PENGELOLAAN TATA USAHA",
      items: [
        {
          label: "Inventaris Aset",
          href: "/dashboard/assets",
          icon: Package,
        },
        {
          label: "Peminjaman",
          href: "/dashboard/borrowings",
          icon: ClipboardList,
        },
        {
          label: "Mutasi Aset",
          href: "/dashboard/mutations",
          icon: ArrowLeftRight,
        },
        {
          label: "Pemeliharaan",
          href: "/dashboard/maintenance",
          icon: Wrench,
        },
        {
          label: "Laporan",
          href: "/dashboard/reports",
          icon: FileBarChart,
        },
      ],
    },
  ],
};

const roleLabels: Record<UserRole, string> = {
  WAKASEK_SARPRAS: "Wakil Kepala Sekolah Sarpras",
  KEPALA_LAB: "Kepala Laboratorium",
  KEPALA_TU: "Kepala Tata Usaha",
};

function getPageTitle(pathname: string) {
  const allItems = Object.values(navigation).flatMap((groups) =>
    groups.flatMap((group) => group.items)
  );

  const matchingItem = allItems
    .filter(
      (item) =>
        pathname === item.href ||
        (item.href !== "/dashboard" &&
          pathname.startsWith(`${item.href}/`))
    )
    .sort((a, b) => b.href.length - a.href.length)[0];

  if (!matchingItem) return "Dashboard";

  if (pathname.includes("/create") || pathname.includes("/new")) {
    return `Tambah ${matchingItem.label}`;
  }

  if (pathname.includes("/edit")) {
    return `Edit ${matchingItem.label}`;
  }

  return matchingItem.label;
}

export default function DashboardShell({
  children,
  user,
  school,
}: DashboardShellProps) {
  const pathname = usePathname();
  const isDashboard = pathname === "/dashboard";

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuGroups = navigation[user.role] ?? [];
  const pageTitle = getPageTitle(pathname);
  const userInitial = user.name?.trim().charAt(0).toUpperCase() || "U";

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  return (
    <DialogProvider>
      <div
        className={`bg-slate-100 ${
          isDashboard
            ? "min-h-screen lg:h-dvh lg:overflow-hidden"
            : "min-h-screen"
        }`}
      >
        {/* Overlay Mobile */}
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-white/10 bg-slate-950 text-white shadow-2xl transition-transform duration-300 ease-in-out ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          } lg:translate-x-0`}
        >
          {/* Brand */}
          <div className="flex min-h-[76px] shrink-0 items-center justify-between border-b border-white/10 px-5 py-3">
            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-3"
              onClick={() => setSidebarOpen(false)}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg shadow-blue-900/20">
                {school.logoUrl ? (
                  <Image
                    src={school.logoUrl}
                    alt={`Logo ${school.name}`}
                    width={44}
                    height={44}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <School size={24} className="text-blue-600" />
                )}
              </div>

              <div className="min-w-0">
                <h1 className="text-lg font-extrabold tracking-wide text-white">
                  SIMSARPRAS
                </h1>
                <p className="truncate text-[11px] font-medium text-slate-400">
                  {school.name}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup sidebar"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X size={20} />
            </button>
          </div>

          {/* User Role */}
          <div className="mx-4 mt-5 shrink-0 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-base font-bold text-white">
                {userInitial}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user.name}
                </p>
                <p className="mt-0.5 text-xs text-blue-400">
                  {roleLabels[user.role]}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="sidebar-scrollbar mt-5 flex-1 space-y-6 overflow-y-auto px-4 pb-5">
            {menuGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.16em] text-slate-500">
                  {group.title}
                </p>

                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;

                    const active =
                      pathname === item.href ||
                      (item.href !== "/dashboard" &&
                        pathname.startsWith(`${item.href}/`));

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-medium transition-all duration-200 ${
                          active
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-950/40"
                            : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        {active && (
                          <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-blue-300" />
                        )}

                        <Icon
                          size={19}
                          strokeWidth={active ? 2.3 : 1.8}
                          className={
                            active
                              ? "text-white"
                              : "text-slate-500 transition-colors group-hover:text-blue-400"
                          }
                        />

                        <span className="flex-1">{item.label}</span>

                        {active && (
                          <ChevronRight
                            size={16}
                            className="text-blue-100"
                          />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="shrink-0 border-t border-white/10 p-4">
            <div className="mb-3 flex items-center gap-2 px-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
              <p className="text-[11px] font-medium text-slate-400">
                Sistem aktif
              </p>
            </div>

            <button
              type="button"
              onClick={() => signOut({ redirectTo: "/login" })}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
            >
              <LogOut size={19} />
              Keluar dari Sistem
            </button>

            <p className="mt-3 text-center text-[10px] text-slate-600">
              SIMSARPRAS © 2026
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <div
          className={`lg:pl-[280px] ${
            isDashboard
              ? "min-h-screen lg:h-dvh"
              : "min-h-screen"
          }`}
        >
          {/* Header */}
          <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka menu"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              >
                <Menu size={21} />
              </button>

              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-800 sm:text-lg">
                  {pageTitle}
                </h2>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Sistem Informasi Manajemen Sarana dan Prasarana
                </p>
              </div>
            </div>

            {/* Header User */}
            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="max-w-[180px] truncate text-sm font-semibold text-slate-800">
                  {user.name}
                </p>
                <p className="text-xs text-slate-500">
                  {roleLabels[user.role]}
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-sm font-bold text-blue-700">
                {userInitial}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main
            className={
              isDashboard
                ? "min-h-[calc(100vh-76px)] p-3 sm:p-4 lg:h-[calc(100dvh-76px)] lg:min-h-0 lg:overflow-hidden lg:p-4"
                : "min-h-[calc(100vh-76px)] p-3 sm:p-4 lg:p-5"
            }
          >
            {children}
          </main>
        </div>
      </div>
    </DialogProvider>
  );
}

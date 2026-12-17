import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Users, UserCheck, UserX, UserPlus } from "lucide-react";
import Link from "next/link";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import UsersTable from "./user-table";

async function UserList() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const currentUser = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  // Hanya WAKASEK_SARPRAS yang boleh mengelola pengguna.
  if (
    !currentUser ||
    currentUser.role !== "WAKASEK_SARPRAS" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const activeUsers = users.filter((user) => user.isActive).length;
  const inactiveUsers = users.length - activeUsers;

  return (
    <div className="space-y-8">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-700">
            MANAJEMEN SISTEM
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Manajemen Pengguna
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Kelola akun dan hak akses pengguna SIMSARPRAS.
          </p>
        </div>

        <Link
          href="/dashboard/users/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <UserPlus size={18} />
          Tambah Pengguna
        </Link>
      </div>

      {/* Statistik Pengguna */}
      <section className="grid gap-5 sm:grid-cols-3">
        <StatCard
          label="Total Pengguna"
          value={users.length}
          icon={<Users size={22} />}
        />

        <StatCard
          label="Pengguna Aktif"
          value={activeUsers}
          icon={<UserCheck size={22} />}
        />

        <StatCard
          label="Pengguna Nonaktif"
          value={inactiveUsers}
          icon={<UserX size={22} />}
        />
      </section>

      {/* Tabel, Pencarian, dan Filter */}
      <UsersTable
        users={users}
        currentUserId={session.user.id}
      />
    </div>
  );
}

// Komponen kartu statistik
function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
          {icon}
        </div>
      </div>

      <h2 className="mt-5 text-3xl font-bold text-slate-900">
        {value}
      </h2>

      <p className="mt-1 text-sm font-medium text-slate-600">
        {label}
      </p>
    </div>
  );
}

// Halaman utama dengan Suspense
export default function UsersPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-5">
          <div className="h-8 w-56 rounded bg-slate-200" />

          <div className="grid gap-5 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-32 rounded-2xl bg-slate-200"
              />
            ))}
          </div>

          <div className="h-64 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <UserList />
    </Suspense>
  );
}

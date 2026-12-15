
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { auth } from "@/src/auth";
import DashboardShell from "@/src/components/dashboard/dashboard-shell";

type UserRole =
  | "WAKASEK_SARPRAS"
  | "KEPALA_LAB"
  | "KEPALA_TU";

function isUserRole(role: string): role is UserRole {
  return (
    role === "WAKASEK_SARPRAS" ||
    role === "KEPALA_LAB" ||
    role === "KEPALA_TU"
  );
}

async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  // Validasi akun langsung ke database.
  const currentUser = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      name: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  // Pastikan akun masih tersedia dan aktif.
  if (
    !currentUser ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/login?error=account_disabled");
  }

  // Pastikan pengguna hanya memiliki salah satu dari tiga role baru.
  if (!isUserRole(currentUser.role)) {
    redirect("/login?error=invalid_role");
  }

  return (
    <DashboardShell
      user={{
        name: currentUser.name ?? "Pengguna",
        email: currentUser.email ?? "",
        role: currentUser.role,
      }}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-500">
          Memuat SIMSARPRAS...
        </div>
      }
    >
      <AuthenticatedLayout>
        {children}
      </AuthenticatedLayout>
    </Suspense>
  );
}

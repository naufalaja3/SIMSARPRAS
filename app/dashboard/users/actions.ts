
"use server";

import { auth } from "../../../src/auth";
import { prisma } from "../../../src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const allowedRoles = ["ADMIN", "SARPRAS", "TEACHER", "PRINCIPAL"] as const;

// ==========================================
// HELPER: VALIDASI ADMIN
// ==========================================

async function requireAdmin() {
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

  if (
    !currentUser ||
    currentUser.role !== "ADMIN" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/login");
  }

  return session;
}

// ==========================================
// CREATE USER
// ==========================================

export async function createUser(formData: FormData) {
  const session = await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "");

  if (!name || !username || !email || !password || !role) {
    redirect("/dashboard/users/new?error=empty");
  }

  if (
    name.length > 150 ||
    username.length > 50 ||
    email.length > 150
  ) {
    redirect("/dashboard/users/new?error=length");
  }

  if (password.length < 8) {
    redirect("/dashboard/users/new?error=password");
  }

  if (!allowedRoles.includes(role as (typeof allowedRoles)[number])) {
    redirect("/dashboard/users/new?error=role");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/dashboard/users/new?error=email");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let newUserId: string;

  try {
    const newUser = await prisma.user.create({
      data: {
        name,
        username,
        email,
        passwordHash,
        role: role as (typeof allowedRoles)[number],
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    newUserId = newUser.id;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      redirect("/dashboard/users/new?error=duplicate");
    }

    throw error;
  }

  // Catat aktivitas pembuatan pengguna
  await createAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entityType: "USER",
    entityId: newUserId,
    newValues: {
      name,
      username,
      email,
      role,
      isActive: true,
    },
  });

  revalidatePath("/dashboard/users");

  redirect("/dashboard/users?success=created");
}

// ==========================================
// UPDATE USER
// ==========================================

export async function updateUser(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "");

  if (!id) {
    redirect("/dashboard/users?error=invalid");
  }

  const errorUrl = `/dashboard/users/${encodeURIComponent(id)}/edit?error=`;

  if (!name || !username || !email || !role) {
    redirect(`${errorUrl}empty`);
  }

  if (
    name.length > 150 ||
    username.length > 50 ||
    email.length > 150
  ) {
    redirect(`${errorUrl}length`);
  }

  if (!allowedRoles.includes(role as (typeof allowedRoles)[number])) {
    redirect(`${errorUrl}role`);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect(`${errorUrl}email`);
  }

  if (password && password.length < 8) {
    redirect(`${errorUrl}password`);
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    select: {
      id: true,
    },
  });

  if (!existingUser) {
    redirect("/dashboard/users?error=notfound");
  }

  const data = {
    name,
    username,
    email,
    role: role as (typeof allowedRoles)[number],
    ...(password
      ? { passwordHash: await bcrypt.hash(password, 12) }
      : {}),
  };

  try {
    await prisma.user.update({
      where: { id },
      data,
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      redirect(`${errorUrl}duplicate`);
    }

    throw error;
  }

  revalidatePath("/dashboard/users");
  revalidatePath(`/dashboard/users/${id}/edit`);

  redirect("/dashboard/users?success=updated");
}

// ==========================================
// UPDATE USER STATUS
// ==========================================

export async function updateUserStatus(formData: FormData) {
  const session = await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const isActiveValue = String(formData.get("isActive") ?? "");

  if (!id || !["true", "false"].includes(isActiveValue)) {
    redirect("/dashboard/users?error=invalid");
  }

  const isActive = isActiveValue === "true";

  if (!isActive && id === session.user.id) {
    redirect("/dashboard/users?error=self");
  }

  const targetUser = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!targetUser) {
    redirect("/dashboard/users?error=notfound");
  }

  if (
    !isActive &&
    targetUser.isActive &&
    targetUser.role === "ADMIN"
  ) {
    const activeAdminCount = await prisma.user.count({
      where: {
        role: "ADMIN",
        isActive: true,
        deletedAt: null,
      },
    });

    if (activeAdminCount <= 1) {
      redirect("/dashboard/users?error=lastadmin");
    }
  }

  await prisma.user.update({
    where: { id },
    data: {
      isActive,
    },
  });

  revalidatePath("/dashboard/users");

  redirect(
    `/dashboard/users?success=${isActive ? "activated" : "deactivated"}`
  );
}

// ==========================================
// DELETE USER (SOFT DELETE)
// ==========================================

export async function deleteUser(formData: FormData) {
  const session = await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    redirect("/dashboard/users?error=invalid");
  }

  if (id === session.user.id) {
    redirect("/dashboard/users?error=self");
  }

  const targetUser = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!targetUser) {
    redirect("/dashboard/users?error=notfound");
  }

  if (
    targetUser.role === "ADMIN" &&
    targetUser.isActive
  ) {
    const activeAdminCount = await prisma.user.count({
      where: {
        role: "ADMIN",
        isActive: true,
        deletedAt: null,
      },
    });

    if (activeAdminCount <= 1) {
      redirect("/dashboard/users?error=lastadmin");
    }
  }

  await prisma.user.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      isActive: false,
    },
  });

  revalidatePath("/dashboard/users");

  redirect("/dashboard/users?success=deleted");
}

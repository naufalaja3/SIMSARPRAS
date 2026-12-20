
"use server";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

import { compare, hash } from "bcryptjs";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

type CurrentUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  role: "WAKASEK_SARPRAS" | "KEPALA_LAB" | "KEPALA_TU";
  isActive: boolean;
  deletedAt: Date | null;
};

async function requireCurrentUser(): Promise<CurrentUser> {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      passwordHash: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    !user.isActive ||
    user.deletedAt !== null ||
    ![
      "WAKASEK_SARPRAS",
      "KEPALA_LAB",
      "KEPALA_TU",
    ].includes(user.role)
  ) {
    redirect("/login");
  }

  return user as CurrentUser;
}

async function requireWakasek() {
  const user = await requireCurrentUser();

  if (user.role !== "WAKASEK_SARPRAS") {
    redirect("/dashboard");
  }

  return user;
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function getText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidSchoolLogoUrl(value: string | null) {
  return (
    value !== null &&
    /^\/uploads\/school\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(value)
  );
}

async function saveSchoolLogo(file: File) {
  const maxSize = 2 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("LOGO_INVALID");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("LOGO_INVALID");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPng =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89,
        0x50,
        0x4e,
        0x47,
        0x0d,
        0x0a,
        0x1a,
        0x0a,
      ])
    );

  const isWebp =
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  let extension: string;

  if (file.type === "image/jpeg" && isJpeg) {
    extension = ".jpg";
  } else if (file.type === "image/png" && isPng) {
    extension = ".png";
  } else if (file.type === "image/webp" && isWebp) {
    extension = ".webp";
  } else {
    throw new Error("LOGO_INVALID");
  }

  const fileName = `${randomUUID()}${extension}`;

  const uploadDirectory = path.join(
    process.cwd(),
    "public",
    "uploads",
    "school"
  );

  await mkdir(uploadDirectory, {
    recursive: true,
  });

  const filePath = path.join(uploadDirectory, fileName);

  await writeFile(filePath, buffer, {
    flag: "wx",
  });

  return {
    url: `/uploads/school/${fileName}`,
    path: filePath,
  };
}

async function removeSchoolLogo(url: string | null) {
  if (!url || !isValidSchoolLogoUrl(url)) {
    return;
  }

  const fileName = path.basename(url);

  const filePath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "school",
    fileName
  );

  await unlink(filePath).catch(() => {});
}

// ==========================================
// UPDATE ACCOUNT PROFILE
// ==========================================

export async function updateAccountProfile(formData: FormData) {
  const user = await requireCurrentUser();

  const name = getText(formData, "name");
  const username = getText(formData, "username");
  const email = getText(formData, "email").toLowerCase();

  if (
    !name ||
    !username ||
    !email ||
    name.length > 150 ||
    username.length > 50 ||
    email.length > 150 ||
    !validateEmail(email)
  ) {
    redirect("/dashboard/settings?error=profile_invalid");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: {
          id: user.id,
        },
        data: {
          name,
          username,
          email,
        },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
        },
      });

      await createAuditLog(
        {
          userId: user.id,
          action: "UPDATE",
          entityType: "USER",
          entityId: user.id,
          oldValues: {
            name: user.name,
            username: user.username,
            email: user.email,
          },
          newValues: {
            name: updatedUser.name,
            username: updatedUser.username,
            email: updatedUser.email,
          },
        },
        tx
      );
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      redirect("/dashboard/settings?error=profile_duplicate");
    }

    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/users");

  redirect("/dashboard/settings?success=profile");
}

// ==========================================
// CHANGE ACCOUNT PASSWORD
// ==========================================

export async function changeAccountPassword(formData: FormData) {
  const user = await requireCurrentUser();

  const currentPassword = String(
    formData.get("currentPassword") ?? ""
  );

  const newPassword = String(
    formData.get("newPassword") ?? ""
  );

  const confirmPassword = String(
    formData.get("confirmPassword") ?? ""
  );

  if (
    !currentPassword ||
    !newPassword ||
    !confirmPassword ||
    newPassword.length < 8 ||
    newPassword.length > 100 ||
    newPassword !== confirmPassword
  ) {
    redirect("/dashboard/settings?error=password_invalid");
  }

  const passwordValid = await compare(
    currentPassword,
    user.passwordHash
  );

  if (!passwordValid) {
    redirect("/dashboard/settings?error=password_current");
  }

  if (currentPassword === newPassword) {
    redirect("/dashboard/settings?error=password_same");
  }

  const passwordHash = await hash(newPassword, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash,
      },
    });

    await createAuditLog(
      {
        userId: user.id,
        action: "CHANGE_PASSWORD",
        entityType: "USER",
        entityId: user.id,
        oldValues: {
          passwordChanged: false,
        },
        newValues: {
          passwordChanged: true,
        },
      },
      tx
    );
  });

  revalidatePath("/dashboard/settings");

  redirect("/dashboard/settings?success=password");
}

// ==========================================
// UPDATE SCHOOL SETTINGS
// KHUSUS WAKASEK SARPRAS
// ==========================================

export async function updateSchoolSettings(formData: FormData) {
  const user = await requireWakasek();

  const schoolName = getText(formData, "schoolName");
  const npsn = getText(formData, "npsn");
  const address = getText(formData, "address");
  const phone = getText(formData, "phone");
  const email = getText(formData, "email").toLowerCase();
  const academicYear = getText(formData, "academicYear");

  const removeLogo =
    String(formData.get("removeLogo") ?? "") === "true";

  const logo = formData.get("logo");

  if (
    !schoolName ||
    schoolName.length > 200 ||
    npsn.length > 20 ||
    address.length > 5000 ||
    phone.length > 30 ||
    email.length > 150 ||
    academicYear.length > 20
  ) {
    redirect("/dashboard/settings?error=school_invalid");
  }

  if (email && !validateEmail(email)) {
    redirect("/dashboard/settings?error=school_email");
  }

  if (
    academicYear &&
    !/^\d{4}\/\d{4}$/.test(academicYear)
  ) {
    redirect("/dashboard/settings?error=academic_year");
  }

  if (removeLogo && logo instanceof File && logo.size > 0) {
    redirect("/dashboard/settings?error=logo_invalid");
  }

  let uploadedLogo: {
    url: string;
    path: string;
  } | null = null;

  if (logo instanceof File && logo.size > 0) {
    try {
      uploadedLogo = await saveSchoolLogo(logo);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "LOGO_INVALID"
      ) {
        redirect("/dashboard/settings?error=logo_invalid");
      }

      throw error;
    }
  }

  const existingSetting = await prisma.schoolSetting.findFirst();

  const previousLogoUrl = existingSetting?.logoUrl ?? null;

  const nextLogoUrl = uploadedLogo
    ? uploadedLogo.url
    : removeLogo
      ? null
      : previousLogoUrl;

  try {
    await prisma.$transaction(async (tx) => {
      let setting;

      if (existingSetting) {
        setting = await tx.schoolSetting.update({
          where: {
            id: existingSetting.id,
          },
          data: {
            schoolName,
            npsn: npsn || null,
            address: address || null,
            phone: phone || null,
            email: email || null,
            academicYear: academicYear || null,
            logoUrl: nextLogoUrl,
          },
        });
      } else {
        setting = await tx.schoolSetting.create({
          data: {
            schoolName,
            npsn: npsn || null,
            address: address || null,
            phone: phone || null,
            email: email || null,
            academicYear: academicYear || null,
            logoUrl: nextLogoUrl,
          },
        });
      }

      await createAuditLog(
        {
          userId: user.id,
          action: existingSetting ? "UPDATE" : "CREATE",
          entityType: "SCHOOL_SETTING",
          entityId: setting.id,
          oldValues: existingSetting
            ? {
                schoolName: existingSetting.schoolName,
                npsn: existingSetting.npsn,
                address: existingSetting.address,
                phone: existingSetting.phone,
                email: existingSetting.email,
                academicYear: existingSetting.academicYear,
                logoUrl: existingSetting.logoUrl,
              }
            : null,
          newValues: {
            schoolName: setting.schoolName,
            npsn: setting.npsn,
            address: setting.address,
            phone: setting.phone,
            email: setting.email,
            academicYear: setting.academicYear,
            logoUrl: setting.logoUrl,
          },
        },
        tx
      );
    });
  } catch (error) {
    if (uploadedLogo) {
      await unlink(uploadedLogo.path).catch(() => {});
    }

    throw error;
  }

  if (
    previousLogoUrl &&
    previousLogoUrl !== nextLogoUrl
  ) {
    await removeSchoolLogo(previousLogoUrl);
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/reports");

  redirect("/dashboard/settings?success=school");
}
// ==========================================
// GET SCHOOL LOGO
// DIGUNAKAN PADA HALAMAN LOGIN
// ==========================================

export async function getSchoolLogoUrl(): Promise<string | null> {
  const setting = await prisma.schoolSetting.findFirst({
    select: {
      logoUrl: true,
    },
  });

  return setting?.logoUrl ?? null;
}
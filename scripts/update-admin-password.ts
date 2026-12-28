
import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const databaseUrl = process.env.DATABASE_URL;

  if (!username || !password || !databaseUrl) {
    throw new Error(
      "ADMIN_USERNAME, ADMIN_PASSWORD, dan DATABASE_URL wajib tersedia."
    );
  }

  if (password.length < 12) {
    throw new Error("Password minimal 12 karakter.");
  }

  const url = new URL(databaseUrl);

  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 2,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const admin = await prisma.user.findFirst({
      where: {
        username,
        role: "WAKASEK_SARPRAS",
      },
    });

    if (!admin) {
      throw new Error("Akun Admin tidak ditemukan.");
    }

    const passwordHash = await hash(password, 12);

    await prisma.user.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        isActive: true,
      },
    });

    console.log("Password Admin berhasil diperbarui.");
    console.log("Username:", admin.username);
    console.log("Role:", admin.role);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Gagal memperbarui password:", error);
  process.exit(1);
});

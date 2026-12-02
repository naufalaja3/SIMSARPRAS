
import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const name = process.env.ADMIN_NAME;
  const username = process.env.ADMIN_USERNAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !username || !email || !password) {
    throw new Error(
      "Lengkapi ADMIN_NAME, ADMIN_USERNAME, ADMIN_EMAIL, dan ADMIN_PASSWORD di .env"
    );
  }

  if (password.length < 12) {
    throw new Error("Password administrator minimal 12 karakter.");
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum dikonfigurasi.");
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
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username },
          { email },
        ],
      },
    });

    if (existingUser) {
      if (
        existingUser.username !== username ||
        existingUser.email !== email ||
        existingUser.role !== "ADMIN"
      ) {
        throw new Error(
          "Username atau email sudah digunakan oleh akun lain."
        );
      }

      console.log("Akun administrator sudah tersedia.");
      return;
    }

    const passwordHash = await hash(password, 12);

    const admin = await prisma.user.create({
      data: {
        name,
        username,
        email,
        passwordHash,
        role: "ADMIN",
        isActive: true,
      },
    });

    console.log("Administrator berhasil dibuat!");
    console.log("Username:", admin.username);
    console.log("Role:", admin.role);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});

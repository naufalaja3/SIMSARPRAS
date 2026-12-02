
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "./lib/prisma";

type UserRole = "ADMIN" | "SARPRAS" | "TEACHER" | "PRINCIPAL";

function isUserRole(value: unknown): value is UserRole {
  return (
    value === "ADMIN" ||
    value === "SARPRAS" ||
    value === "TEACHER" ||
    value === "PRINCIPAL"
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
  },

  providers: [
    Credentials({
      name: "Credentials",

      credentials: {
        username: {
          label: "Username atau Email",
          type: "text",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(credentials) {
        if (
          typeof credentials.username !== "string" ||
          typeof credentials.password !== "string"
        ) {
          return null;
        }

        const identifier = credentials.username.trim();

        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { username: identifier },
              { email: identifier },
            ],
          },
        });

        if (!user || !user.isActive || user.deletedAt !== null) {
          return null;
        }

        const passwordValid = await compare(
          credentials.password,
          user.passwordHash
        );

        if (!passwordValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }

      return token;
    },

    async session({ session, token }) {
  if (
    session.user &&
    typeof token.id === "string" &&
    isUserRole(token.role)
    ) {
        session.user.id = token.id;
        session.user.role = token.role;
    }

    return session;
    },
  },

  pages: {
    signIn: "/login",
  },
});

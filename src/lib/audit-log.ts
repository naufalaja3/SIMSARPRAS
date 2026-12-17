
import { prisma } from "@/src/lib/prisma";
import { Prisma } from "@/src/generated/prisma/client";

type AuditLogInput = {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
};

// Bisa menggunakan Prisma global maupun transaction client.
type AuditLogClient = Pick<
  Prisma.TransactionClient,
  "auditLog"
>;

export async function createAuditLog(
  {
    userId,
    action,
    entityType,
    entityId,
    oldValues,
    newValues,
  }: AuditLogInput,
  client: AuditLogClient = prisma,
) {
  await client.auditLog.create({
    data: {
      userId: userId ?? null,
      action,
      entityType,
      entityId,
      oldValues: oldValues
        ? JSON.parse(JSON.stringify(oldValues))
        : undefined,
      newValues: newValues
        ? JSON.parse(JSON.stringify(newValues))
        : undefined,
    },
  });
}

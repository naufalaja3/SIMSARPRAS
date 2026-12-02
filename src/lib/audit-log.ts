import { prisma } from "@/src/lib/prisma";

type AuditLogInput = {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
};

export async function createAuditLog({
  userId,
  action,
  entityType,
  entityId,
  oldValues,
  newValues,
}: AuditLogInput) {
  await prisma.auditLog.create({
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

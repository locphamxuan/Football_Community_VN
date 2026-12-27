import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

@Injectable()
export class AuditService {
  /** Must run in the same transaction as the change it describes. */
  async record(
    tx: Prisma.TransactionClient,
    entry: Prisma.AuditLogUncheckedCreateInput,
  ): Promise<void> {
    await tx.auditLog.create({ data: entry });
  }
}

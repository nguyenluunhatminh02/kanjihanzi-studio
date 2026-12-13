import { Injectable } from '@nestjs/common';
import type { PageMeta } from '@kanjihanzi/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AdminAuditAction, AdminAuditLogItem } from './admin.types';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Keyset cursor payload for audit log pagination (createdAt DESC, id DESC). */
interface AuditCursor {
  createdAt: number;
  id: string;
}

/** Input for recording one audit entry (PRD section 29.3). */
export interface RecordAuditInput {
  adminUserId: string;
  action: AdminAuditAction;
  entityId: string;
  /**
   * Structured change detail: previous/new values, reason or change note.
   * Must never contain secrets or unnecessary personal details (PRD 29.3).
   */
  payload?: Record<string, unknown>;
}

/** Query for GET /admin/audit-logs. */
export interface ListAuditQuery {
  limit?: number;
  cursor?: string;
  action?: string;
  adminUserId?: string;
  entityId?: string;
}

/**
 * Admin audit log service (PRD section 29.3).
 * Append-only writes plus cursor-paginated reads for the admin UI.
 */
@Injectable()
export class AdminAuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Persist one audit entry. Called inside the caller's transaction when possible. */
  async record(
    tx: Prisma.TransactionClient,
    input: RecordAuditInput,
  ): Promise<void> {
    await tx.adminAuditLog.create({
      data: {
        adminUserId: input.adminUserId,
        action: input.action,
        entityId: input.entityId,
        payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  /** Convenience wrapper for operations that are not transactional (delegated services). */
  async recordStandalone(input: RecordAuditInput): Promise<void> {
    await this.record(this.prisma, input);
  }

  /**
   * Cursor-paginated audit log listing (PRD section 20.10).
   * Keyset on (createdAt DESC, id DESC).
   */
  async list(
    query: ListAuditQuery,
  ): Promise<{ data: AdminAuditLogItem[]; page: PageMeta }> {
    const limit = Math.min(Math.max(query.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;

    const rows = await this.prisma.adminAuditLog.findMany({
      where: {
        ...(query.action ? { action: query.action } : {}),
        ...(query.adminUserId ? { adminUserId: query.adminUserId } : {}),
        ...(query.entityId ? { entityId: query.entityId } : {}),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        adminUserId: true,
        action: true,
        entityId: true,
        payload: true,
        createdAt: true,
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeCursor({ createdAt: last.createdAt.getTime(), id: last.id })
        : null;

    return {
      data: page.map((row) => ({
        id: row.id,
        adminUserId: row.adminUserId,
        action: row.action,
        entityId: row.entityId,
        payload: (row.payload ?? {}) as Record<string, unknown>,
        createdAt: row.createdAt.toISOString(),
      })),
      page: { limit, nextCursor },
    };
  }

  /** Encode an opaque audit cursor (base64url JSON). */
  private encodeCursor(cursor: AuditCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  /** Decode an opaque audit cursor; rejects malformed values. */
  private decodeCursor(encoded: string): AuditCursor {
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf-8'),
      );
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof (parsed as AuditCursor).createdAt !== 'number' ||
        typeof (parsed as AuditCursor).id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return {
        createdAt: (parsed as AuditCursor).createdAt,
        id: (parsed as AuditCursor).id,
      };
    } catch {
      throw new InvalidAuditCursorError();
    }
  }
}

/** Thrown when the audit log cursor cannot be decoded. */
export class InvalidAuditCursorError extends Error {
  constructor() {
    super('Invalid cursor');
    this.name = 'InvalidAuditCursorError';
  }
}

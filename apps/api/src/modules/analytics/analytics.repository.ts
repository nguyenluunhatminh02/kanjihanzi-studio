import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Repository for analytics event persistence (PRD sections 4.4, 25.3).
 */
@Injectable()
export class AnalyticsRepository {
  constructor(private prisma: PrismaService) {}

  /**
   * Insert multiple analytics events in a single batch.
   * Returns the number of inserted records.
   */
  async insertMany(
    events: Array<{
      eventName: string;
      anonymousId?: string;
      userId?: string;
      properties: Record<string, unknown>;
      occurredAt: Date;
    }>,
  ): Promise<number> {
    if (events.length === 0) return 0;

    const result = await this.prisma.analyticsEvent.createMany({
      data: events.map((e) => ({
        eventName: e.eventName,
        anonymousId: e.anonymousId,
        userId: e.userId,
        properties: e.properties as Prisma.InputJsonValue,
        occurredAt: e.occurredAt,
      })),
    });

    return result.count;
  }

  /**
   * Get daily event counts grouped by event name.
   * Uses raw SQL with date_trunc for efficient aggregation.
   */
  async dailyCountsByEvent(params: {
    from?: Date;
    to?: Date;
    eventNames?: string[];
  }): Promise<Array<{ date: string; eventName: string; count: number }>> {
    const conditions: Prisma.Sql[] = [];

    if (params.from) {
      conditions.push(Prisma.sql`occurred_at >= ${params.from}`);
    }
    if (params.to) {
      conditions.push(Prisma.sql`occurred_at < ${params.to}`);
    }
    if (params.eventNames && params.eventNames.length > 0) {
      conditions.push(Prisma.sql`event_name = ANY(${params.eventNames})`);
    }

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const rows = await this.prisma.$queryRaw<
      Array<{ bucket: Date; event_name: string; count: bigint }>
    >`
      SELECT
        date_trunc('day', occurred_at)::date AS bucket,
        event_name,
        COUNT(*)::bigint AS count
      FROM analytics_events
      ${where}
      GROUP BY bucket, event_name
      ORDER BY bucket ASC, event_name ASC
      LIMIT 10000
    `;

    return rows.map((r) => ({
      date:
        r.bucket instanceof Date
          ? r.bucket.toISOString().slice(0, 10)
          : String(r.bucket),
      eventName: r.event_name,
      count: Number(r.count),
    }));
  }
}

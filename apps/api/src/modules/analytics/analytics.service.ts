import { Injectable, Logger } from '@nestjs/common';
import type {
  PostAnalyticsEventsResponse,
  AnalyticsSummaryResponse,
  AnalyticsEventName,
} from '@kanjihanzi/shared';
import { AnalyticsRepository } from './analytics.repository';
import {
  ANALYTICS_EVENT_NAMES_SET,
  MAX_PROPS_BYTES,
  MAX_PROPS_KEYS,
  MAX_PROP_KEY_LENGTH,
  MAX_PROP_VALUE_LENGTH,
} from './analytics.constants';
import type { PostAnalyticsEventsDto } from './dto/post-events.dto';
import type { SummaryQueryDto } from './dto/summary-query.dto';

/**
 * Analytics service (PRD sections 4.4, 25.3).
 * Handles event ingestion with validation and summary queries.
 */
@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private repository: AnalyticsRepository) {}

  /**
   * Ingest a batch of analytics events.
   * Validates each event and rejects invalid ones.
   * Returns acceptance/rejection counts.
   */
  async ingestEvents(
    dto: PostAnalyticsEventsDto,
    userId?: string,
  ): Promise<PostAnalyticsEventsResponse> {
    const valid: Array<{
      eventName: string;
      anonymousId?: string;
      userId?: string;
      properties: Record<string, unknown>;
      occurredAt: Date;
    }> = [];
    let rejected = 0;

    for (const event of dto.events) {
      // Validate event name
      if (!ANALYTICS_EVENT_NAMES_SET.has(event.name)) {
        rejected++;
        continue;
      }

      // Validate timestamp
      const occurredAt = new Date(event.ts);
      if (Number.isNaN(occurredAt.getTime())) {
        rejected++;
        continue;
      }

      // Validate and sanitize properties
      const properties = this.sanitizeProps(event.props);
      if (properties === null) {
        rejected++;
        continue;
      }

      valid.push({
        eventName: event.name,
        anonymousId: event.anonymousId,
        userId,
        properties,
        occurredAt,
      });
    }

    if (valid.length > 0) {
      const count = await this.repository.insertMany(valid);
      this.logger.log(
        `Ingested ${count} analytics events (rejected ${rejected})`,
      );
    }

    return {
      accepted: valid.length,
      rejected,
    };
  }

  /**
   * Get daily event counts grouped by event name.
   */
  async getSummary(query: SummaryQueryDto): Promise<AnalyticsSummaryResponse> {
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;

    const rows = await this.repository.dailyCountsByEvent({
      from,
      to,
      eventNames: query.eventName,
    });

    const buckets = rows.map((r) => ({
      date: r.date,
      eventName: r.eventName as AnalyticsEventName,
      count: r.count,
    }));

    const total = buckets.reduce((sum, b) => sum + b.count, 0);

    return { buckets, total };
  }

  /**
   * Validate and sanitize event properties.
   * Rejects oversized payloads, PII-like keys, and non-scalar values.
   */
  private sanitizeProps(
    props?: Record<string, string | number | boolean>,
  ): Record<string, unknown> | null {
    if (!props) return {};

    const keys = Object.keys(props);
    if (keys.length > MAX_PROPS_KEYS) return null;

    for (const key of keys) {
      // Reject PII-like keys
      if (this.isPiiKey(key)) return null;
      if (key.length > MAX_PROP_KEY_LENGTH) return null;

      const value = props[key];
      if (typeof value === 'string' && value.length > MAX_PROP_VALUE_LENGTH) {
        return null;
      }
      if (typeof value === 'number' && !Number.isFinite(value)) return null;
    }

    // Size cap check
    const serialized = JSON.stringify(props);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_PROPS_BYTES) {
      return null;
    }

    return props;
  }

  /**
   * Check if a property key looks like it contains PII.
   * Blocklist of common PII field names.
   */
  private isPiiKey(key: string): boolean {
    const lower = key.toLowerCase();
    const piiPatterns = [
      'email',
      'password',
      'phone',
      'ssn',
      'credit_card',
      'creditcard',
      'card_number',
      'address',
      'street',
      'zip',
      'postal',
      'first_name',
      'last_name',
      'full_name',
      'date_of_birth',
      'dob',
      'ip_address',
      'ipaddress',
      'user_agent',
      'cookie',
      'session',
      'token',
      'secret',
      'api_key',
      'apikey',
      'private',
      'strokes',
      'stroke',
      'points',
      'path',
      'coordinates',
      'raw',
      'trajectory',
    ];
    return piiPatterns.some((p) => lower.includes(p));
  }
}

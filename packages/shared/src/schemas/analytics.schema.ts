import { z } from 'zod';
import { ANALYTICS_EVENT_NAMES } from '../api/analytics';

const eventNameSchema = z.enum(ANALYTICS_EVENT_NAMES);

const propValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export const analyticsEventSchema = z.object({
  name: eventNameSchema,
  anonymousId: z.string().max(128).optional(),
  ts: z.string().datetime({ offset: true }),
  props: z.record(z.string(), propValueSchema).optional(),
});

export const postAnalyticsEventsSchema = z.object({
  events: z.array(analyticsEventSchema).min(1).max(100),
});

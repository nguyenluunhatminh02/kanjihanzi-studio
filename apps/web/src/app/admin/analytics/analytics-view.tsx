'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui';
import { useAdminAnalytics } from '@/lib/api/hooks/useAdmin';
import {
  ANALYTICS_EVENT_NAMES,
  type AnalyticsEventName,
} from '@kanjihanzi/shared';

const DAY_MS = 86_400_000;
const WINDOW_DAYS = 30;

interface AnalyticsWindow {
  /** ISO-8601 UTC, inclusive start of the window. */
  from: string;
  /** ISO-8601 UTC, exclusive end of the window (tomorrow 00:00 UTC). */
  to: string;
  /** YYYY-MM-DD labels for every day in the window, ascending. */
  dates: string[];
}

/**
 * Build the last-30-days window aligned to UTC day boundaries.
 * Computed on the client after mount to avoid SSR/client date drift.
 */
function computeWindow(): AnalyticsWindow {
  const now = new Date();
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY_MS;
  const start = end - WINDOW_DAYS * DAY_MS;
  const dates: string[] = [];
  for (let t = start; t < end; t += DAY_MS) {
    dates.push(new Date(t).toISOString().slice(0, 10));
  }
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString(), dates };
}

/**
 * Admin analytics view (PRD 25.2–25.3).
 * Simple event-count dashboard for the 17 PRD 4.4 events over the last
 * 30 days: metric tiles, a horizontal SVG bar chart of per-event totals
 * and a daily-total column chart. Plain SVG only — no chart library.
 */
export function AnalyticsView() {
  const [range, setRange] = useState<AnalyticsWindow | null>(null);
  useEffect(() => {
    setRange(computeWindow());
  }, []);

  const { data, isLoading, isError, error } = useAdminAnalytics(
    range ? { from: range.from, to: range.to } : {},
    { enabled: range !== null }
  );

  const buckets = data?.buckets ?? [];

  const perEventTotals = useMemo(() => {
    const totals = new Map<AnalyticsEventName, number>(
      ANALYTICS_EVENT_NAMES.map((name) => [name, 0])
    );
    for (const bucket of buckets) {
      totals.set(bucket.eventName, (totals.get(bucket.eventName) ?? 0) + bucket.count);
    }
    return totals;
  }, [buckets]);

  const eventRows = useMemo(
    () =>
      [...ANALYTICS_EVENT_NAMES]
        .map((name) => ({ name, count: perEventTotals.get(name) ?? 0 }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    [perEventTotals]
  );

  const dailyTotals = useMemo(() => {
    const byDate = new Map<string, number>(buckets.map((b) => [b.date, 0]));
    for (const bucket of buckets) {
      byDate.set(bucket.date, (byDate.get(bucket.date) ?? 0) + bucket.count);
    }
    return (range?.dates ?? []).map((date) => ({
      date,
      count: byDate.get(date) ?? 0,
    }));
  }, [buckets, range]);

  const stats = useMemo(() => {
    const total = eventRows.reduce((sum, row) => sum + row.count, 0);
    const top = eventRows[0];
    const activeDays = dailyTotals.filter((day) => day.count > 0).length;
    const seenEvents = eventRows.filter((row) => row.count > 0).length;
    return {
      total,
      top: top && top.count > 0 ? top : null,
      activeDays,
      seenEvents,
    };
  }, [eventRows, dailyTotals]);

  const loading = range === null || (isLoading && !data);
  const failed = isError || (range !== null && !isLoading && !data);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Analytics</h2>
          <p className="text-muted-foreground">
            Product event counts for the last {WINDOW_DAYS} days (PRD 4.4, 25.3).
          </p>
        </div>
        <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          Pseudonymous IDs only
        </span>
      </div>

      {loading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="p-6">
              <Skeleton className="h-64 w-full" />
            </CardContent>
          </Card>
        </>
      ) : failed ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Metrics unavailable</CardTitle>
            <CardDescription>
              {error instanceof Error
                ? error.message
                : 'The GET /admin/analytics/summary endpoint may not be implemented yet, or metrics are still being aggregated.'}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Events (30 days)" value={stats.total} />
            <StatTile
              label="Top event"
              value={stats.top ? stats.top.name : '—'}
              small
            />
            <StatTile label="Days with activity" value={`${stats.activeDays} / ${WINDOW_DAYS}`} />
            <StatTile
              label="Event types seen"
              value={`${stats.seenEvents} / ${ANALYTICS_EVENT_NAMES.length}`}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Events by type</CardTitle>
              <CardDescription>
                Total counts per analytics event, last {WINDOW_DAYS} days · sorted
                descending
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.total === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No analytics events recorded in the last {WINDOW_DAYS} days.
                </p>
              ) : (
                <EventBarChart rows={eventRows} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily totals</CardTitle>
              <CardDescription>
                All events combined per day, last {WINDOW_DAYS} days
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DailyColumnChart points={dailyTotals} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  small = false,
}: {
  label: string;
  value: string | number;
  small?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <p
          className={
            small
              ? 'truncate text-sm font-semibold tabular-nums'
              : 'text-2xl font-bold tabular-nums'
          }
          title={String(value)}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*  Plain SVG charts (no chart library, PRD task constraint)                   */
/* -------------------------------------------------------------------------- */

const BAR_ROW_H = 26;
const BAR_LABEL_W = 210;
const BAR_MAX_W = 430;
const BAR_CHART_W = 760;

/** Horizontal bar chart: one row per analytics event. */
function EventBarChart({
  rows,
}: {
  rows: Array<{ name: AnalyticsEventName; count: number }>;
}) {
  const max = Math.max(...rows.map((row) => row.count), 1);
  const height = rows.length * BAR_ROW_H + 8;
  const barX = BAR_LABEL_W + 12;

  return (
    <svg
      viewBox={`0 0 ${BAR_CHART_W} ${height}`}
      className="w-full font-sans"
      role="img"
      aria-label={`Bar chart of analytics event totals for the last ${WINDOW_DAYS} days`}
    >
      <title>{`Analytics event totals, last ${WINDOW_DAYS} days`}</title>
      {rows.map((row, index) => {
        const y = index * BAR_ROW_H;
        const width =
          row.count > 0 ? Math.max(3, (row.count / max) * BAR_MAX_W) : 0;
        return (
          <g key={row.name}>
            <text
              x={BAR_LABEL_W}
              y={y + 18}
              textAnchor="end"
              fontSize={11}
              fill="hsl(var(--muted-foreground))"
            >
              {row.name}
            </text>
            {width > 0 && (
              <rect
                x={barX}
                y={y + 6}
                width={width}
                height={14}
                rx={3}
                fill="hsl(var(--primary))"
              />
            )}
            <text
              x={barX + width + 8}
              y={y + 18}
              fontSize={11}
              fontWeight={600}
              fill="hsl(var(--foreground))"
              className="tabular-nums"
            >
              {row.count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const COL_CHART_W = 760;
const COL_CHART_H = 180;
const COL_PAD_L = 40;
const COL_PAD_R = 8;
const COL_PAD_T = 12;
const COL_PAD_B = 30;

/** Column chart: one bar per day, all events combined. */
function DailyColumnChart({
  points,
}: {
  points: Array<{ date: string; count: number }>;
}) {
  const plotW = COL_CHART_W - COL_PAD_L - COL_PAD_R;
  const plotH = COL_CHART_H - COL_PAD_T - COL_PAD_B;
  const max = Math.max(...points.map((p) => p.count), 1);
  const slot = plotW / Math.max(points.length, 1);
  const barW = Math.max(slot - 2, 1);

  const gridLines = [0, 0.5, 1].map((ratio) => ({
    y: COL_PAD_T + plotH - ratio * plotH,
    label: Math.round(ratio * max),
  }));

  return (
    <svg
      viewBox={`0 0 ${COL_CHART_W} ${COL_CHART_H}`}
      className="w-full font-sans"
      role="img"
      aria-label={`Column chart of daily analytics event totals for the last ${WINDOW_DAYS} days`}
    >
      <title>{`Daily analytics event totals, last ${WINDOW_DAYS} days`}</title>

      {gridLines.map((line) => (
        <g key={line.label}>
          <line
            x1={COL_PAD_L}
            x2={COL_CHART_W - COL_PAD_R}
            y1={line.y}
            y2={line.y}
            stroke="hsl(var(--border))"
            strokeDasharray="3 3"
          />
          <text
            x={COL_PAD_L - 6}
            y={line.y + 3}
            textAnchor="end"
            fontSize={10}
            fill="hsl(var(--muted-foreground))"
            className="tabular-nums"
          >
            {line.label}
          </text>
        </g>
      ))}

      {points.map((point, index) => {
        const height = point.count > 0 ? (point.count / max) * plotH : 0;
        const x = COL_PAD_L + index * slot + 1;
        const y = COL_PAD_T + plotH - height;
        const showLabel = index % 5 === 0 || index === points.length - 1;
        return (
          <g key={point.date}>
            {height > 0 && (
              <rect
                x={x}
                y={y}
                width={barW}
                height={height}
                rx={2}
                fill="hsl(var(--primary))"
              >
                <title>{`${point.date}: ${point.count} events`}</title>
              </rect>
            )}
            {showLabel && (
              <text
                x={x + barW / 2}
                y={COL_PAD_T + plotH + 14}
                textAnchor="middle"
                fontSize={9}
                fill="hsl(var(--muted-foreground))"
              >
                {point.date.slice(5)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

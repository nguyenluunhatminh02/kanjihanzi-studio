'use client';

import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@/components/ui';
import { useAdminAuditLog } from '@/lib/api/hooks/useAdmin';
import { useCursorPages } from '@/features/admin/useCursorPages';
import type { AdminAuditEntry, ListAdminAuditQuery } from '@kanjihanzi/shared';

const PAGE_SIZE = 25;

interface AppliedFilters {
  action?: string;
  entityType?: string;
  adminUserId?: string;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatEntityId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

/**
 * Admin audit log view (PRD 29.3).
 * Append-only table of admin actions — action, entity, admin, timestamp —
 * filterable by action, entity type and admin user ID.
 */
export function AuditView() {
  const [actionInput, setActionInput] = useState('');
  const [entityTypeInput, setEntityTypeInput] = useState('');
  const [adminInput, setAdminInput] = useState('');
  const [filters, setFilters] = useState<AppliedFilters>({});

  const applyFilters = () => {
    setFilters({
      action: actionInput.trim() || undefined,
      entityType: entityTypeInput.trim() || undefined,
      adminUserId: adminInput.trim() || undefined,
    });
  };

  const resetFilters = () => {
    setActionInput('');
    setEntityTypeInput('');
    setAdminInput('');
    setFilters({});
  };

  const hasFilters =
    filters.action !== undefined ||
    filters.entityType !== undefined ||
    filters.adminUserId !== undefined;

  // Remount the table when filters change so cursor pagination restarts.
  const filterKey = JSON.stringify(filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Audit log</h2>
          <p className="text-muted-foreground">
            Admin actions on content, assets and accounts (PRD 29.3).
          </p>
        </div>
        <Badge variant="outline">Append-only</Badge>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters();
        }}
      >
        <div className="min-w-44 flex-1 space-y-1.5">
          <label
            htmlFor="admin-audit-action"
            className="text-sm font-medium leading-none"
          >
            Action
          </label>
          <Input
            id="admin-audit-action"
            type="text"
            placeholder="e.g. stroke_data.publish"
            value={actionInput}
            onChange={(event) => setActionInput(event.target.value)}
          />
        </div>

        <div className="min-w-44 flex-1 space-y-1.5">
          <label
            htmlFor="admin-audit-entity"
            className="text-sm font-medium leading-none"
          >
            Entity type
          </label>
          <Input
            id="admin-audit-entity"
            type="text"
            placeholder="e.g. lesson, user"
            value={entityTypeInput}
            onChange={(event) => setEntityTypeInput(event.target.value)}
          />
        </div>

        <div className="min-w-56 flex-1 space-y-1.5">
          <label
            htmlFor="admin-audit-admin"
            className="text-sm font-medium leading-none"
          >
            Admin user ID
          </label>
          <Input
            id="admin-audit-admin"
            type="text"
            placeholder="UUID of the acting admin"
            value={adminInput}
            onChange={(event) => setAdminInput(event.target.value)}
          />
        </div>

        <Button type="submit" variant="secondary">
          Apply
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={resetFilters}
          disabled={!hasFilters && !actionInput && !entityTypeInput && !adminInput}
        >
          Reset
        </Button>
      </form>

      <AuditTable key={filterKey} filters={filters} />
    </div>
  );
}

function AuditTable({ filters }: { filters: AppliedFilters }) {
  const queryFilters: ListAdminAuditQuery = {
    action: filters.action,
    entityType: filters.entityType,
    adminUserId: filters.adminUserId,
    limit: PAGE_SIZE,
  };
  const query = useAdminAuditLog(queryFilters);
  const { items, hasMore, loadMore, isInitialLoading, isFetching, isError, error } =
    useCursorPages<AdminAuditEntry>(query);

  if (isInitialLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent actions</CardTitle>
          <CardDescription>Loading audit entries…</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent actions</CardTitle>
          <CardDescription>
            Failed to load audit log:{' '}
            {error instanceof Error ? error.message : 'Unknown error'} — the
            GET /admin/audit endpoint may not be implemented yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent actions</CardTitle>
        <CardDescription>
          {items.length} entr{items.length === 1 ? 'y' : 'ies'} shown
          {hasMore ? ' · more available below' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No audit entries match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Entity</th>
                  <th className="py-2 pr-4 font-medium">Admin</th>
                  <th className="py-2 pr-4 font-medium">Timestamp</th>
                  <th className="py-2 font-medium">Reason / note</th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b align-top last:border-0"
                  >
                    <td className="py-3 pr-4">
                      <Badge variant="outline" className="font-mono text-xs">
                        {entry.action}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-medium">{entry.entityType}</p>
                      <p
                        className="font-mono text-xs text-muted-foreground"
                        title={entry.entityId}
                      >
                        {formatEntityId(entry.entityId)}
                      </p>
                    </td>
                    <td
                      className="max-w-32 truncate py-3 pr-4 font-mono text-xs text-muted-foreground"
                      title={entry.adminUserId}
                    >
                      {entry.adminUserId}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-muted-foreground">
                      <time dateTime={entry.createdAt}>
                        {formatDateTime(entry.createdAt)}
                      </time>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {entry.reason ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadMore}
              disabled={isFetching}
            >
              {isFetching ? 'Loading…' : 'Load more'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

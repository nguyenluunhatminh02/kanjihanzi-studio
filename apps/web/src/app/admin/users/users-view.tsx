'use client';

import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui';
import { useAdminUsers, useUpdateAdminUser } from '@/lib/api/hooks/useAdmin';
import { useCursorPages } from '@/features/admin/useCursorPages';
import { useSession } from '@/features/auth/useSession';
import type {
  AdminUserStatus,
  AdminUserSummary,
  ListAdminUsersQuery,
  UpdateAdminUserRequest,
} from '@kanjihanzi/shared';

const PAGE_SIZE = 25;

type RoleFilter = '' | 'USER' | 'ADMIN';
type StatusFilter = '' | AdminUserStatus;

/** Pending confirmation: which action, on which account. */
interface PendingAction {
  kind: 'role' | 'status';
  user: AdminUserSummary;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/**
 * Admin users view (PRD 8.1 /admin/users, 22.2 roles).
 * Server-side paginated account list with search/role/status filters and
 * audited role-toggle / enable-disable actions behind confirmations.
 */
export function UsersView() {
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState<RoleFilter>('');
  const [status, setStatus] = useState<StatusFilter>('');

  const filters = useMemo<ListAdminUsersQuery>(
    () => ({
      q: q || undefined,
      role: (role || undefined) as ListAdminUsersQuery['role'],
      status: (status || undefined) as ListAdminUsersQuery['status'],
      limit: PAGE_SIZE,
    }),
    [q, role, status]
  );
  // Remount the table when filters change so cursor pagination restarts.
  const filterKey = `${q}|${role}|${status}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Users</h2>
          <p className="text-muted-foreground">
            Registered accounts, roles and access status (PRD 22.2).
          </p>
        </div>
        <Badge variant="outline">Role: USER · ADMIN</Badge>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setQ(searchInput.trim());
        }}
      >
        <div className="min-w-48 flex-1 space-y-1.5">
          <label
            htmlFor="admin-users-search"
            className="text-sm font-medium leading-none"
          >
            Search
          </label>
          <Input
            id="admin-users-search"
            type="search"
            placeholder="Email or display name…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="admin-users-role"
            className="text-sm font-medium leading-none"
          >
            Role
          </label>
          <Select
            value={role || 'all'}
            onValueChange={(value) => setRole(value === 'all' ? '' : (value as RoleFilter))}
          >
            <SelectTrigger id="admin-users-role" className="w-36">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              <SelectItem value="USER">USER</SelectItem>
              <SelectItem value="ADMIN">ADMIN</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="admin-users-status"
            className="text-sm font-medium leading-none"
          >
            Status
          </label>
          <Select
            value={status || 'all'}
            onValueChange={(value) =>
              setStatus(value === 'all' ? '' : (value as StatusFilter))
            }
          >
            <SelectTrigger id="admin-users-status" className="w-36">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="ACTIVE">ACTIVE</SelectItem>
              <SelectItem value="DISABLED">DISABLED</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </form>

      <UsersTable key={filterKey} filters={filters} />
    </div>
  );
}

function UsersTable({ filters }: { filters: ListAdminUsersQuery }) {
  const query = useAdminUsers(filters);
  const { items, hasMore, loadMore, isInitialLoading, isFetching, isError, error } =
    useCursorPages<AdminUserSummary>(query);

  const { user: sessionUser } = useSession();
  const update = useUpdateAdminUser();
  const [pending, setPending] = useState<PendingAction | null>(null);

  const closeDialog = () => {
    setPending(null);
    update.reset();
  };

  const confirmAction = () => {
    if (!pending) return;
    const { user, kind } = pending;
    const data: UpdateAdminUserRequest =
      kind === 'role'
        ? { role: user.role === 'USER' ? 'ADMIN' : 'USER' }
        : { status: user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' };
    update.mutate(
      { userId: user.id, data },
      { onSuccess: () => setPending(null) }
    );
  };

  if (isInitialLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Accounts</CardTitle>
          <CardDescription>Loading users…</CardDescription>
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
          <CardTitle className="text-base">Accounts</CardTitle>
          <CardDescription>
            Failed to load users:{' '}
            {error instanceof Error ? error.message : 'Unknown error'} — the
            GET /admin/users endpoint may not be implemented yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Accounts</CardTitle>
          <CardDescription>
            {items.length} account{items.length === 1 ? '' : 's'} shown
            {hasMore ? ' · more available below' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No accounts match the current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Email</th>
                    <th className="py-2 pr-4 font-medium">Display name</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Created</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((account) => {
                    const isSelf = sessionUser?.id === account.id;
                    return (
                      <tr
                        key={account.id}
                        className="border-b align-middle last:border-0"
                      >
                        <td className="max-w-56 truncate py-3 pr-4 font-medium">
                          {account.email}
                        </td>
                        <td className="max-w-40 truncate py-3 pr-4 text-muted-foreground">
                          {account.displayName}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              account.role === 'ADMIN' ? 'default' : 'secondary'
                            }
                          >
                            {account.role}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              account.status === 'ACTIVE'
                                ? 'success'
                                : 'destructive'
                            }
                          >
                            {account.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-muted-foreground">
                          <time dateTime={account.createdAt}>
                            {formatDateTime(account.createdAt)}
                          </time>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isSelf || update.isPending}
                              title={
                                isSelf
                                  ? 'You cannot change your own role here.'
                                  : undefined
                              }
                              onClick={() =>
                                setPending({ kind: 'role', user: account })
                              }
                            >
                              {account.role === 'USER'
                                ? 'Make admin'
                                : 'Make user'}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                account.status === 'ACTIVE'
                                  ? 'destructive'
                                  : 'outline'
                              }
                              disabled={isSelf || update.isPending}
                              title={
                                isSelf
                                  ? 'You cannot disable your own account here.'
                                  : undefined
                              }
                              onClick={() =>
                                setPending({ kind: 'status', user: account })
                              }
                            >
                              {account.status === 'ACTIVE'
                                ? 'Disable'
                                : 'Enable'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      <ConfirmDialog
        pending={pending}
        isPending={update.isPending}
        errorMessage={
          update.isError
            ? update.error instanceof Error
              ? update.error.message
              : 'The update failed.'
            : null
        }
        onConfirm={confirmAction}
        onClose={closeDialog}
      />
    </>
  );
}

function ConfirmDialog({
  pending,
  isPending,
  errorMessage,
  onConfirm,
  onClose,
}: {
  pending: PendingAction | null;
  isPending: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const roleAction = pending?.kind === 'role';
  const nextRole =
    pending && roleAction
      ? pending.user.role === 'USER'
        ? 'ADMIN'
        : 'USER'
      : '';
  const disabling = pending?.kind === 'status' && pending.user.status === 'ACTIVE';

  const title = !pending
    ? ''
    : roleAction
      ? `Change role for ${pending.user.email}?`
      : disabling
        ? `Disable ${pending.user.email}?`
        : `Enable ${pending.user.email}?`;

  const description = !pending
    ? ''
    : roleAction
      ? nextRole === 'ADMIN'
        ? 'ADMIN grants full administrative access to the CMS. The change is recorded in the audit log.'
        : 'The account returns to the standard USER role. The change is recorded in the audit log.'
      : disabling
        ? 'The account will be signed out and cannot sign in until re-enabled. The change is recorded in the audit log.'
        : 'The account will be able to sign in again. The change is recorded in the audit log.';

  return (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errorMessage}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={
              pending?.kind === 'status' && disabling ? 'destructive' : 'default'
            }
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? 'Working…' : 'Confirm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import type { Metadata } from 'next';
import { UsersView } from './users-view';

export const metadata: Metadata = {
  title: 'Admin · Users',
};

/**
 * Admin users route (PRD 8.1 /admin/users, 22.2 roles, 29.3 audit).
 * Server component holds route metadata; the interactive account table
 * (filters, role toggle, enable/disable with confirmation) lives in the
 * client view component.
 */
export default function AdminUsersPage() {
  return <UsersView />;
}

import type { Metadata } from 'next';
import { AuditView } from './audit-view';

export const metadata: Metadata = {
  title: 'Admin · Audit',
};

/**
 * Admin audit log route (PRD 29.3).
 * Server component holds route metadata; the filterable, cursor-paginated
 * table lives in the client view component. Entries carry admin user ID,
 * action, entity, version IDs, timestamp and reason — never secrets.
 */
export default function AdminAuditPage() {
  return <AuditView />;
}

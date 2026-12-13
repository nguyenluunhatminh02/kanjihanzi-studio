import type { Metadata } from 'next';
import { CharactersView } from './characters-view';

export const metadata: Metadata = {
  title: 'Admin · Characters',
};

/**
 * Admin characters route (PRD 29.1, FR-045).
 * Server component holds route metadata; the character list loads through
 * useAdminCharacters inside the client view component.
 */
export default function AdminCharactersPage() {
  return <CharactersView />;
}

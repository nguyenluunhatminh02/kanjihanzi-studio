/**
 * Layout for the (learning) route group (PRD section 15.2).
 * The global root layout already renders the site Header and wraps page
 * content in a flex column with a main landmark. This group layout:
 *   - targets the skip-link destination (#main-content) on its content
 *   - appends the site Footer so learning pages share one shell
 *
 * Header stays in the root layout so marketing/auth/admin pages keep the
 * same navigation without duplicating it here.
 */

import { Footer } from '@/components/layout/Footer';

export default function LearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      {/*
        Root layout provides <main id-less>. We wrap group content with the
        skip-link target id; nested interactive landmarks remain valid because
        this div is not a second <main>.
      */}
      <div id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </div>
      <Footer />
    </div>
  );
}

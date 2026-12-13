import type { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Admin · Lessons',
};

/**
 * Admin lesson/curriculum shell (PRD FR-006, FR-046, E09-03).
 * Content tables and forms are filled by the lessons admin feature agent;
 * this shell owns the route, heading and section framing.
 */
export default function AdminLessonsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Lessons</h2>
          <p className="text-muted-foreground">
            Create and edit tracks, levels and lessons; assign characters to
            lessons.
          </p>
        </div>
        <Badge variant="outline">FR-006 · FR-046</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Curriculum tree</CardTitle>
            <CardDescription>
              Tracks → levels → lessons hierarchy. Managed by the curriculum
              admin module.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Shell only — list and edit UI will be provided by the lessons
              admin agent.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lesson ↔ character links</CardTitle>
            <CardDescription>
              Ordered character assignments per lesson (sort order preserved).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Shell only — assignment editor will be provided by the lessons
              admin agent.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

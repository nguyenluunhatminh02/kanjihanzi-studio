import { Injectable, NotFoundException } from '@nestjs/common';
import type { CompleteLessonResponse } from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Lesson completion service (PRD sections 20.3, FR-005/FR-033).
 *
 * Records that the signed-in learner finished a published lesson. The
 * (user_id, lesson_id) unique constraint makes the operation idempotent:
 * repeated POSTs keep the original completedAt timestamp.
 */
@Injectable()
export class LessonsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mark a published lesson complete for the user (idempotent).
   * Only PUBLISHED lessons are accepted, matching GET /lessons/:id.
   */
  async completeLesson(
    userId: string,
    lessonId: string,
  ): Promise<CompleteLessonResponse> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!lesson) {
      throw new NotFoundException({
        code: 'LESSON_NOT_FOUND',
        message: 'Lesson not found',
      });
    }

    // Upsert keeps the first completion timestamp on repeat calls.
    const completion = await this.prisma.userLessonCompletion.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: { userId, lessonId },
      update: {},
    });

    return {
      lessonId: completion.lessonId,
      completed: true,
      completedAt: completion.completedAt.toISOString(),
    };
  }
}

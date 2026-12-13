/**
 * One-time migration script to update all DRAFT characters to PUBLISHED.
 * This fixes the issue where all seeded characters have status=DRAFT,
 * violating the PRD requirement for 'published character'.
 *
 * Run: npx tsx scripts/fix-character-status.ts
 */
import { PrismaClient, ContentStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('[fix-character-status] Starting migration...');

  // Count current status distribution
  const before = await prisma.character.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  console.log('[fix-character-status] Before:', before);

  // Update all DRAFT characters to PUBLISHED
  const result = await prisma.character.updateMany({
    where: { status: ContentStatus.DRAFT },
    data: { status: ContentStatus.PUBLISHED },
  });

  console.log(`[fix-character-status] Updated ${result.count} characters from DRAFT to PUBLISHED`);

  // Verify the change
  const after = await prisma.character.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  console.log('[fix-character-status] After:', after);

  console.log('[fix-character-status] Migration complete');
}

main()
  .catch((error) => {
    console.error('[fix-character-status] Failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

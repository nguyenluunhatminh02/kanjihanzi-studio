/**
 * Terminal preview renderer for stroke data.
 */

import type { CharacterStrokeData } from '@kanjihanzi/shared';

/**
 * Render stroke data as ASCII art for terminal inspection.
 */
export function renderStrokePreview(
  asset: CharacterStrokeData & { glyph: string; unicodeSequence: string },
  width = 40,
  height = 20,
): string {
  const lines: string[] = [];

  // Header
  lines.push('='.repeat(width + 2));
  lines.push(`Character: ${asset.glyph} (${asset.unicodeSequence})`);
  lines.push(`Strokes: ${asset.strokeCount}`);
  lines.push(`Dataset: ${asset.datasetVersion}`);
  lines.push('='.repeat(width + 2));
  lines.push('');

  // Create canvas
  const canvas: string[][] = Array(height)
    .fill(null)
    .map(() => Array(width).fill(' '));

  // Render each stroke
  asset.strokes.forEach((stroke, strokeIndex) => {
    const char = getStrokeCharacter(strokeIndex);

    // Render centerline
    stroke.centerline.forEach((point) => {
      const x = Math.round(point.x * (width - 1));
      const y = Math.round(point.y * (height - 1));
      if (x >= 0 && x < width && y >= 0 && y < height) {
        canvas[y]![x] = char;
      }
    });

    // Render start anchor
    const startX = Math.round(stroke.startAnchor.x * (width - 1));
    const startY = Math.round(stroke.startAnchor.y * (height - 1));
    if (startX >= 0 && startX < width && startY >= 0 && startY < height) {
      canvas[startY]![startX] = 'S';
    }

    // Render end anchor
    const endX = Math.round(stroke.endAnchor.x * (width - 1));
    const endY = Math.round(stroke.endAnchor.y * (height - 1));
    if (endX >= 0 && endX < width && endY >= 0 && endY < height) {
      canvas[endY]![endX] = 'E';
    }
  });

  // Render canvas with border
  lines.push('+' + '-'.repeat(width) + '+');
  canvas.forEach((row) => {
    lines.push('|' + row.join('') + '|');
  });
  lines.push('+' + '-'.repeat(width) + '+');
  lines.push('');

  // Legend
  lines.push('Legend:');
  lines.push('  S = Start anchor');
  lines.push('  E = End anchor');
  asset.strokes.forEach((_, i) => {
    lines.push(`  ${getStrokeCharacter(i)} = Stroke ${i}`);
  });
  lines.push('');

  // Stroke details
  lines.push('Stroke details:');
  asset.strokes.forEach((stroke, i) => {
    const verified = stroke.directionVerified ? 'verified' : 'unverified';
    lines.push(
      `  [${i}] ${stroke.centerline.length} points, ${stroke.qualityStatus}, direction ${verified}`,
    );
  });

  return lines.join('\n');
}

/**
 * Get a character to represent a stroke in the preview.
 */
function getStrokeCharacter(strokeIndex: number): string {
  const chars = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#', '@', '%', '+', '='];
  return chars[strokeIndex % chars.length]!;
}

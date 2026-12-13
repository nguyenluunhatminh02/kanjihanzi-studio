#!/usr/bin/env node
/**
 * Stroke data validation CLI (PRD 21.4).
 *
 * Commands:
 *   validate <dir>  - Validate all stroke assets in a directory
 *   preview <file>  - Preview a single stroke asset in terminal
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import type { CharacterStrokeData } from '@kanjihanzi/shared';
import { validateStrokeAsset } from './validator';
import { renderStrokePreview } from './preview';

interface StrokeAsset extends CharacterStrokeData {
  glyph: string;
  unicodeSequence: string;
  source?: {
    name: string;
    url?: string;
    license?: string;
    notes?: string;
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command) {
    printUsage();
    process.exit(1);
  }

  try {
    switch (command) {
      case 'validate':
        await handleValidate(args[1]);
        break;
      case 'preview':
        await handlePreview(args[1]);
        break;
      case 'help':
      case '--help':
      case '-h':
        printUsage();
        break;
      default:
        console.error(`Unknown command: ${command}`);
        printUsage();
        process.exit(1);
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

function printUsage(): void {
  console.log(`
Stroke Data Validation CLI (PRD 21.4)

Usage:
  stroke-data-cli validate <dir>   Validate all stroke assets in directory
  stroke-data-cli preview <file>   Preview a single stroke asset
  stroke-data-cli help             Show this help message

Examples:
  stroke-data-cli validate ./packages/stroke-data/seed/ja
  stroke-data-cli preview ./packages/stroke-data/seed/ja/kanji/4e00.json
`);
}

async function handleValidate(dirPath: string | undefined): Promise<void> {
  if (!dirPath) {
    console.error('Error: Directory path required');
    console.error('Usage: stroke-data-cli validate <dir>');
    process.exit(1);
  }

  const dirStat = await stat(dirPath);
  if (!dirStat.isDirectory()) {
    console.error(`Error: ${dirPath} is not a directory`);
    process.exit(1);
  }

  console.log(`Validating stroke assets in: ${dirPath}`);
  console.log('');

  const files = await findJsonFiles(dirPath);
  if (files.length === 0) {
    console.log('No JSON files found.');
    process.exit(0);
  }

  console.log(`Found ${files.length} JSON file(s)`);
  console.log('');

  let totalIssues = 0;
  let validCount = 0;
  let invalidCount = 0;
  let skippedCount = 0;

  for (const file of files) {
    try {
      const content = await readFile(file, 'utf-8');
      const parsed = JSON.parse(content) as Partial<StrokeAsset>;

      // Skip catalog/manifest files (e.g. seed index.json) that are not stroke assets.
      if (!Array.isArray(parsed.strokes)) {
        skippedCount++;
        console.log(`- ${file} (not a stroke asset, skipped)`);
        continue;
      }

      const result = validateStrokeAsset(parsed as StrokeAsset, file);

      if (result.valid) {
        validCount++;
        console.log(`✓ ${file}`);
      } else {
        invalidCount++;
        totalIssues += result.issues.length;
        console.log(`✗ ${file}`);
        result.issues.forEach((issue) => {
          const location = issue.strokeIndex !== undefined ? ` [stroke ${issue.strokeIndex}]` : '';
          console.log(`  - ${issue.code}${location}: ${issue.message}`);
        });
      }
    } catch (error) {
      invalidCount++;
      console.log(`✗ ${file}`);
      console.log(`  - PARSE_ERROR: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log('');
  console.log('='.repeat(60));
  console.log(`Validation complete:`);
  console.log(`  Valid:   ${validCount}`);
  console.log(`  Invalid: ${invalidCount}`);
  console.log(`  Skipped: ${skippedCount} (non-asset JSON)`);
  console.log(`  Issues:  ${totalIssues}`);
  console.log('='.repeat(60));

  if (invalidCount > 0) {
    process.exit(1);
  }
}

async function handlePreview(filePath: string | undefined): Promise<void> {
  if (!filePath) {
    console.error('Error: File path required');
    console.error('Usage: stroke-data-cli preview <file>');
    process.exit(1);
  }

  const fileStat = await stat(filePath);
  if (!fileStat.isFile()) {
    console.error(`Error: ${filePath} is not a file`);
    process.exit(1);
  }

  const content = await readFile(filePath, 'utf-8');
  const asset = JSON.parse(content) as StrokeAsset;

  const preview = renderStrokePreview(asset);
  console.log(preview);
}

async function findJsonFiles(dirPath: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    const entryStat = await stat(fullPath);

    if (entryStat.isDirectory()) {
      const subFiles = await findJsonFiles(fullPath);
      files.push(...subFiles);
    } else if (entryStat.isFile() && extname(entry.name) === '.json') {
      files.push(fullPath);
    }
  }

  return files;
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

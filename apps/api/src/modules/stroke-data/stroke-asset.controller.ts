import { Controller, Get, Header, Req, NotFoundException, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { isAbsolute, normalize, resolve, sep } from 'node:path';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

/**
 * Stroke asset static file controller.
 *
 * Serves immutable stroke geometry JSON files from a configured directory
 * (STROKE_ASSETS_DIR, default: apps/api/public/strokes). The directory is
 * resolved once at startup; paths are validated to prevent traversal.
 *
 * Responses carry long-lived cache headers (PRD section 26.4) because stroke
 * assets are versioned and immutable — a new dataset version produces a new
 * URL, so clients can cache forever.
 */
@Controller('strokes')
export class StrokeAssetController {
  private readonly assetsRoot: string;

  constructor() {
    const configured =
      process.env.STROKE_ASSETS_DIR || resolve(process.cwd(), 'apps/api/public/strokes');
    this.assetsRoot = resolve(configured);
  }

  @Get('*path')
  @ApiExcludeEndpoint()
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  async serveAsset(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    // Express 5 / Nest param shape for wildcards is unreliable across segment
    // counts; parse the path from the request URL after the controller prefix.
    const original = req.originalUrl || req.url || '';
    const marker = '/strokes/';
    const idx = original.indexOf(marker);
    let rawPath = idx >= 0 ? original.slice(idx + marker.length) : '';
    // Strip query/hash if present
    rawPath = rawPath.split('?')[0].split('#')[0];
    try {
      rawPath = decodeURIComponent(rawPath);
    } catch {
      // keep raw if malformed percent-encoding
    }

    // Guard against path traversal — reject anything that escapes the root.
    if (!rawPath || isAbsolute(rawPath)) {
      throw new NotFoundException('Asset not found');
    }
    const safePath = normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, '');
    if (safePath.startsWith('..')) {
      throw new NotFoundException('Asset not found');
    }
    const absolute = resolve(this.assetsRoot, safePath);
    // Prefix check must include the separator so `/root-sibling` cannot match `/root`.
    if (absolute !== this.assetsRoot && !absolute.startsWith(this.assetsRoot + sep)) {
      throw new NotFoundException('Asset not found');
    }
    if (!existsSync(absolute) || !statSync(absolute).isFile()) {
      throw new NotFoundException('Asset not found');
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const stream = createReadStream(absolute);
    await new Promise<void>((resolveStream, rejectStream) => {
      stream.pipe(res);
      stream.on('end', resolveStream);
      stream.on('error', rejectStream);
    });
  }
}

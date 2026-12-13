import {
  Controller,
  Get,
  Header,
  Param,
  NotFoundException,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { normalize, resolve } from 'node:path';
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
      process.env.STROKE_ASSETS_DIR ||
      resolve(process.cwd(), 'apps/api/public/strokes');
    this.assetsRoot = resolve(configured);
  }

  @Get('*path')
  @ApiExcludeEndpoint()
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  async serveAsset(
    @Param('path') assetPath: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    // Guard against path traversal — reject anything that escapes the root.
    const safePath = normalize(assetPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const absolute = resolve(this.assetsRoot, safePath);
    if (!absolute.startsWith(this.assetsRoot)) {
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

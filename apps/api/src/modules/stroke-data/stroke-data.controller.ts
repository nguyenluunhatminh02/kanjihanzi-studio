import { Controller, Get, Param, NotFoundException, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { StrokeDataResponse } from '@kanjihanzi/shared';
import { StrokeDataService } from './stroke-data.service';

/**
 * Stroke data controller (PRD section 20.5).
 * Public endpoint for retrieving published stroke data.
 * Admin endpoints for import/validate/publish moved to AdminController.
 *
 * Published stroke assets are immutable (PRD 26.4): responses carry long-lived
 * cache headers and an ETag derived from the asset checksum so CDNs and
 * browsers can cache them until a new asset version is published.
 */
@ApiTags('stroke-data')
@Controller()
export class StrokeDataController {
  constructor(private readonly strokeDataService: StrokeDataService) {}

  /**
   * GET /characters/:id/stroke-data
   * Get published stroke data for a character (public).
   */
  @Get('characters/:id/stroke-data')
  @ApiOperation({ summary: 'Get published stroke data for character' })
  @ApiResponse({ status: 200, description: 'Stroke data retrieved' })
  @ApiResponse({ status: 404, description: 'No published stroke data found' })
  async getCharacterStrokeData(
    @Param('id') characterId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: StrokeDataResponse }> {
    // Cache policy is set per outcome, never via @Header: Nest applies @Header
    // metadata before the handler runs, so a thrown NotFoundException would
    // inherit the immutable 1-year cache and poison CDN/browser caches with
    // "no such character" responses. Start with no-store, upgrade only on 200.
    res.setHeader('Cache-Control', 'no-store');

    const strokeData = await this.strokeDataService.getPublishedStrokeDataForCharacter(
      characterId,
      this.resolveRequestOrigin(req),
    );

    if (!strokeData) {
      throw new NotFoundException('No published stroke data found for this character');
    }

    // Published stroke payloads are immutable (PRD 26.4): a new dataset
    // version produces a new asset URL, so clients may cache until then.
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    // ETag from the immutable asset checksum enables cheap revalidation.
    if (strokeData.checksum) {
      res.setHeader('ETag', `"${strokeData.checksum}"`);
    }

    return { data: strokeData };
  }

  /**
   * Origin (scheme://host) the client used to reach this API. Used to build
   * absolute stroke asset URLs when PUBLIC_ASSET_BASE_URL is not configured.
   *
   * Only the direct Host header is honoured: forwarded headers are ignored so
   * a crafted `X-Forwarded-Host` cannot poison the long-lived public cache
   * (max-age=31536000, immutable) with asset URLs pointing at another host.
   * Deployments behind a TLS-terminating proxy should set
   * PUBLIC_ASSET_BASE_URL instead.
   */
  private resolveRequestOrigin(req: Request): string {
    const host = req.get('host');
    if (!host) {
      return '';
    }
    return `${req.protocol || 'http'}://${host}`;
  }
}

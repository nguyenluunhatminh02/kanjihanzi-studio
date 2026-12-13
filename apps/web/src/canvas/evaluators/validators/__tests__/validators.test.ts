/**
 * Tests for evaluation validators.
 *
 * Test scenarios:
 * - Correct stroke (all validators pass)
 * - Wrong order
 * - Reversed direction
 * - Missing/extra stroke
 * - Short tap (stroke too short)
 */

import { describe, expect, it } from 'vitest';
import type { NormalizedPoint } from '@kanjihanzi/shared';
import { CoverageValidator } from '../CoverageValidator';
import { DirectionValidator } from '../DirectionValidator';
import { EndpointMatcher } from '../EndpointMatcher';
import { LengthValidator } from '../LengthValidator';
import { StrokeCountValidator } from '../StrokeCountValidator';
import { StrokeOrderValidator } from '../StrokeOrderValidator';
import {
  createHorizontalStroke,
  createReferenceStroke,
  createUserStroke,
  createVerticalStroke,
} from './helpers';

describe('StrokeCountValidator', () => {
  it('should pass when stroke counts match', () => {
    const validator = new StrokeCountValidator();
    const userStrokes = [createHorizontalStroke('1'), createVerticalStroke('2')];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.countMatch).toBe(1);
  });

  it('should return STROKE_TOO_SHORT when user has fewer strokes', () => {
    const validator = new StrokeCountValidator();
    const userStrokes = [createHorizontalStroke('1')];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toContain('STROKE_TOO_SHORT');
    expect(result.metrics?.countMatch).toBe(0);
  });

  it('should return STROKE_TOO_LONG when user has more strokes', () => {
    const validator = new StrokeCountValidator();
    const userStrokes = [
      createHorizontalStroke('1'),
      createVerticalStroke('2'),
      createHorizontalStroke('3'),
    ];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toContain('STROKE_TOO_LONG');
    expect(result.metrics?.countMatch).toBe(0);
  });
});

describe('StrokeOrderValidator', () => {
  it('should pass when strokes are in correct order', () => {
    const validator = new StrokeOrderValidator();
    const userStrokes = [createHorizontalStroke('1'), createVerticalStroke('2')];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.orderCorrect).toBe(1);
  });

  it('should return WRONG_ORDER with first unexpected stroke and expected next', () => {
    const validator = new StrokeOrderValidator();
    // User draws reference stroke 1 (vertical) first, then reference stroke 0 (horizontal).
    const userStrokes = [createVerticalStroke('1'), createHorizontalStroke('2')];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toContain('WRONG_ORDER');
    expect(result.firstUnexpectedIndex).toBe(0);
    expect(result.expectedNextIndex).toBe(0);
    expect(result.actualMatchedIndex).toBe(1);
    expect(result.metrics?.orderCorrect).toBe(0);
  });

  it('should flag the first out-of-order stroke, not later ones', () => {
    const validator = new StrokeOrderValidator();
    // Expected order: horizontal (0), vertical (1), horizontal (2).
    // User draws: horizontal, horizontal, vertical -> stroke 1 matches ref 2 (or 0),
    // stroke 2 matches ref 1; the first violation is at user index 1.
    const userStrokes = [
      createHorizontalStroke('1', 0.3, 0.2, 0.8),
      createHorizontalStroke('2', 0.7, 0.2, 0.8),
      createVerticalStroke('3'),
    ];
    const referenceStrokes = [
      createReferenceStroke(0, [
        { x: 0.2, y: 0.3 },
        { x: 0.8, y: 0.3 },
      ]),
      createReferenceStroke(1, [
        { x: 0.5, y: 0.2 },
        { x: 0.5, y: 0.8 },
      ]),
      createReferenceStroke(2, [
        { x: 0.2, y: 0.7 },
        { x: 0.8, y: 0.7 },
      ]),
    ];

    const result = validator.validate({ userStrokes, referenceStrokes });

    expect(result.errors).toContain('WRONG_ORDER');
    expect(result.firstUnexpectedIndex).toBe(1);
    expect(result.expectedNextIndex).toBe(1);
  });
});

describe('DirectionValidator', () => {
  it('should pass when direction matches reference', () => {
    const validator = new DirectionValidator(0.7);
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.8);
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      { directionVerified: true },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.directionSimilarity).toBeGreaterThan(0.9);
  });

  it('should return WRONG_DIRECTION when direction is reversed', () => {
    const validator = new DirectionValidator(0.7);
    // User draws from right to left (reversed)
    const userStroke = createHorizontalStroke('1', 0.5, 0.8, 0.2);
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      { directionVerified: true },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('WRONG_DIRECTION');
    expect(result.metrics?.directionSimilarity).toBeLessThan(0);
  });

  it('should skip validation when directionVerified is false', () => {
    const validator = new DirectionValidator(0.7);
    const userStroke = createHorizontalStroke('1', 0.5, 0.8, 0.2); // reversed
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      { directionVerified: false },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.skipped).toBe(1);
  });
});

describe('EndpointMatcher', () => {
  it('should pass when endpoints match reference', () => {
    const validator = new EndpointMatcher(0.15, 0.15);
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.8);
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      {
        startAnchor: { x: 0.2, y: 0.5 },
        endAnchor: { x: 0.8, y: 0.5 },
      },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.startDistance).toBeLessThan(0.15);
    expect(result.metrics?.endDistance).toBeLessThan(0.15);
  });

  it('should return START_POINT_MISMATCH when start is far from reference', () => {
    const validator = new EndpointMatcher(0.15, 0.15);
    const userStroke = createHorizontalStroke('1', 0.5, 0.5, 0.8); // starts at 0.5 instead of 0.2
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      {
        startAnchor: { x: 0.2, y: 0.5 },
        endAnchor: { x: 0.8, y: 0.5 },
      },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('START_POINT_MISMATCH');
    expect(result.metrics?.startDistance).toBeGreaterThan(0.15);
  });

  it('should return END_POINT_MISMATCH when end is far from reference', () => {
    const validator = new EndpointMatcher(0.15, 0.15);
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.5); // ends at 0.5 instead of 0.8
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      {
        startAnchor: { x: 0.2, y: 0.5 },
        endAnchor: { x: 0.8, y: 0.5 },
      },
    );

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('END_POINT_MISMATCH');
    expect(result.metrics?.endDistance).toBeGreaterThan(0.15);
  });
});

describe('LengthValidator', () => {
  it('should pass when stroke length is within acceptable range', () => {
    const validator = new LengthValidator(0.7, 1.5);
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.8, 10);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.2, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.lengthRatio).toBeCloseTo(1, 1);
  });

  it('should return STROKE_TOO_SHORT for short tap', () => {
    const validator = new LengthValidator(0.7, 1.5);
    // Very short stroke (just 2 points close together)
    const userStroke = createUserStroke('1', [
      { x: 0.5, y: 0.5 },
      { x: 0.52, y: 0.5 },
    ]);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.2, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('STROKE_TOO_SHORT');
    expect(result.metrics?.lengthRatio).toBeLessThan(0.7);
  });

  it('should return STROKE_TOO_LONG when stroke is much longer than reference', () => {
    const validator = new LengthValidator(0.7, 1.5);
    // User draws a much longer stroke
    const userStroke = createHorizontalStroke('1', 0.5, 0.1, 0.9, 10);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.3, y: 0.5 },
      { x: 0.5, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('STROKE_TOO_LONG');
    expect(result.metrics?.lengthRatio).toBeGreaterThan(1.5);
  });
});

describe('CoverageValidator', () => {
  it('should pass when user stroke covers most of reference path', () => {
    const validator = new CoverageValidator(0.6, 0.1);
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.8, 20);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.2, y: 0.5 },
      { x: 0.4, y: 0.5 },
      { x: 0.6, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.metrics?.coverage).toBeGreaterThan(0.6);
  });

  it('should return INSUFFICIENT_COVERAGE when user stroke covers too little', () => {
    const validator = new CoverageValidator(0.6, 0.1);
    // User draws only a small portion
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.35, 10);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.2, y: 0.5 },
      { x: 0.4, y: 0.5 },
      { x: 0.6, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: userStroke.points as NormalizedPoint[],
    });

    expect(result.errors).toContain('INSUFFICIENT_COVERAGE');
    expect(result.metrics?.coverage).toBeLessThan(0.6);
  });

  it('should return INSUFFICIENT_COVERAGE for empty user stroke', () => {
    const validator = new CoverageValidator(0.6, 0.1);
    const userStroke = createUserStroke('1', []);
    const referenceStroke = createReferenceStroke(0, [
      { x: 0.2, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);

    const result = validator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: [],
    });

    expect(result.errors).toContain('INSUFFICIENT_COVERAGE');
    expect(result.metrics?.coverage).toBe(0);
  });
});

describe('Integration: Correct stroke scenario', () => {
  it('should pass all validators for a correctly drawn stroke', () => {
    // Create a well-drawn horizontal stroke
    const userStroke = createHorizontalStroke('1', 0.5, 0.2, 0.8, 15);
    const referenceStroke = createReferenceStroke(
      0,
      [
        { x: 0.2, y: 0.5 },
        { x: 0.35, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.65, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      {
        startAnchor: { x: 0.2, y: 0.5 },
        endAnchor: { x: 0.8, y: 0.5 },
        directionVerified: true,
      },
    );

    const normalizedPoints = userStroke.points as NormalizedPoint[];

    // Test each validator
    const directionValidator = new DirectionValidator(0.7);
    const directionResult = directionValidator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: normalizedPoints,
    });
    expect(directionResult.errors).toHaveLength(0);

    const endpointMatcher = new EndpointMatcher(0.15, 0.15);
    const endpointResult = endpointMatcher.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: normalizedPoints,
    });
    expect(endpointResult.errors).toHaveLength(0);

    const lengthValidator = new LengthValidator(0.7, 1.5);
    const lengthResult = lengthValidator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: normalizedPoints,
    });
    expect(lengthResult.errors).toHaveLength(0);

    const coverageValidator = new CoverageValidator(0.6, 0.1);
    const coverageResult = coverageValidator.validate({
      userStroke,
      referenceStroke,
      normalizedUserPoints: normalizedPoints,
    });
    expect(coverageResult.errors).toHaveLength(0);
  });
});

// Chinese mnemonic seed data — WaniKani-style English stories for high-frequency hanzi.
// Used by packages/db/prisma/seed.ts to populate characters.mnemonic (zh track).
// components[] is optional learner-facing decomposition metadata (not persisted yet).

export interface SeedMnemonicEntry {
  /** Short memorable English story helping learners recall the glyph. */
  mnemonic: string;
  /** Optional component decomposition of the glyph (learner-facing parts). */
  components?: string[];
}

/**
 * Keyed by glyph. Covers the 40 most common PUBLISHED Chinese characters
 * from the seed catalog. Stories are vivid and slightly silly on purpose —
 * memorable beats polite.
 */
export const zhSeedMnemonics: Record<string, SeedMnemonicEntry> = {
  的: {
    mnemonic:
      'a white target with a bright dot in the center — this is THE one, the possessive marker',
    components: ['白', '勺'],
  },
  一: { mnemonic: 'one horizontal line, drawn in one breath — no drama, just one' },
  二: { mnemonic: 'two horizontal lines stacked like a minimalist ladder' },
  是: {
    mnemonic: 'the sun walking under a roof, saying "yes, I am here"',
    components: ['日', '疋'],
  },
  不: { mnemonic: 'a tree with roots spreading out, but a barrier on top saying "no entry"' },
  了: { mnemonic: 'a child bending over, finished with their work and ready to go home' },
  我: {
    mnemonic: 'a hand holding a weapon, pointing at myself — "I am armed and ready"',
    components: ['手', '戈'],
  },
  在: {
    mnemonic: 'a sprout growing at the edge of the earth, located right where it belongs',
    components: ['𠂇', '土'],
  },
  有: {
    mnemonic: 'a moon hanging over a hand reaching up to grab it — "I have it!"',
    components: ['𠂇', '月'],
  },
  人: {
    mnemonic: 'a person mid-stride, one leg in front of the other, power-walking to noodles',
  },
  他: {
    mnemonic: 'a person standing beside a also-person marker — "he" is the other guy over there',
    components: ['亻', '也'],
  },
  这: {
    mnemonic: 'a walking person carrying a sign that says "this one right here"',
    components: ['文', '辶'],
  },
  个: {
    mnemonic: 'a person standing under a roof, one individual in their own little house',
    components: ['人', '丨'],
  },
  上: { mnemonic: 'a ground line with a sprout pointing proudly up above it' },
  下: { mnemonic: 'a ceiling line with a root growing determinedly down below it' },
  中: {
    mnemonic: 'an arrow shot straight through the middle of a target — bullseye',
    components: ['口', '丨'],
  },
  大: { mnemonic: 'a person throwing their arms wide open, shouting "THIS big!"' },
  小: { mnemonic: 'three little drips of paint falling in a row, each one shrinking shyly' },
  来: {
    mnemonic: 'a wheat plant arriving at the harvest festival, grains hanging heavy and ready',
  },
  去: {
    mnemonic: 'a person walking away from a house, leaving to go somewhere else',
    components: ['土', '厶'],
  },
  说: {
    mnemonic:
      'words flowing out of a mouth like water from a spring — speaking is releasing speech',
    components: ['讠', '兑'],
  },
  就: {
    mnemonic:
      'a capital city with a person standing at its gate, saying "this is exactly the place"',
    components: ['京', '尤'],
  },
  会: {
    mnemonic: 'people gathering under a roof for a meeting — together they can do anything',
    components: ['人', '云'],
  },
  好: {
    mnemonic: 'a woman holding a child — what could be better than that? Good!',
    components: ['女', '子'],
  },
  都: {
    mnemonic: 'a person pointing at a city — "all of that is the capital"',
    components: ['者', '阝'],
  },
  要: {
    mnemonic: 'a woman wearing a hat, demanding what she wants — she needs it now',
    components: ['覀', '女'],
  },
  到: {
    mnemonic: 'a knife arriving at its destination, cutting through to get there',
    components: ['至', '刂'],
  },
  着: {
    mnemonic: 'eyes watching something being worn — the aspect of continuing to look',
    components: ['羊', '目'],
  },
  看: {
    mnemonic: 'a hand shading eyes while looking into the distance — seeing clearly',
    components: ['手', '目'],
  },
  天: {
    mnemonic: 'a big person wearing a flat hat — the sky is just the ceiling above our heads',
    components: ['一', '大'],
  },
  时: {
    mnemonic: 'the sun standing at a temple, marking the hour of the day',
    components: ['日', '寸'],
  },
  年: {
    mnemonic:
      'a farmer hauling a huge bundle of rice plants home after a year of back-breaking work',
  },
  月: {
    mnemonic:
      'a crescent moon squeezing into a night shirt — its two middle lines are just belt loops',
  },
  日: { mnemonic: 'a sun sitting in a window frame, warming itself like a cat on a windowsill' },
  水: {
    mnemonic:
      'a little river splitting around a rock: one stream left, one stream right, one splash in the middle',
  },
  火: {
    mnemonic: 'a person doing a star-jump who caught fire mid-air and is now flailing dramatically',
  },
  木: { mnemonic: 'a tree standing with branches wide and roots digging into the dirt' },
  土: { mnemonic: 'a mound of dirt with a tiny sprout poking out the top of its little hill' },
  金: {
    mnemonic: 'a gold bar with two sparkles flying off it because it cannot stop shining',
  },
  石: {
    mnemonic: 'a cliff with a mouth carved into it — stone is the hard stuff you can shout at',
    components: ['厂', '口'],
  },
};

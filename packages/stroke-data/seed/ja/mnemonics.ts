// Japanese mnemonic seed data — WaniKani-style English stories for high-frequency kanji.
// Used by packages/db/prisma/seed.ts to populate characters.mnemonic (ja track).
// components[] is optional learner-facing decomposition metadata (not persisted yet).

export interface SeedMnemonicEntry {
  /** Short memorable English story helping learners recall the glyph. */
  mnemonic: string;
  /** Optional component decomposition of the glyph (learner-facing parts). */
  components?: string[];
}

/**
 * Keyed by glyph. Covers the 40 most common PUBLISHED Japanese characters
 * from the seed catalog. Stories are vivid and slightly silly on purpose —
 * memorable beats polite.
 */
export const jaSeedMnemonics: Record<string, SeedMnemonicEntry> = {
  日: { mnemonic: 'a sun sitting in a window frame, warming itself like a cat on a windowsill' },
  月: {
    mnemonic:
      'a crescent moon squeezing into a night shirt — its two middle lines are just belt loops',
  },
  火: {
    mnemonic: 'a person doing a star-jump who caught fire mid-air and is now flailing dramatically',
  },
  水: {
    mnemonic:
      'a little river splitting around a rock: one stream left, one stream right, one splash in the middle',
  },
  木: { mnemonic: 'a tree standing with branches wide and roots digging into the dirt' },
  金: {
    mnemonic: 'a gold bar with two sparkles flying off it because it cannot stop shining',
  },
  土: { mnemonic: 'a mound of dirt with a tiny sprout poking out the top of its little hill' },
  人: {
    mnemonic: 'a person mid-stride, one leg in front of the other, power-walking to noodles',
  },
  大: { mnemonic: 'a person throwing their arms wide open, shouting "THIS big!"' },
  小: { mnemonic: 'three little drips of paint falling in a row, each one shrinking shyly' },
  一: { mnemonic: 'one line, drawn in one breath — no drama, just one' },
  二: { mnemonic: 'two lines stacked like a ladder with only two rungs' },
  三: { mnemonic: 'three lines piled up like a three-tier birthday cake' },
  十: { mnemonic: 'a plus sign that got lost and now asks every number for directions' },
  年: {
    mnemonic:
      'a farmer hauling a huge bundle of rice plants home after a year of back-breaking work',
  },
  学: {
    mnemonic: 'a child sitting under a roof with hands up, catching knowledge being poured on them',
    components: ['冖', '子'],
  },
  生: {
    mnemonic: 'a sprout pushing up through freshly planted soil, still wearing its seed coat',
  },
  本: {
    mnemonic: 'a tree with a marker line slashed at its roots: THIS is where the tree starts',
    components: ['木', '一'],
  },
  国: {
    mnemonic: 'a treasure locked inside a box — the country crown jewels in a safe',
    components: ['囗', '玉'],
  },
  山: { mnemonic: 'three mountain peaks poking up, the middle one tallest and showing off' },
  川: {
    mnemonic: 'a river flowing between two banks, one curve on each side like parentheses',
  },
  田: { mnemonic: 'a rice field seen from a plane, neatly divided into four flooded squares' },
  中: {
    mnemonic: 'an arrow shot straight through the middle of a target — bullseye',
    components: ['口', '丨'],
  },
  上: { mnemonic: 'a ground line with a sprout pointing proudly up above it' },
  下: { mnemonic: 'a ceiling line with a root growing determinedly down below it' },
  口: {
    mnemonic: 'a wide-open mouth about to shout, or a doorway waiting for someone to walk through',
  },
  目: { mnemonic: 'an eye lying on its side, with two pupils staring straight back at you' },
  手: {
    mnemonic: 'a hand with four fingers splayed out and a thumb curling off to one side',
  },
  子: { mnemonic: 'a baby swaddled tight with one arm sticking out, yelling for attention' },
  行: {
    mnemonic:
      'a crossroads where one person walks on while another stands still at the intersection',
    components: ['彳', '亍'],
  },
  来: {
    mnemonic: 'a wheat plant arriving at the harvest festival, grains hanging heavy and ready',
  },
  出: {
    mnemonic: 'two mountains stacked on top of each other — climb out over both to leave',
  },
  力: { mnemonic: 'a flexed bicep bulging, or a plow digging hard into stubborn earth' },
  休: {
    mnemonic: 'a person leaning against a tree, arms folded, taking a well-earned nap',
    components: ['人', '木'],
  },
  天: {
    mnemonic: 'a big person wearing a flat hat — the sky is just the ceiling above our heads',
    components: ['一', '大'],
  },
  気: { mnemonic: 'steam rising from a rice bowl with two little sparks dancing above it' },
  風: {
    mnemonic: 'a low table with a bug inside being blown sideways by the wind',
    components: ['几', '虫'],
  },
  雨: {
    mnemonic: 'rain dripping down inside a window frame, four drops hanging from the top bar',
  },
  花: {
    mnemonic: 'grass blooming into a transformation — buds change themselves into color',
    components: ['艹', '化'],
  },
  分: {
    mnemonic: 'a knife slicing a cake into eight pieces — everyone gets one',
    components: ['八', '刀'],
  },
};

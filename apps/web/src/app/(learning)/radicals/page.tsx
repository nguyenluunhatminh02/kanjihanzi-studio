/**
 * Radicals directory (PRD section 8.1 / 8.2 Explore → Radicals).
 * Static grid of common Kangxi radicals used across Kanji and Hanzi.
 * Each card is a link into the character dictionary filtered by radical;
 * the dictionary query param is owned by the characters module.
 */

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Radicals",
  description:
    "Browse common Kanji and Hanzi radicals (bushou) by stroke count and meaning.",
};

interface RadicalEntry {
  /** Kangxi radical number. */
  id: number;
  glyph: string;
  strokes: number;
  meaning: string;
  pinyin: string;
}

/** Curated set of frequently encountered radicals (static MVP content). */
const COMMON_RADICALS: RadicalEntry[] = [
  { id: 1, glyph: "一", strokes: 1, meaning: "one", pinyin: "yī" },
  { id: 2, glyph: "丨", strokes: 1, meaning: "line", pinyin: "gǔn" },
  { id: 3, glyph: "丶", strokes: 1, meaning: "dot", pinyin: "diǎn" },
  { id: 4, glyph: "丿", strokes: 1, meaning: "slash", pinyin: "piě" },
  { id: 5, glyph: "乙", strokes: 1, meaning: "second", pinyin: "yǐ" },
  { id: 6, glyph: "亅", strokes: 1, meaning: "hook", pinyin: "jué" },
  { id: 7, glyph: "二", strokes: 2, meaning: "two", pinyin: "èr" },
  { id: 8, glyph: "人", strokes: 2, meaning: "person", pinyin: "rén" },
  { id: 10, glyph: "儿", strokes: 2, meaning: "son", pinyin: "ér" },
  { id: 11, glyph: "入", strokes: 2, meaning: "enter", pinyin: "rù" },
  { id: 12, glyph: "八", strokes: 2, meaning: "eight", pinyin: "bā" },
  { id: 14, glyph: "冂", strokes: 2, meaning: "border", pinyin: "jiōng" },
  { id: 15, glyph: "冖", strokes: 2, meaning: "cover", pinyin: "mì" },
  { id: 16, glyph: "冫", strokes: 2, meaning: "ice", pinyin: "bīng" },
  { id: 17, glyph: "几", strokes: 2, meaning: "table", pinyin: "jī" },
  { id: 18, glyph: "凵", strokes: 2, meaning: "container", pinyin: "kǎn" },
  { id: 19, glyph: "刀", strokes: 2, meaning: "knife", pinyin: "dāo" },
  { id: 20, glyph: "力", strokes: 2, meaning: "power", pinyin: "lì" },
  { id: 23, glyph: "勹", strokes: 2, meaning: "wrap", pinyin: "bāo" },
  { id: 24, glyph: "匕", strokes: 2, meaning: "dagger", pinyin: "bǐ" },
  { id: 25, glyph: "匚", strokes: 2, meaning: "box", pinyin: "fāng" },
  { id: 26, glyph: "十", strokes: 2, meaning: "ten", pinyin: "shí" },
  { id: 28, glyph: "卜", strokes: 2, meaning: "divination", pinyin: "bǔ" },
  { id: 30, glyph: "厂", strokes: 2, meaning: "cliff", pinyin: "hǎn" },
  { id: 32, glyph: "口", strokes: 3, meaning: "mouth", pinyin: "kǒu" },
  { id: 33, glyph: "囗", strokes: 3, meaning: "enclosure", pinyin: "wéi" },
  { id: 34, glyph: "土", strokes: 3, meaning: "earth", pinyin: "tǔ" },
  { id: 38, glyph: "士", strokes: 3, meaning: "scholar", pinyin: "shì" },
  { id: 40, glyph: "夂", strokes: 3, meaning: "go slowly", pinyin: "zhǐ" },
  { id: 41, glyph: "夕", strokes: 3, meaning: "evening", pinyin: "xī" },
  { id: 42, glyph: "大", strokes: 3, meaning: "big", pinyin: "dà" },
  { id: 44, glyph: "女", strokes: 3, meaning: "woman", pinyin: "nǚ" },
  { id: 46, glyph: "子", strokes: 3, meaning: "child", pinyin: "zǐ" },
  { id: 47, glyph: "宀", strokes: 3, meaning: "roof", pinyin: "mián" },
  { id: 49, glyph: "寸", strokes: 3, meaning: "inch", pinyin: "cùn" },
  { id: 51, glyph: "小", strokes: 3, meaning: "small", pinyin: "xiǎo" },
  { id: 52, glyph: "尢", strokes: 3, meaning: "lame", pinyin: "wāng" },
  { id: 54, glyph: "尸", strokes: 3, meaning: "corpse", pinyin: "shī" },
  { id: 55, glyph: "屮", strokes: 3, meaning: "sprout", pinyin: "chè" },
  { id: 56, glyph: "山", strokes: 3, meaning: "mountain", pinyin: "shān" },
  { id: 58, glyph: "川", strokes: 3, meaning: "river", pinyin: "chuān" },
  { id: 60, glyph: "工", strokes: 3, meaning: "work", pinyin: "gōng" },
  { id: 61, glyph: "己", strokes: 3, meaning: "self", pinyin: "jǐ" },
  { id: 64, glyph: "干", strokes: 3, meaning: "dry", pinyin: "gān" },
  { id: 66, glyph: "幺", strokes: 3, meaning: "tiny", pinyin: "yāo" },
  { id: 67, glyph: "广", strokes: 3, meaning: "wide", pinyin: "guǎng" },
  { id: 69, glyph: "廴", strokes: 3, meaning: "stride", pinyin: "yǐn" },
  { id: 70, glyph: "廾", strokes: 3, meaning: "hands joined", pinyin: "gǒng" },
  { id: 71, glyph: "弋", strokes: 3, meaning: "shoot", pinyin: "yì" },
  { id: 72, glyph: "弓", strokes: 3, meaning: "bow", pinyin: "gōng" },
  { id: 75, glyph: "彐", strokes: 3, meaning: "snout", pinyin: "jì" },
  { id: 76, glyph: "彡", strokes: 3, meaning: "bristle", pinyin: "shān" },
  { id: 77, glyph: "彳", strokes: 3, meaning: "step", pinyin: "chì" },
  { id: 85, glyph: "心", strokes: 4, meaning: "heart", pinyin: "xīn" },
  { id: 86, glyph: "戈", strokes: 4, meaning: "halberd", pinyin: "gē" },
  { id: 90, glyph: "手", strokes: 4, meaning: "hand", pinyin: "shǒu" },
  { id: 93, glyph: "攴", strokes: 4, meaning: "rap", pinyin: "pū" },
  { id: 96, glyph: "文", strokes: 4, meaning: "literature", pinyin: "wén" },
  { id: 97, glyph: "斗", strokes: 4, meaning: "dipper", pinyin: "dǒu" },
  { id: 98, glyph: "斤", strokes: 4, meaning: "axe", pinyin: "jīn" },
  { id: 102, glyph: "方", strokes: 4, meaning: "square", pinyin: "fāng" },
  { id: 104, glyph: "无", strokes: 4, meaning: "not", pinyin: "wú" },
  { id: 105, glyph: "日", strokes: 4, meaning: "sun", pinyin: "rì" },
  { id: 106, glyph: "曰", strokes: 4, meaning: "say", pinyin: "yuē" },
  { id: 109, glyph: "月", strokes: 4, meaning: "moon", pinyin: "yuè" },
  { id: 113, glyph: "木", strokes: 4, meaning: "tree", pinyin: "mù" },
  { id: 115, glyph: "欠", strokes: 4, meaning: "lack", pinyin: "qiàn" },
  { id: 116, glyph: "止", strokes: 4, meaning: "stop", pinyin: "zhǐ" },
  { id: 118, glyph: "歹", strokes: 4, meaning: "death", pinyin: "dǎi" },
  { id: 120, glyph: "殳", strokes: 4, meaning: "weapon", pinyin: "shū" },
  { id: 121, glyph: "毋", strokes: 4, meaning: "do not", pinyin: "wú" },
  { id: 123, glyph: "比", strokes: 4, meaning: "compare", pinyin: "bǐ" },
  { id: 124, glyph: "毛", strokes: 4, meaning: "fur", pinyin: "máo" },
  { id: 126, glyph: "氏", strokes: 4, meaning: "clan", pinyin: "shì" },
  { id: 127, glyph: "气", strokes: 4, meaning: "air", pinyin: "qì" },
  { id: 128, glyph: "水", strokes: 4, meaning: "water", pinyin: "shuǐ" },
  { id: 129, glyph: "火", strokes: 4, meaning: "fire", pinyin: "huǒ" },
  { id: 133, glyph: "爪", strokes: 4, meaning: "claw", pinyin: "zhǎo" },
  { id: 134, glyph: "父", strokes: 4, meaning: "father", pinyin: "fù" },
  { id: 135, glyph: "爻", strokes: 4, meaning: "divination", pinyin: "yáo" },
  { id: 136, glyph: "片", strokes: 4, meaning: "slice", pinyin: "piàn" },
  { id: 137, glyph: "牙", strokes: 4, meaning: "tooth", pinyin: "yá" },
  { id: 138, glyph: "牛", strokes: 4, meaning: "cow", pinyin: "niú" },
  { id: 139, glyph: "犬", strokes: 4, meaning: "dog", pinyin: "quǎn" },
  { id: 141, glyph: "玄", strokes: 5, meaning: "dark", pinyin: "xuán" },
  { id: 142, glyph: "玉", strokes: 5, meaning: "jade", pinyin: "yù" },
  { id: 145, glyph: "瓜", strokes: 5, meaning: "melon", pinyin: "guā" },
  { id: 146, glyph: "瓦", strokes: 5, meaning: "tile", pinyin: "wǎ" },
  { id: 148, glyph: "甘", strokes: 5, meaning: "sweet", pinyin: "gān" },
  { id: 149, glyph: "生", strokes: 5, meaning: "life", pinyin: "shēng" },
  { id: 151, glyph: "用", strokes: 5, meaning: "use", pinyin: "yòng" },
  { id: 152, glyph: "田", strokes: 5, meaning: "field", pinyin: "tián" },
  { id: 154, glyph: "疋", strokes: 5, meaning: "bolt of cloth", pinyin: "pǐ" },
  { id: 155, glyph: "疒", strokes: 5, meaning: "sickness", pinyin: "nè" },
  { id: 157, glyph: "癶", strokes: 5, meaning: "go", pinyin: "bō" },
  { id: 158, glyph: "白", strokes: 5, meaning: "white", pinyin: "bái" },
  { id: 159, glyph: "皮", strokes: 5, meaning: "skin", pinyin: "pí" },
  { id: 160, glyph: "皿", strokes: 5, meaning: "dish", pinyin: "mǐn" },
  { id: 162, glyph: "目", strokes: 5, meaning: "eye", pinyin: "mù" },
  { id: 163, glyph: "矛", strokes: 5, meaning: "spear", pinyin: "máo" },
  { id: 164, glyph: "矢", strokes: 5, meaning: "arrow", pinyin: "shǐ" },
  { id: 165, glyph: "石", strokes: 5, meaning: "stone", pinyin: "shí" },
  { id: 166, glyph: "示", strokes: 5, meaning: "show", pinyin: "shì" },
  { id: 169, glyph: "禾", strokes: 5, meaning: "grain", pinyin: "hé" },
  { id: 170, glyph: "穴", strokes: 5, meaning: "cave", pinyin: "xué" },
  { id: 172, glyph: "立", strokes: 5, meaning: "stand", pinyin: "lì" },
  { id: 174, glyph: "竹", strokes: 6, meaning: "bamboo", pinyin: "zhú" },
  { id: 175, glyph: "米", strokes: 6, meaning: "rice", pinyin: "mǐ" },
  { id: 177, glyph: "糸", strokes: 6, meaning: "silk", pinyin: "sī" },
  { id: 181, glyph: "网", strokes: 6, meaning: "net", pinyin: "wǎng" },
  { id: 184, glyph: "羊", strokes: 6, meaning: "sheep", pinyin: "yáng" },
  { id: 186, glyph: "羽", strokes: 6, meaning: "feather", pinyin: "yǔ" },
  { id: 188, glyph: "老", strokes: 6, meaning: "old", pinyin: "lǎo" },
  { id: 190, glyph: "而", strokes: 6, meaning: "and yet", pinyin: "ér" },
  { id: 193, glyph: "耳", strokes: 6, meaning: "ear", pinyin: "ěr" },
  { id: 195, glyph: "聿", strokes: 6, meaning: "brush", pinyin: "yù" },
  { id: 196, glyph: "肉", strokes: 6, meaning: "meat", pinyin: "ròu" },
  { id: 198, glyph: "臣", strokes: 6, meaning: "minister", pinyin: "chén" },
  { id: 199, glyph: "自", strokes: 6, meaning: "self", pinyin: "zì" },
  { id: 200, glyph: "至", strokes: 6, meaning: "arrive", pinyin: "zhì" },
  { id: 201, glyph: "臼", strokes: 6, meaning: "mortar", pinyin: "jiù" },
  { id: 204, glyph: "舌", strokes: 6, meaning: "tongue", pinyin: "shé" },
  { id: 205, glyph: "舛", strokes: 6, meaning: "oppose", pinyin: "chuǎn" },
  { id: 206, glyph: "舟", strokes: 6, meaning: "boat", pinyin: "zhōu" },
  { id: 209, glyph: "色", strokes: 6, meaning: "color", pinyin: "sè" },
  { id: 211, glyph: "艸", strokes: 6, meaning: "grass", pinyin: "cǎo" },
  { id: 212, glyph: "虍", strokes: 6, meaning: "tiger", pinyin: "hū" },
  { id: 213, glyph: "虫", strokes: 6, meaning: "insect", pinyin: "chóng" },
  { id: 214, glyph: "血", strokes: 6, meaning: "blood", pinyin: "xuè" },
];

/** Group radicals by stroke count for the sectioned grid. */
function groupByStrokes(radicals: RadicalEntry[]): Array<{
  strokes: number;
  items: RadicalEntry[];
}> {
  const map = new Map<number, RadicalEntry[]>();
  for (const radical of radicals) {
    const bucket = map.get(radical.strokes);
    if (bucket) bucket.push(radical);
    else map.set(radical.strokes, [radical]);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .sort(([a], [b]) => a - b)
    .map(([strokes, items]) => ({ strokes, items }));
}

const sections = groupByStrokes(COMMON_RADICALS);

export default function RadicalsPage() {
  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          Radicals
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Common radicals (bushou / bùshǒu) shared by Japanese Kanji and
          Chinese Hanzi. Browse by stroke count, then open the dictionary to
          find characters that use each radical.
        </p>
      </header>

      <nav aria-label="Jump to stroke count" className="mb-8">
        <ul className="flex flex-wrap gap-2">
          {sections.map(({ strokes }) => (
            <li key={strokes}>
              <a
                href={`#strokes-${strokes}`}
                className="inline-flex h-9 min-w-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {strokes}
                <span className="sr-only"> strokes</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {sections.map(({ strokes, items }) => (
        <section
          key={strokes}
          id={`strokes-${strokes}`}
          aria-labelledby={`strokes-${strokes}-heading`}
          className="mb-10 scroll-mt-24"
        >
          <h2
            id={`strokes-${strokes}-heading`}
            className="mb-4 text-lg font-semibold"
          >
            {strokes} stroke{strokes === 1 ? "" : "s"}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({items.length})
            </span>
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {items.map((radical) => (
              <li key={radical.id}>
                <Link
                  href={`/characters?radical=${radical.id}`}
                  className="flex h-full flex-col items-center justify-center gap-1 rounded-lg border bg-card p-3 text-center transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus:ring-offset-background"
                >
                  <span
                    aria-hidden="true"
                    className="text-3xl leading-none font-serif"
                  >
                    {radical.glyph}
                  </span>
                  <span className="sr-only">
                    Radical {radical.glyph}, {radical.meaning},{" "}
                    {radical.strokes} strokes
                  </span>
                  <span className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                    {radical.meaning}
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground/80">
                    {radical.pinyin}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="text-sm text-muted-foreground">
        {/* TODO(radicals-source): Replace with licensed dataset ingestion (PRD 21). */}
        Static MVP list of common radicals. Full Kangxi coverage arrives with
        the character data pipeline.
      </p>
    </div>
  );
}

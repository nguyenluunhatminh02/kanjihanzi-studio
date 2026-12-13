/**
 * Character catalog for the Chinese seed stroke dataset.
 *
 * Stroke counts follow standard modern glyph counts (GB/T for Simplified,
 * conventional Traditional counts). Entries are ordered beginner-first
 * so curriculum consumers can slice by index if desired.
 */

/** One catalog row: glyph identity plus expected stroke count. */
export interface CatalogEntry {
  glyph: string;
  /** Expected stroke count under the applicable writing standard. */
  strokeCount: number;
  /** Optional paired simplified glyph when this is a Traditional entry. */
  pairedSimplified?: string;
}

/**
 * ~100 beginner Simplified Hanzi (scriptVariant CHINESE_SIMPLIFIED,
 * writingStandard GB_standard).
 */
export const SIMPLIFIED_CATALOG: readonly CatalogEntry[] = [
  // Numerals & basic quantities
  { glyph: "一", strokeCount: 1 },
  { glyph: "二", strokeCount: 2 },
  { glyph: "三", strokeCount: 3 },
  { glyph: "四", strokeCount: 5 },
  { glyph: "五", strokeCount: 4 },
  { glyph: "六", strokeCount: 4 },
  { glyph: "七", strokeCount: 2 },
  { glyph: "八", strokeCount: 2 },
  { glyph: "九", strokeCount: 2 },
  { glyph: "十", strokeCount: 2 },
  { glyph: "百", strokeCount: 6 },
  { glyph: "千", strokeCount: 3 },
  { glyph: "万", strokeCount: 3 },
  // People & pronouns
  { glyph: "人", strokeCount: 2 },
  { glyph: "你", strokeCount: 7 },
  { glyph: "我", strokeCount: 7 },
  { glyph: "他", strokeCount: 5 },
  { glyph: "她", strokeCount: 6 },
  { glyph: "们", strokeCount: 5 },
  { glyph: "好", strokeCount: 6 },
  { glyph: "妈", strokeCount: 6 },
  { glyph: "爸", strokeCount: 8 },
  { glyph: "家", strokeCount: 10 },
  { glyph: "孩", strokeCount: 9 },
  { glyph: "名", strokeCount: 6 },
  // Body & basics
  { glyph: "口", strokeCount: 3 },
  { glyph: "手", strokeCount: 4 },
  { glyph: "头", strokeCount: 5 },
  { glyph: "目", strokeCount: 5 },
  { glyph: "心", strokeCount: 4 },
  // Nature
  { glyph: "天", strokeCount: 4 },
  { glyph: "地", strokeCount: 6 },
  { glyph: "山", strokeCount: 3 },
  { glyph: "水", strokeCount: 4 },
  { glyph: "火", strokeCount: 4 },
  { glyph: "木", strokeCount: 4 },
  { glyph: "日", strokeCount: 4 },
  { glyph: "月", strokeCount: 4 },
  { glyph: "风", strokeCount: 4 },
  { glyph: "云", strokeCount: 4 },
  { glyph: "雪", strokeCount: 11 },
  { glyph: "花", strokeCount: 7 },
  { glyph: "草", strokeCount: 9 },
  { glyph: "树", strokeCount: 9 },
  { glyph: "林", strokeCount: 8 },
  { glyph: "田", strokeCount: 5 },
  { glyph: "土", strokeCount: 3 },
  // Directions & space
  { glyph: "上", strokeCount: 3 },
  { glyph: "下", strokeCount: 3 },
  { glyph: "中", strokeCount: 4 },
  { glyph: "左", strokeCount: 5 },
  { glyph: "右", strokeCount: 5 },
  { glyph: "前", strokeCount: 9 },
  { glyph: "后", strokeCount: 6 },
  { glyph: "里", strokeCount: 7 },
  { glyph: "外", strokeCount: 5 },
  { glyph: "东", strokeCount: 5 },
  { glyph: "西", strokeCount: 6 },
  { glyph: "南", strokeCount: 9 },
  { glyph: "北", strokeCount: 5 },
  // Size & quality
  { glyph: "大", strokeCount: 3 },
  { glyph: "小", strokeCount: 3 },
  { glyph: "多", strokeCount: 6 },
  { glyph: "少", strokeCount: 4 },
  { glyph: "高", strokeCount: 10 },
  { glyph: "长", strokeCount: 4 },
  { glyph: "新", strokeCount: 13 },
  { glyph: "红", strokeCount: 6 },
  { glyph: "白", strokeCount: 5 },
  { glyph: "黑", strokeCount: 12 },
  // School & objects
  { glyph: "字", strokeCount: 6 },
  { glyph: "学", strokeCount: 8 },
  { glyph: "书", strokeCount: 4 },
  { glyph: "本", strokeCount: 5 },
  { glyph: "笔", strokeCount: 10 },
  { glyph: "纸", strokeCount: 7 },
  { glyph: "门", strokeCount: 3 },
  { glyph: "窗", strokeCount: 12 },
  { glyph: "房", strokeCount: 8 },
  { glyph: "车", strokeCount: 4 },
  { glyph: "国", strokeCount: 8 },
  { glyph: "桌", strokeCount: 10 },
  // Actions & verbs
  { glyph: "是", strokeCount: 9 },
  { glyph: "有", strokeCount: 6 },
  { glyph: "在", strokeCount: 6 },
  { glyph: "来", strokeCount: 7 },
  { glyph: "去", strokeCount: 5 },
  { glyph: "做", strokeCount: 11 },
  { glyph: "吃", strokeCount: 6 },
  { glyph: "喝", strokeCount: 12 },
  { glyph: "看", strokeCount: 9 },
  { glyph: "听", strokeCount: 7 },
  { glyph: "读", strokeCount: 10 },
  { glyph: "写", strokeCount: 5 },
  { glyph: "走", strokeCount: 7 },
  { glyph: "跑", strokeCount: 12 },
  { glyph: "飞", strokeCount: 3 },
  { glyph: "坐", strokeCount: 7 },
  { glyph: "站", strokeCount: 10 },
  { glyph: "爱", strokeCount: 10 },
  { glyph: "想", strokeCount: 13 },
  { glyph: "知", strokeCount: 8 },
  { glyph: "道", strokeCount: 12 },
  // Function words & questions
  { glyph: "的", strokeCount: 8 },
  { glyph: "了", strokeCount: 2 },
  { glyph: "不", strokeCount: 4 },
  { glyph: "很", strokeCount: 9 },
  { glyph: "也", strokeCount: 3 },
  { glyph: "和", strokeCount: 8 },
  { glyph: "这", strokeCount: 7 },
  { glyph: "那", strokeCount: 6 },
  { glyph: "什", strokeCount: 4 },
  { glyph: "么", strokeCount: 3 },
  { glyph: "哪", strokeCount: 9 },
  { glyph: "谁", strokeCount: 10 },
  { glyph: "几", strokeCount: 2 },
  { glyph: "体", strokeCount: 7 },
  // Time
  { glyph: "时", strokeCount: 7 },
  { glyph: "间", strokeCount: 7 },
  { glyph: "年", strokeCount: 6 },
  { glyph: "今", strokeCount: 4 },
  { glyph: "明", strokeCount: 8 },
];

/**
 * ~10 Traditional variants whose glyphs differ from Simplified
 * (scriptVariant CHINESE_TRADITIONAL, writingStandard BIG5_standard).
 */
export const TRADITIONAL_CATALOG: readonly CatalogEntry[] = [
  { glyph: "國", strokeCount: 11, pairedSimplified: "国" },
  { glyph: "學", strokeCount: 16, pairedSimplified: "学" },
  { glyph: "體", strokeCount: 23, pairedSimplified: "体" },
  { glyph: "們", strokeCount: 10, pairedSimplified: "们" },
  { glyph: "來", strokeCount: 8, pairedSimplified: "来" },
  { glyph: "書", strokeCount: 10, pairedSimplified: "书" },
  { glyph: "車", strokeCount: 7, pairedSimplified: "车" },
  { glyph: "門", strokeCount: 8, pairedSimplified: "门" },
  { glyph: "風", strokeCount: 9, pairedSimplified: "风" },
  { glyph: "雲", strokeCount: 12, pairedSimplified: "云" },
];

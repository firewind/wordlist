import { groupByTopic } from './words.js';

// 听写纸：白底两栏，每个词只有编号、提示和一条横线。坐标系同 PAGE（827×1170，约 0.25 毫米一格）
export const SHEET = { left: 56, right: 771, column: 340, number: 38, row: 46, first: 152, next: 60, bottom: 1110 };
const PROMPT_MIN = 90;
const PROMPT_MAX = 150; // 再宽，横线就不够写字了

/** 词条 → 听写纸。show 是纸上保留的语言：zh 看中文写英文，en 看英文写中文。顺序与单词表一致，方便对答案 */
export function layoutDictation({ title, entries, measure, show, grouped = true }) {
  const ordered = grouped ? groupByTopic(entries).flatMap((group) => group.entries) : entries;
  const prompts = ordered.map((entry) => (show === 'zh' ? entry.meaning : entry.word));
  const promptWidth = Math.min(PROMPT_MAX, Math.max(PROMPT_MIN, ...prompts.map((text) => measure(text) + 18)));
  return { kind: 'dictation', header: { title, show, count: entries.length }, promptWidth, pages: paginate(prompts) };
}

function paginate(prompts, start = 0) {
  const top = start === 0 ? SHEET.first : SHEET.next;
  const size = Math.floor((SHEET.bottom - top) / SHEET.row) * 2;
  const page = prompts.slice(start, start + size).map((prompt, i) => ({
    number: start + i + 1,
    prompt,
    x: i % 2 ? SHEET.right - SHEET.column : SHEET.left,
    y: top + Math.floor(i / 2) * SHEET.row,
  }));
  return start + size < prompts.length ? [page, ...paginate(prompts, start + size)] : [page];
}

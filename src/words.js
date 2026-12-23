import { RAW_DICT } from './dict.js';

export const TOPICS = RAW_DICT.map(([topic]) => topic);
export const OTHER = '其他词汇';
export const VERBS = '动词';
export const ADJECTIVES = '形容词';
export const POS_LIST = ['n.', 'v.', 'adj.', 'adv.', 'prep.', 'pron.', 'num.', 'conj.', 'int.', 'phr.'];
export const MAX_WORDS = 400;

const POS_RE = '(?:n|v|adj|adv|prep|pron|num|conj|int|phr)\\.';
const HAN = '\\u3400-\\u9fff';
export const key = (word) => word.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

export const DICT = new Map(
  RAW_DICT.flatMap(([topic, body]) => body.split(';').map((item) => {
    const [, word, pos, meaning] = item.trim().match(/^(.+?)=([a-z]+\.)(.+)$/);
    return [key(word), { word, pos, meaning, topic }];
  })).reverse(), // Map 里后写入的覆盖先写入的，倒序后「先出现的优先」
);

/** 把用户粘贴的文字拆成 [{word, pos?, meaning?}]，去重。支持「leaf」「leaf 树叶」「leaf n. 树叶」「leaf=n.树叶」 */
export function parseInput(text) {
  const line = new RegExp(`^(.*?)(?:[\\s=:：]+(${POS_RE}))?[\\s=:：]*([（(…]*[${HAN}].*)?$`, 'i');
  const items = splitItems(text).map((raw) => {
    const cleaned = raw.trim().replace(/^\d+\s*[.、)）]\s*/, '');
    const [, head, pos, meaning] = cleaned.match(line);
    return {
      word: head.replace(/[(（].*$/, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\d]+|[^\p{L}\d.]+$/gu, ''),
      pos: pos?.toLowerCase(),
      meaning: meaning?.trim(),
    };
  }).filter(({ word }) => /[a-z]/i.test(word));
  const firstIndex = new Map(items.map((item, i) => [key(item.word), i]).reverse());
  return items.filter((item, i) => firstIndex.get(key(item.word)) === i);
}

/** 逗号、顿号、分号、换行都算分隔；但中文释义里的「，；、」和括号内的不算 */
function splitItems(text) {
  return text.split(/\n|\t{2,}|[,，;；、](?=\s*(?:\d+\s*[.、)）]\s*)?[A-Za-z]|\s*$|\s*\n)/);
}

const FORMS = [
  [/ies$/, 'y', '复数', 'n.'], [/(s|x|z|ch|sh|o)es$/, '$1', '复数', 'n.'], [/([^s])s$/, '$1', '复数', 'n.'],
  [/ying$/, 'ie', '进行时', 'v.'], [/(.)\1ing$/, '$1', '进行时', 'v.'], [/ing$/, '', '进行时', 'v.'], [/ing$/, 'e', '进行时', 'v.'],
  [/ied$/, 'y', '过去式', 'v.'], [/(.)\1ed$/, '$1', '过去式', 'v.'], [/ed$/, '', '过去式', 'v.'], [/d$/, '', '过去式', 'v.'],
];

function lookupForm(word, dict = DICT) {
  for (const [ending, base, label, pos] of FORMS) {
    const found = ending.test(word) && dict.get(word.replace(ending, base));
    if (!found) continue;
    if (found.pos === pos) return { ...found, meaning: `${found.meaning}（${label}）` };
    if (label === '复数' && found.pos === 'v.') return found; // runs → 跑
  }
  return undefined;
}

/** 一个单词 → 完整词条。more 是可选的大词典；都查不到时 meaning 为空，并给出相近拼写 */
export function resolve(item, more) {
  const found = DICT.get(key(item.word)) ?? lookupForm(key(item.word));
  if (item.meaning) {
    const pos = item.pos ?? found?.pos ?? (item.word.includes(' ') ? 'phr.' : 'n.');
    return { word: item.word, pos, meaning: item.meaning, topic: topicFor(found, pos) };
  }
  if (found) return { ...found, word: DICT.has(key(item.word)) ? found.word : item.word };
  const extra = more?.get(key(item.word));
  const extraForm = !extra && more && lookupForm(key(item.word), more);
  if (extraForm) return { ...extraForm, word: item.word, topic: topicFor(undefined, extraForm.pos) };
  if (extra) return { ...extra, topic: topicFor(undefined, extra.pos) };
  return { word: item.word, pos: item.pos ?? '', meaning: '', topic: OTHER, suggestion: suggest(item.word) };
}

/** 用户改了词性时，动词表和形容词表里的词要换表，其余主题不变 */
function topicFor(found, pos) {
  const byPos = pos === 'v.' ? VERBS : OTHER;
  if (!found) return byPos;
  const boundToPos = { [VERBS]: 'v.', [ADJECTIVES]: 'adj.' }[found.topic];
  return boundToPos && boundToPos !== pos ? byPos : found.topic;
}

export function suggest(word) {
  const target = key(word);
  if (target.length < 4) return undefined;
  const limit = target.length > 5 ? 2 : 1;
  const ranked = [...DICT.keys()]
    .filter((candidate) => Math.abs(candidate.length - target.length) <= limit)
    .map((candidate) => [distance(target, candidate), candidate])
    .filter(([d]) => d <= limit)
    .sort(([a], [b]) => a - b);
  return ranked.length ? DICT.get(ranked[0][1]).word : undefined;
}

/** 编辑距离，相邻字母写反（peroid/period）只算 1 步 */
function distance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

const IRREGULAR = {
  good: ['better', 'the best'], bad: ['worse', 'the worst'], little: ['less', 'the least'],
  shy: ['shyer', 'the shyest'], clever: ['cleverer', 'the cleverest'], simple: ['simpler', 'the simplest'],
  gentle: ['gentler', 'the gentlest'], narrow: ['narrower', 'the narrowest'], polite: ['politer', 'the politest'],
  quiet: ['quieter', 'the quietest'],
};
const ALWAYS_MORE = new Set(['tired', 'bored', 'scared', 'slippery', 'special', 'fine art']);

/** 形容词 → [比较级, 最高级]，只用于自建词典里「形容词」表的词 */
export function compare(word) {
  const w = word.toLowerCase();
  if (IRREGULAR[w]) return IRREGULAR[w];
  const syllables = (w.replace(/e$/, '').match(/[aeiouy]+/g) ?? []).length;
  if (ALWAYS_MORE.has(w)) return [`more ${w}`, `the most ${w}`];
  if (/[^aeiou]y$/.test(w)) return [w.replace(/y$/, 'ier'), `the ${w.replace(/y$/, 'iest')}`];
  if (syllables > 1) return [`more ${w}`, `the most ${w}`];
  const stem = /[^aeiou][aeiou][bdgmnpt]$/.test(w) ? w + w.at(-1) : w.replace(/e$/, '');
  return [`${stem}er`, `the ${stem}est`];
}

/** 词条按主题分组，主题顺序与手册一致，组内保持用户输入顺序 */
export function groupByTopic(entries) {
  return TOPICS
    .map((topic) => ({ topic, entries: entries.filter((entry) => entry.topic === topic) }))
    .filter(({ entries: list }) => list.length > 0);
}

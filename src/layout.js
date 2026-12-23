import { ADJECTIVES, compare, groupByTopic } from './words.js';

// 坐标系取手册 PDF 渲染成 827×1170 时量到的位置
export const PAGE = { width: 827, height: 1170 };
export const TABLE = { left: 117, right: 710, row: 44, gap: 24 };
const FLAT_TITLE = 'Word List'; // 不分类时唯一一张表的表头
const TOP = 122;
const BOTTOM = 1070;
const POS_NAMES = {
  'n.': '名词', 'v.': '动词', 'adj.': '形容词', 'adv.': '副词', 'pron.': '代词', 'prep.': '介词',
  'num.': '数词', 'conj.': '连词', 'int.': '感叹词', 'phr.': '短语',
};

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** 一个主题 → 表头行 + 数据行 */
function toRows({ topic, entries }) {
  if (topic === ADJECTIVES) {
    return {
      heads: [{ kind: 'title', text: topic }, { kind: 'adjHead' }],
      body: entries.map((e) => ({ kind: 'adj', cells: [e.word, e.meaning, ...compare(e.word)] })),
    };
  }
  return {
    heads: [{ kind: 'title', text: topic }],
    body: chunk(entries, 2).map((pair) => ({ kind: 'pair', entries: pair })),
  };
}

/** 词条 → 页面数组；每页是若干「表格片段」。measure(text) 返回正文字号下的宽度 */
export function layout({ title, entries, measure, grouped = true }) {
  const abbreviations = Object.entries(POS_NAMES).filter(([pos]) => entries.some((e) => e.pos === pos));
  const header = { title, grouped, count: entries.length, abbreviations: chunk(abbreviations, 3) };
  const state = { pages: [[]], y: 300 + header.abbreviations.length * 40 };
  const groups = grouped ? groupByTopic(entries) : [{ topic: FLAT_TITLE, entries }];
  const end = groups.reduce((acc, group) => placeTable(acc, group, measure), state);
  return { header, pages: end.pages };
}

function placeTable(state, group, measure) {
  const { heads, body } = toRows(group);
  const columns = group.topic === ADJECTIVES ? [96, 142, 165, 190] : pairColumns(group.entries, measure);
  const fits = (y) => Math.floor((BOTTOM - y) / TABLE.row);
  const needed = heads.length + Math.min(2, body.length);
  const start = fits(state.y) >= needed ? state : { pages: [...state.pages, []], y: TOP };
  const place = ({ pages, y }, rows) => {
    const now = rows.slice(0, fits(y));
    const rest = rows.slice(now.length);
    const next = [...pages.slice(0, -1), [...pages.at(-1), { y, columns, rows: now }]];
    if (rest.length) return place({ pages: [...next, []], y: TOP }, rest);
    return { pages: next, y: y + now.length * TABLE.row + TABLE.gap };
  };
  return place(start, [...heads, ...body]);
}

/** 六列宽度：词性固定，其余按内容分，保证总宽不变 */
function pairColumns(entries, measure) {
  const pos = 52;
  const total = TABLE.right - TABLE.left - pos * 2;
  const widest = (side, field) => Math.max(70, ...entries.filter((_, i) => i % 2 === side).map((e) => measure(e[field]) + 18));
  const wants = [widest(0, 'word'), widest(0, 'meaning'), widest(1, 'word'), widest(1, 'meaning')];
  const sum = wants.reduce((a, b) => a + b, 0);
  const widths = sum > total ? shareWidth(wants, total) : wants.map((w) => w + (total - sum) / 4);
  return [widths[0], pos, widths[1], widths[2], pos, widths[3]];
}

/** 放不下时：窄列保持原宽，只压缩超过平均值的宽列 */
function shareWidth(wants, total) {
  const ascending = wants.map((want, index) => ({ want, index })).sort((a, b) => a.want - b.want);
  const { widths } = ascending.reduce(({ left, widths: done }, { want, index }, i) => {
    const width = Math.min(want, left / (wants.length - i));
    return { left: left - width, widths: { ...done, [index]: width } };
  }, { left: total, widths: {} });
  return wants.map((_, index) => widths[index]);
}

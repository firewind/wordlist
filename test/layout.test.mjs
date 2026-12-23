import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, TABLE } from '../src/layout.js';
import { parseInput, resolve } from '../src/words.js';
import { encodeState, decodeState } from '../src/link.js';
import { buildPdf } from '../src/pdf.js';
import { SAMPLE } from '../src/sample.js';

const measure = (t) => t.length * 10;
const entriesOf = (text) => parseInput(text).map((i) => resolve(i));
const placed = (pages) => pages.flat().flatMap((t) => t.rows).reduce((n, r) => n + (r.kind === 'pair' ? r.entries.length : r.kind === 'adj' ? 1 : 0), 0);

test('每个词都排进页面，且不越过页底', () => {
  const many = Array.from({ length: 300 }, (_, i) => `w${'abcdefghij'[i % 10]}${i} 词`).join('\n');
  for (const text of [SAMPLE, 'cat', many]) {
    const entries = entriesOf(text);
    const { pages } = layout({ title: 't', entries, measure });
    assert.equal(placed(pages), entries.length);
    for (const t of pages.flat()) {
      assert.ok(t.rows.length > 0);
      assert.ok(t.y + t.rows.length * TABLE.row <= 1070);
      assert.ok(Math.abs(t.columns.reduce((a, b) => a + b, 0) - 593) < 0.01);
      assert.notEqual(t.rows.at(-1).kind, 'title');
    }
  }
});
test('超长单词不挤压旁边的短列', () => {
  const [[table]] = layout({ title: 't', entries: entriesOf(`qqq 猫\n${'x'.repeat(60)} 词`), measure }).pages;
  assert.equal(table.columns[0], 70);
  assert.ok(Math.abs(table.columns.reduce((a, b) => a + b, 0) - 593) < 0.01);
});
test('不分类：只有一张表，按输入顺序排', () => {
  const entries = entriesOf(SAMPLE);
  const { header, pages } = layout({ title: 't', entries, measure, grouped: false });
  const rows = pages.flat().flatMap((t) => t.rows);
  assert.equal(header.grouped, false);
  assert.equal(rows.filter((r) => r.kind === 'title').length, 1);
  assert.equal(rows.some((r) => r.kind === 'adj'), false);
  assert.deepEqual(rows.filter((r) => r.kind === 'pair').flatMap((r) => r.entries.map((e) => e.word)), entries.map((e) => e.word));
});
test('链接记住是否分类，旧链接仍按主题分', () => {
  const items = parseInput('leaf');
  assert.equal(decodeState(encodeState({ title: 't', items, grouped: false })).grouped, false);
  assert.equal(decodeState(encodeState({ title: 't', items, grouped: true })).grouped, true);
  assert.equal(decodeState('#t=a&w=leaf').grouped, true);
});
test('链接往返不丢内容', () => {
  const items = parseInput('leaf, put out, zyzzyva n. 象鼻虫；虫 & 子');
  const back = decodeState(encodeState({ title: '第1课 & 复习', items }));
  assert.equal(back.title, '第1课 & 复习');
  assert.deepEqual(parseInput(back.text), items);
});
test('PDF 交叉引用表位置正确', async () => {
  const jpeg = `data:image/jpeg;base64,${Buffer.from([255, 216, 255, 217]).toString('base64')}`;
  const raw = Buffer.from(await buildPdf([jpeg, jpeg], { width: 1, height: 1 }).arrayBuffer()).toString('latin1');
  const offsets = [...raw.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  assert.equal(offsets.length, 8);
  offsets.forEach((o, i) => assert.ok(raw.slice(o).startsWith(`${i + 1} 0 obj`)));
  assert.ok(raw.slice(Number(raw.match(/startxref\n(\d+)/)[1])).startsWith('xref'));
});

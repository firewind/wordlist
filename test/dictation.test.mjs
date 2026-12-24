import test from 'node:test';
import assert from 'node:assert/strict';
import { SHEET, layoutDictation } from '../src/dictation.js';
import { groupByTopic, parseInput, resolve } from '../src/words.js';
import { decodeState, encodeState } from '../src/link.js';
import { SAMPLE } from '../src/sample.js';

const measure = (t) => t.length * 10;
const entriesOf = (text) => parseInput(text).map((i) => resolve(i));
const sheet = (text, options) => layoutDictation({ title: 't', entries: entriesOf(text), measure, show: 'zh', ...options });

test('只有中文：纸上不出现英文答案；只有英文：不出现中文', () => {
  const entries = entriesOf(SAMPLE);
  const zh = sheet(SAMPLE, { grouped: false });
  const en = sheet(SAMPLE, { grouped: false, show: 'en' });
  assert.deepEqual(zh.pages.flat().map((i) => i.prompt), entries.map((e) => e.meaning));
  assert.deepEqual(en.pages.flat().map((i) => i.prompt), entries.map((e) => e.word));
  assert.doesNotMatch(JSON.stringify(zh.pages), /leaf|elephant/);
  assert.doesNotMatch(JSON.stringify(en.pages), /[\u3400-\u9fff]/);
});
test('听写纸顺序与单词表一致，编号连续', () => {
  const items = sheet(SAMPLE, { show: 'en', grouped: true }).pages.flat();
  const expected = groupByTopic(entriesOf(SAMPLE)).flatMap((g) => g.entries.map((e) => e.word));
  assert.deepEqual(items.map((i) => i.prompt), expected);
  assert.deepEqual(items.map((i) => i.number), expected.map((_, i) => i + 1));
});
test('听写纸不越过页边，横线够写字', () => {
  const many = Array.from({ length: 300 }, (_, i) => `w${i} ${'很长的意思'.repeat((i % 5) + 1)}`).join('\n');
  for (const text of ['cat', SAMPLE, many]) {
    const { pages, promptWidth } = sheet(text);
    assert.equal(pages.flat().length, entriesOf(text).length);
    assert.ok(SHEET.column - SHEET.number - promptWidth >= 150);
    for (const page of pages) {
      assert.ok(page.length > 0);
      assert.ok(page.every((i) => i.y + SHEET.row <= SHEET.bottom && i.x + SHEET.column <= SHEET.right));
    }
  }
  assert.equal(sheet(SAMPLE).pages.length, 2);
});
test('链接记住显示内容，旧链接和无效值都显示中英文', () => {
  const items = parseInput('leaf');
  for (const show of ['both', 'zh', 'en']) assert.equal(decodeState(encodeState({ title: 't', items, show })).show, show);
  assert.equal(decodeState('#t=a&w=leaf').show, 'both');
  assert.equal(decodeState('#t=a&s=xx&w=leaf').show, 'both');
});

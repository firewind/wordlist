import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, resolve, suggest, compare, groupByTopic, DICT } from '../src/words.js';
import { parseMore } from '../src/more.js';
import { RAW_DICT } from '../src/dict.js';
import { SAMPLE } from '../src/sample.js';

const words = (text) => parseInput(text).map((i) => i.word);
const one = (text) => resolve(parseInput(text)[0]);

test('首批单词：一个不少、全部有释义', () => {
  const expected = SAMPLE.split(',').map((w) => w.trim().replace(/\(.*/, ''));
  assert.deepEqual(words(SAMPLE), expected);
  const entries = parseInput(SAMPLE).map((i) => resolve(i));
  assert.deepEqual(entries.filter((e) => !e.meaning), []);
  assert.equal(groupByTopic(entries).flatMap((g) => g.entries).length, expected.length);
});
test('各种分隔符、编号、重复', () => {
  assert.deepEqual(words('leaf，leaves、put out；cat\ndog\n1. pig\n2、hen\nCat'), ['leaf', 'leaves', 'put out', 'cat', 'dog', 'pig', 'hen']);
  assert.deepEqual(words(''), []);
  assert.deepEqual(words('树叶, 123'), []);
  assert.deepEqual(words("o'clock, t-shirt, a.m., café"), ["o'clock", 't-shirt', 'a.m.', 'café']);
});
test('自带释义优先，释义内的中文标点不拆词', () => {
  assert.deepEqual(one('leaf n. 叶子，叶片'), { word: 'leaf', pos: 'n.', meaning: '叶子，叶片', topic: 'World Around Us' });
  assert.equal(one('zyzzyva 象鼻虫').meaning, '象鼻虫');
  assert.equal(one('gallop=v.飞奔').topic, '动词');
  assert.deepEqual(parseInput('miss v. 想念；错过, cat 猫').map((i) => i.meaning), ['想念；错过', '猫']);
  assert.equal(one('grandson n. （外）孙子').meaning, '（外）孙子');
});
test('词形变化', () => {
  assert.equal(one('cats').meaning, '猫（复数）');
  assert.equal(one('butterflies').meaning, '蝴蝶（复数）');
  assert.equal(one('running').meaning, '跑（进行时）');
  assert.equal(one('talked').meaning, '交谈（过去式）');
});
test('拼错给建议，不会悄悄替换', () => {
  assert.equal(suggest('peroid'), 'period');
  assert.equal(suggest('elefant'), 'elephant');
  const entry = one('elefant');
  assert.equal(entry.meaning, ''); assert.equal(entry.word, 'elefant');
});
test('大词典只补自带词典没有的词', () => {
  const more = parseMore('leaf\tn.\t别的意思\nastonish\tv.\t使惊讶\n');
  assert.equal(resolve({ word: 'leaf' }, more).meaning, '树叶（单数）');
  assert.deepEqual(resolve({ word: 'Astonish' }, more), { word: 'astonish', pos: 'v.', meaning: '使惊讶', topic: '动词' });
  assert.equal(resolve({ word: 'astonished' }, more).meaning, '使惊讶（过去式）');
  assert.equal(resolve({ word: 'qzx' }, more).meaning, '');
});
test('比较级', () => {
  assert.deepEqual(compare('big'), ['bigger', 'the biggest']);
  assert.deepEqual(compare('tiny'), ['tinier', 'the tiniest']);
  assert.deepEqual(compare('fine'), ['finer', 'the finest']);
  assert.deepEqual(compare('clean'), ['cleaner', 'the cleanest']);
  assert.deepEqual(compare('fantastic'), ['more fantastic', 'the most fantastic']);
});
test('词典格式完整', () => {
  for (const [topic, body] of RAW_DICT) for (const item of body.split(';')) assert.match(item.trim(), /^[^=]+=(n|v|adj|adv|prep|pron|num|conj|int|phr)\.\S+$/, topic);
  assert.ok(DICT.size > 1500, `size ${DICT.size}`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout.js';
import { layoutDictation } from '../src/dictation.js';
import { createMeasure, renderPages } from '../src/render.js';
import { parseInput, resolve } from '../src/words.js';
import { SAMPLE } from '../src/sample.js';

/** 假画布：只记下写了哪些字，够查出画图时的报错和漏字 */
function fakeCanvas(written) {
  const methods = { measureText: (text) => ({ width: text.length * 10 }), fillText: (text) => written.push(text) };
  const context = new Proxy({}, { get: (target, name) => target[name] ?? methods[name] ?? (() => {}) });
  return { createElement: () => ({ getContext: () => context, toDataURL: () => 'data:image/jpeg;base64,' }) };
}

test('三种显示方式都能画出来，听写纸上没有答案', () => {
  const entries = parseInput(SAMPLE).map((item) => resolve(item));
  const draw = (show) => {
    const written = [];
    globalThis.document = fakeCanvas(written);
    const options = { title: 't', entries, measure: createMeasure() };
    const sheet = show === 'both' ? layout(options) : layoutDictation({ ...options, show });
    assert.equal(renderPages(sheet).length, sheet.pages.length);
    return written.join('\n');
  };
  assert.match(draw('both'), /elephant[\s\S]*大象|大象[\s\S]*elephant/);
  assert.match(draw('zh'), /大象/);
  assert.doesNotMatch(draw('zh'), /elephant/);
  assert.match(draw('en'), /elephant/);
  assert.doesNotMatch(draw('en'), /大象/);
});

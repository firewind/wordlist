import { key } from './words.js';

let cache; // 整个使用过程只加载一次

export function parseMore(text) {
  return new Map(text.split('\n').filter(Boolean).map((line) => {
    const [word, pos, meaning] = line.split('\t');
    return [key(word), { word, pos, meaning }];
  }));
}

/** 大词典：只有遇到自带词典没有的词才加载 */
export function loadMore() {
  cache ??= fetch('more.txt').then((response) => {
    if (!response.ok) throw new Error(`大词典加载失败：${response.status}`);
    return response.text();
  }).then(parseMore).catch((error) => {
    cache = undefined; // 下次生成时重试
    throw error;
  });
  return cache;
}

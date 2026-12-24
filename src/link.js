const SHOW = ['both', 'zh', 'en']; // 纸上显示：中英都有、只有中文、只有英文

/** 单词表的全部内容都放在网址 # 后面：不经过服务器，发链接就等于发单词表 */
export function encodeState({ title, items, grouped = true, show = 'both' }) {
  const words = items.map(({ word, pos, meaning }) => (meaning ? `${word}=${pos ?? ''}${meaning}` : word)).join('\n');
  return `#${new URLSearchParams({ t: title, ...(grouped ? {} : { g: '0' }), ...(show === 'both' ? {} : { s: show }), w: words })}`;
}

export function decodeState(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return {
    title: params.get('t') ?? '',
    text: params.get('w') ?? '',
    grouped: params.get('g') !== '0',
    show: SHOW.find((value) => value === params.get('s')) ?? 'both',
  };
}

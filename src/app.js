import { MAX_WORDS, POS_LIST, parseInput, resolve } from './words.js';
import { PAGE, layout } from './layout.js';
import { layoutDictation } from './dictation.js';
import { SCALE, createMeasure, renderPages } from './render.js';
import { buildPdf } from './pdf.js';
import { decodeState, encodeState } from './link.js';
import { SAMPLE } from './sample.js';
import { loadMore } from './more.js';

const DEFAULT_TITLE = '我的单词表';
const STORE_KEY = 'wordlist:last';
const INSTALLED = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IN_WECHAT = /MicroMessenger/i.test(navigator.userAgent);
const $ = (id) => document.getElementById(id);
const measure = createMeasure();
let current = { title: DEFAULT_TITLE, items: [], images: [] };

function element(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function notify(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}

let latest = 0; // 只让最后一次生成更新页面

/** 先用自带词典立即出表；有查不到的词，再加载大词典补一遍 */
async function generate(items, { scroll = false } = {}) {
  if (!items.length) return notify('请先输入英文单词');
  if (items.length > MAX_WORDS) return notify(`一次最多 ${MAX_WORDS} 个单词，现在有 ${items.length} 个`);
  latest += 1;
  const run = latest;
  const entries = items.map((item) => resolve(item));
  const incomplete = entries.some((entry) => !entry.meaning);
  if (!draw(items, entries, incomplete)) return undefined;
  if (scroll) $('result').scrollIntoView({ behavior: 'smooth' });
  if (!incomplete) return undefined;
  try {
    const more = await loadMore();
    if (run === latest) draw(items, items.map((item) => resolve(item, more)), false);
  } catch (error) {
    console.error(error);
    if (run !== latest) return undefined;
    draw(items, entries, false);
    notify('大词典没加载成功，查不到的词请先手动补');
  }
  return undefined;
}

function draw(items, entries, searching) {
  const title = $('title').value.trim() || DEFAULT_TITLE;
  const grouped = !$('flat').checked;
  const show = $('form').elements.show.value;
  try {
    const sheet = show === 'both'
      ? layout({ title, entries, measure, grouped })
      : layoutDictation({ title, entries, measure, grouped, show });
    const images = renderPages(sheet);
    current = { title, items, images, fileName: show === 'both' ? title : `${title} 听写` };
    showResult(entries, images, searching);
    const state = encodeState({ title, items, grouped, show });
    history.replaceState(null, '', state);
    remember(state);
    return true;
  } catch (error) {
    console.error(error);
    notify('生成失败，请减少单词后再试');
    return false;
  }
}

function remember(state) {
  try {
    localStorage.setItem(STORE_KEY, state);
  } catch (error) {
    console.warn('无法保存上次的单词', error); // 无痕模式下会拒绝，不影响使用
  }
}

function lastState() {
  try {
    return localStorage.getItem(STORE_KEY) ?? '';
  } catch {
    return '';
  }
}

function showResult(entries, images, searching) {
  const missing = entries.filter((entry) => !entry.meaning);
  $('result').hidden = false;
  $('summary').textContent = `${entries.length} 个单词，${images.length} 页`;
  $('missing').hidden = !missing.length;
  $('missingTitle').textContent = searching ? `正在大词典里查 ${missing.length} 个词…` : `${missing.length} 个词没查到，请补上中文`;
  $('missingRows').replaceChildren(...(searching ? [] : missing.map(editRow)));
  $('allRows').replaceChildren(...entries.filter((entry) => entry.meaning).map(editRow));
  $('pages').replaceChildren(...images.map((src, i) => element('img', { src, alt: `${current.title} 第 ${i + 1} 页` })));
}

function editRow(entry) {
  const pos = element('select', { ariaLabel: `${entry.word} 的词性` }, POS_LIST.map((p) => element('option', { value: p, textContent: p })));
  pos.value = entry.pos || 'n.';
  const meaning = element('input', { value: entry.meaning, maxLength: 24, placeholder: '中文意思', ariaLabel: `${entry.word} 的中文意思` });
  const save = () => {
    if (!meaning.value.trim()) return;
    replaceItem(entry.word, { word: entry.word, pos: pos.value, meaning: meaning.value.trim() });
  };
  pos.onchange = save;
  meaning.onchange = save;
  const row = element('div', { className: 'row' }, [element('span', { className: 'word', textContent: entry.word }), pos, meaning]);
  if (!entry.suggestion) return row;
  const fix = element('button', { type: 'button', className: 'link', textContent: `改成 ${entry.suggestion}` });
  fix.onclick = () => replaceItem(entry.word, { word: entry.suggestion });
  row.append(fix);
  return row;
}

function replaceItem(word, next) {
  const items = current.items.map((item) => (item.word.toLowerCase() === word.toLowerCase() ? next : item));
  const text = items.map((item) => (item.meaning ? `${item.word} ${item.pos ?? ''} ${item.meaning}`.replace(/ +/g, ' ') : item.word)).join('\n');
  $('words').value = text;
  generate(parseInput(text));
}

async function sharePdf() {
  if (IN_WECHAT) return $('wechatHelp').showModal();
  const blob = buildPdf(current.images, { width: PAGE.width * SCALE, height: PAGE.height * SCALE });
  const file = new File([blob], `${current.fileName.replace(/[\\/:*?"<>|]/g, '_')}.pdf`, { type: 'application/pdf' });
  const isTouch = navigator.maxTouchPoints > 0;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === 'AbortError') return undefined; // 用户自己关掉了分享面板
      console.error(error);
    }
  }
  const url = URL.createObjectURL(file);
  element('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return undefined;
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
  } catch {
    const area = element('textarea', { value: location.href, readOnly: true });
    ($('wechatHelp').open ? $('wechatHelp') : document.body).append(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    if (!copied) return notify('复制失败，请从浏览器地址栏复制');
  }
  return notify('链接已复制');
}

function start() {
  $('form').onsubmit = (event) => {
    event.preventDefault();
    document.activeElement?.blur();
    generate(parseInput($('words').value), { scroll: true });
  };
  $('sample').onclick = () => { $('words').value = SAMPLE; };
  const redraw = () => { if (current.items.length) generate(current.items); };
  $('flat').onchange = redraw;
  $('show').onchange = redraw;
  $('pdf').onclick = sharePdf;
  $('copy').onclick = copyLink;
  $('copyInHelp').onclick = copyLink;
  $('closeHelp').onclick = () => $('wechatHelp').close();
  $('saveHint').textContent = IN_WECHAT
    ? '长按下面的图片，可保存到相册或发给朋友。'
    : '要打印就用 PDF；只想存图，长按下面的图片。';
  window.addEventListener('hashchange', loadFromLink);
  loadFromLink();
  $('install').hidden = INSTALLED || IN_WECHAT || !/iPhone|iPad/.test(navigator.userAgent);
  enableOffline();
}

/** 网络不稳时自动重试；全部文件存好后才显示「断网也能用」 */
async function enableOffline(retries = 4) {
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(() => { $('offline').hidden = false; });
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      await navigator.serviceWorker.register('sw.js');
      return;
    } catch (error) {
      console.warn('离线文件没存好，稍后重试', error);
      await new Promise((done) => { setTimeout(done, 3000 * (attempt + 1)); });
    }
  }
}

function loadFromLink() {
  const saved = decodeState(location.hash || lastState());
  if (!saved.text) return;
  $('title').value = saved.title;
  $('words').value = saved.text;
  $('flat').checked = !saved.grouped;
  $('form').elements.show.value = saved.show;
  generate(parseInput(saved.text));
}

start();

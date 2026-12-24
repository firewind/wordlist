import { PAGE, TABLE } from './layout.js';
import { SHEET } from './dictation.js';

export const SCALE = 2; // 827×1170 → 1654×2340，约 200 dpi，A4 打印清晰
const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Segoe UI",sans-serif';
const TEXT = 17;
const INK = '#111111';

const font = (size, bold = false) => `${bold ? '600 ' : ''}${size}px ${FONT}`;

export function createMeasure() {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = font(TEXT);
  return (text) => ctx.measureText(text).width;
}

/** 依次画出每页，返回 JPEG data URL 数组。微信长按保存只认 data URL，不认 blob URL */
export function renderPages(sheet) {
  const { pages } = sheet;
  const drawPage = sheet.kind === 'dictation' ? drawDictationPage : drawListPage;
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.width * SCALE;
  canvas.height = PAGE.height * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'middle';
  const images = pages.map((_, index) => {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    drawPage(ctx, sheet, index);
    return canvas.toDataURL('image/jpeg', 0.9);
  });
  canvas.width = 0; // iPhone 的画布内存有上限，用完立即释放
  return images;
}

function drawListPage(ctx, { header, pages }, index) {
  drawFrame(ctx);
  if (index === 0) drawHeader(ctx, header);
  pages[index].forEach((table) => drawTable(ctx, table));
  drawText(ctx, `${index + 1} / ${pages.length}`, PAGE.width / 2, 1100, { size: 13, align: 'center', color: '#8a7aa8' });
}

function drawDictationPage(ctx, { header, pages, promptWidth }, index) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  if (index === 0) drawDictationHeader(ctx, header);
  pages[index].forEach(({ number, prompt, x, y }) => {
    drawText(ctx, `${number}.`, x + SHEET.number - 8, y + TABLE.row / 2 + 1, { size: 14, align: 'right', color: '#666666' });
    drawCell(ctx, prompt, x + SHEET.number - 8, y, promptWidth);
    drawLine(ctx, x + SHEET.number + promptWidth, x + SHEET.column, y + 36);
  });
  drawText(ctx, `${index + 1} / ${pages.length}`, PAGE.width / 2, 1132, { size: 13, align: 'center', color: '#666666' });
}

function drawDictationHeader(ctx, { title, show, count }) {
  const { left, right } = SHEET;
  drawText(ctx, title, left, 62, { size: shrink(ctx, title, 520, 26, true, 16), bold: true });
  drawText(ctx, show === 'zh' ? '看中文，写英文' : '看英文，写中文', right, 63, { size: 15, align: 'right', color: '#666666' });
  [['姓名', left, 250], ['日期', 290, 470], ['得分', 510, right - 46]].forEach(([label, from, to]) => {
    drawText(ctx, label, from, 112, { size: 16 });
    drawLine(ctx, from + 42, to, 122);
  });
  drawText(ctx, `/ ${count}`, right, 112, { size: 16, align: 'right' });
}

function drawLine(ctx, from, to, y) {
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(to, y);
  ctx.strokeStyle = '#777777';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFrame(ctx) {
  const fill = (color, ...box) => { roundRect(ctx, ...box); ctx.fillStyle = color; ctx.fill(); };
  ctx.fillStyle = '#b57dff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  fill('#7f3fe0', 23, 92, 778, 1060, 30);
  fill('#9b55fa', 23, 81, 778, 1060, 30);
  fill('#ffffff', 30, 88, 764, 1046, 24);
  roundRect(ctx, 43, 98, 739, 1025, 18);
  ctx.strokeStyle = '#a66bf7';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  [[63, 117], [762, 117], [63, 1102]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = '#9b55fa'; ctx.fill();
  });
  fill('#ffffff', -20, -20, 177, 69, 18);
  drawText(ctx, 'Word List', 24, 25, { size: 20, bold: true, color: '#7030a0' });
  drawBooks(ctx);
  drawPencil(ctx);
}

function drawBooks(ctx) {
  [['#ff7a59', 640, 63, 112], ['#ffd15c', 652, 45, 92], ['#4cc3b5', 646, 27, 100]].forEach(([color, x, y, w]) => {
    roundRect(ctx, x, y, w, 18, 4); ctx.fillStyle = color; ctx.fill();
    ctx.fillStyle = '#fffdf5'; ctx.fillRect(x + w - 14, y + 4, 14, 10);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 12, y, 5, 18);
  });
}

function drawPencil(ctx) {
  ctx.save();
  ctx.translate(714, 1154);
  ctx.rotate(-0.92);
  const part = (color, points) => {
    ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  part('#f6d7ac', [[0, 0], [30, -14], [30, 14]]);
  part('#4a3470', [[0, 0], [11, -5], [11, 5]]);
  part('#ff8a3d', [[30, -14], [122, -14], [122, 14], [30, 14]]);
  part('#ffab66', [[30, -14], [122, -14], [122, -4], [30, -4]]);
  part('#d9d3e6', [[122, -14], [132, -14], [132, 14], [122, 14]]);
  roundRect(ctx, 132, -14, 20, 28, 7); ctx.fillStyle = '#ff6f91'; ctx.fill();
  ctx.restore();
}

function drawHeader(ctx, { title, count, grouped, abbreviations }) {
  const size = shrink(ctx, title, 590, 36, true, 18);
  drawText(ctx, title, PAGE.width / 2, 140, { size, bold: true, align: 'center', color: '#7030a0' });
  drawText(ctx, grouped ? 'Thematic Vocabulary List' : 'Vocabulary List', 125, 192, { size: 22, bold: true });
  drawText(ctx, `共 ${count} 个单词${grouped ? '，按主题分表' : ''}`, 125, 232, { size: 16 });
  drawText(ctx, '词汇表中的一些缩写：', 125, 270, { size: 16, bold: true });
  abbreviations.forEach((row, r) => row.forEach(([pos, name], c) => {
    drawText(ctx, `${pos}  ${name}`, 125 + c * 197, 308 + r * 38, { size: 16 });
  }));
}

function drawTable(ctx, { y, columns, rows }) {
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  rows.forEach((row, i) => drawRow(ctx, row, y + i * TABLE.row, columns));
}

function drawRow(ctx, row, y, columns) {
  const edges = columns.reduce((acc, w) => [...acc, acc.at(-1) + w], [TABLE.left]);
  const cell = (from, to, text, options = {}) => {
    const x = edges[from];
    const w = edges[to] - x;
    ctx.strokeRect(x, y, w, TABLE.row);
    if (text) drawCell(ctx, text, x, y, w, options);
  };
  const centered = { align: 'center' };
  const last = columns.length;
  if (row.kind === 'title') return cell(0, last, row.text, { ...centered, size: 22, bold: true });
  if (row.kind === 'adjHead') {
    cell(0, 2, '形容词原级', { ...centered, bold: true });
    cell(2, 3, '形容词比较级', { ...centered, bold: true });
    return cell(3, 4, '形容词最高级', { ...centered, bold: true });
  }
  if (row.kind === 'adj') return row.cells.forEach((text, i) => cell(i, i + 1, text, centered));
  row.entries.forEach((entry, i) => {
    cell(i * 3, i * 3 + 1, entry.word);
    cell(i * 3 + 1, i * 3 + 2, entry.pos, centered);
    cell(i * 3 + 2, i * 3 + 3, entry.meaning);
  });
  if (row.entries.length === 1) cell(3, 6, '');
  return undefined;
}

/** 单元格文字：先缩小字号，缩到 13 还放不下就折成两行再缩 */
function drawCell(ctx, text, x, y, width, { align = 'left', size = TEXT, bold = false } = {}) {
  const room = width - 12;
  const at = align === 'center' ? x + width / 2 : x + 8;
  const middle = y + TABLE.row / 2 + 1;
  const oneLine = shrink(ctx, text, room, size, bold, 13);
  ctx.font = font(oneLine, bold);
  if (ctx.measureText(text).width <= room) return drawText(ctx, text, at, middle, { size: oneLine, bold, align });
  const cut = splitPoint(text);
  const lines = [text.slice(0, cut).trim(), text.slice(cut).trim()];
  const twoLine = Math.min(...lines.map((line) => shrink(ctx, line, room, 14, bold, 6)));
  return lines.forEach((line, i) => drawText(ctx, line, at, middle + (i ? 9 : -9), { size: twoLine, bold, align }));
}

/** 离中点最近的空格或中文标点处断开，没有就从中点断 */
function splitPoint(text) {
  const half = Math.ceil(text.length / 2);
  const breaks = [...text.matchAll(/[\s，；、]/g)].map((m) => m.index + 1).filter((i) => i > text.length * 0.25 && i < text.length * 0.75);
  return breaks.sort((a, b) => Math.abs(a - half) - Math.abs(b - half))[0] ?? half;
}

function shrink(ctx, text, room, size, bold, min) {
  ctx.font = font(size, bold);
  const width = ctx.measureText(text).width;
  return width <= room ? size : Math.max(min, Math.floor((size * room * 10) / width) / 10);
}

function drawText(ctx, text, x, y, { size = TEXT, bold = false, align = 'left', color = INK } = {}) {
  ctx.font = font(size, bold);
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

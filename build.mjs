// 生成 docs/：整个文件夹放到任何支持 https 的静态网站都能用
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const ORDER = ['dict', 'sample', 'words', 'layout', 'dictation', 'render', 'pdf', 'link', 'more', 'app'];
const read = (name) => readFile(new URL(`src/${name}`, import.meta.url), 'utf8');

const scripts = await Promise.all(ORDER.map((name) => read(`${name}.js`)));
const script = scripts.map((code) => code.replace(/^import .*;$/gm, '').replace(/^export /gm, '')).join('\n');
const [page, style] = await Promise.all([read('page.html'), read('style.css')]);
const html = page.replace('/*STYLE*/', () => style).replace('/*SCRIPT*/', () => script);

await mkdir(new URL('docs/', import.meta.url), { recursive: true });
await writeFile(new URL('docs/index.html', import.meta.url), html);
await cp(new URL('static/', import.meta.url), new URL('docs/', import.meta.url), { recursive: true });
const more = await readFile(new URL('static/more.txt', import.meta.url));
const version = createHash('sha256').update(html).update(more).digest('hex').slice(0, 10); // 内容一变，手机上的旧副本就换新
await writeFile(new URL('docs/sw.js', import.meta.url), (await read('sw.js')).replace('/*VERSION*/', version));
console.log(`docs/index.html ${(html.length / 1024).toFixed(0)} KB`);

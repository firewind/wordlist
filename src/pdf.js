const A4 = [595.28, 841.89];

const bytesOf = (dataUrl) => Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));

/** 把整页 JPEG 直接装进 PDF（每页一张图），不依赖第三方库 */
export function buildPdf(images, { width, height }) {
  const ascii = new TextEncoder();
  const ids = images.map((_, i) => ({ page: 3 + i * 3, content: 4 + i * 3, image: 5 + i * 3 }));
  const place = `q ${A4[0]} 0 0 ${A4[1]} 0 0 cm /Im Do Q`;
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    [`<< /Type /Pages /Count ${images.length} /Kids [${ids.map((id) => `${id.page} 0 R`).join(' ')}] >>`],
    ...images.flatMap((dataUrl, i) => {
      const jpeg = bytesOf(dataUrl);
      return [
        [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.join(' ')}] /Contents ${ids[i].content} 0 R /Resources << /XObject << /Im ${ids[i].image} 0 R >> >> >>`],
        [`<< /Length ${place.length} >>\nstream\n${place}\nendstream`],
        [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream'],
      ];
    }),
  ];
  const parts = objects.map((body, i) => [`${i + 1} 0 obj\n`, ...body, '\nendobj\n'].map((p) => (typeof p === 'string' ? ascii.encode(p) : p)));
  const head = ascii.encode('%PDF-1.4\n');
  const sizes = parts.map((list) => list.reduce((n, p) => n + p.length, 0));
  const offsets = sizes.reduce((acc, size) => [...acc, acc.at(-1) + size], [head.length]);
  const xref = offsets.slice(0, -1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  const count = objects.length + 1;
  const tail = `xref\n0 ${count}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${offsets.at(-1)}\n%%EOF`;
  return new Blob([head, ...parts.flat(), ascii.encode(tail)], { type: 'application/pdf' });
}

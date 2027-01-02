/** Reads text from a PDF, Word or plain text file. Works in Node and in the browser. */
export const MAX_FILE = 5 * 1024 * 1024;
export async function extractText(name: string, data: Uint8Array): Promise<string> {
  if (data.length > MAX_FILE) throw new Error('That file is over 5 MB. Export a smaller copy and try again.');
  const head = String.fromCharCode(...data.slice(0, 5));
  let text = '';
  if (head.startsWith('%PDF')) {
    const { extractTextItems, getDocumentProxy } = await import('unpdf');
    const doc = await getDocumentProxy(data.slice());
    if (doc.numPages > 12) throw new Error('That PDF has more than 12 pages. Upload just your résumé.');
    const { items } = await extractTextItems(doc);
    text = items.map(lines).join('\n');
  } else if (head.startsWith('PK')) {
    const mammoth = await import('mammoth'), m = (mammoth as any).default ?? mammoth;
    const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    const html: string = (await m.convertToHtml(typeof Buffer !== 'undefined' && typeof window === 'undefined' ? { buffer: Buffer.from(buf as ArrayBuffer) } : { arrayBuffer: buf })).value;
    text = html.replace(/<li[^>]*>/g, '\n• ').replace(/<\/(p|h\d|li|tr)>|<br\s*\/?>/g, '\n').replace(/<\/td>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  } else if (/\.(txt|md)$/i.test(name) && !data.slice(0, 2000).includes(0)) text = new TextDecoder().decode(data);
  else throw new Error('Upload a PDF, a Word .docx file or a .txt file.');
  text = text.replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if ((text.match(/\w+/g) || []).length < 30) throw new Error("No readable text was found. If it's a scan, export the original from Word or Google Docs as a PDF.");
  return text.slice(0, 40000);
}
type Item = { str: string; x: number; y: number; width: number; height?: number; fontSize?: number };
/** Rebuilds reading lines from positioned text: same height is one line, gaps become spaces. */
function lines(items: Item[]): string {
  const rows: Item[][] = [];
  for (const it of items) { if (!it.str.trim()) continue; const last = rows[rows.length - 1]; if (last && Math.abs(last[0].y - it.y) < 3) last.push(it); else rows.push([it]); }
  // Some editors write a line out of order. One that jumps back up the left margin goes where the eye sees it.
  // A right-hand column also jumps up, but it doesn't start at the left, so it keeps its own order.
  const left = Math.min(...rows.map(r => Math.min(...r.map(i => i.x)))), sorted: Item[][] = [];
  for (const r of rows) {
    const last = sorted[sorted.length - 1], x = Math.min(...r.map(i => i.x));
    let at = -1;
    // Goes right after the closest line above it on the page.
    if (last && r[0].y > last[0].y + 3 && x - left < 40) sorted.forEach((o, i) => { if (o[0].y > r[0].y && Math.min(...o.map(t => t.x)) - left < 120 && (at < 0 || o[0].y <= sorted[at][0].y)) at = i; });
    if (at >= 0) sorted.splice(at + 1, 0, r); else sorted.push(r);
  }
  return sorted.map(r => { let s = '', end = 0; for (const it of r.sort((a, b) => a.x - b.x)) { s += (s && it.x - end > 1 && !/\s$/.test(s) ? ' ' : '') + it.str; end = it.x + it.width; } return s; }).join('\n');
}

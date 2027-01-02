import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import type { ResumeDoc } from './types.ts';

const SWAP: Record<string, string> = { '→': '->', '←': '<-', '●': '•', '▪': '•', '■': '•', '≥': '>=', '≤': '<=', '✓': '-', '\u2011': '-', '\u2212': '-', '\u00a0': ' ', '\u200b': '', '\ufb01': 'fi', '\ufb02': 'fl' };
function clean(s: string, font: PDFFont): string {
  const ok = new Set(font.getCharacterSet());
  return [...s.replace(/./gu, c => SWAP[c] ?? c)].map(c => ok.has(c.codePointAt(0)!) ? c : (c.normalize('NFD').replace(/[\u0300-\u036f]/g, '') || '')).filter(c => [...c].every(x => ok.has(x.codePointAt(0)!))).join('');
}

/** One column, real text, standard fonts, no tables, no text boxes: the layout applicant tracking systems read best. */
export async function resumePdf(d: ResumeDoc): Promise<Uint8Array> {
  // Two pages at most. Type shrinks a little at a time and never below 9 point; anything longer runs on rather than being cut.
  let last!: PDFDocument;
  for (const [size, M, k] of [[10.5, 54, 1.36], [10, 50, 1.32], [9.5, 46, 1.29], [9, 43, 1.26], [9, 40, 1.2]]) { last = await layout(d, size, M, k); if (last.getPageCount() <= 2) break; }
  return last.save();
}
async function layout(d: ResumeDoc, size: number, M: number, k: number): Promise<PDFDocument> {
  const pdf = await PDFDocument.create(), body = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(`${d.name} resume`); pdf.setAuthor(d.name);
  const W = 612, H = 792, lead = size * k; let page = pdf.addPage([W, H]), y = H - M;
  const room = (h: number) => { if (y - h < M) { page = pdf.addPage([W, H]); y = H - M; } };
  const put = (t: string, o: { font?: PDFFont; size?: number; x?: number; hang?: string } = {}) => {
    const f = o.font ?? body, s = o.size ?? size, x = o.x ?? M, max = W - M - x, lines: string[] = []; let line = '';
    for (const w of clean(t, f).split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && f.widthOfTextAtSize(next, s) > max) { lines.push(line); line = w; } else line = next; }
    if (line) lines.push(line);
    lines.forEach((l, i) => { room(s * k); y -= s * k; if (o.hang && !i) page.drawText(o.hang, { x: x - 11, y, size: s, font: f }); page.drawText(l, { x, y, size: s, font: f, color: rgb(.08, .08, .08) }); });
  };
  put(d.name, { font: bold, size: 19 }); if (d.headline) put(d.headline, { font: bold, size: size + .5 }); if (d.contact.length) put(d.contact.join(' | '));
  for (const s of d.sections) {
    room(lead * 7); y -= 9; put(s.title, { font: bold, size: size + 2 });
    page.drawLine({ start: { x: M, y: y - 3 }, end: { x: W - M, y: y - 3 }, thickness: .6, color: rgb(.55, .55, .55) }); y -= 4;
    s.lines.forEach((l, i) => {
      const role = !l.bullet && (s.kind === 'experience' || s.kind === 'projects') && s.lines[i + 1] && (s.lines[i + 1].bullet || /\b(19|20)\d\d\b/.test(l.text));
      if (role && i && s.lines[i - 1].bullet) y -= 4;
      if (role) room(lead * 3);
      put(l.text, { x: l.bullet ? M + 14 : M, hang: l.bullet ? '•' : undefined, font: role ? bold : body });
    });
  }
  return pdf;
}
export async function letterPdf(text: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica); let page = pdf.addPage([612, 792]), y = 720;
  for (const para of text.split('\n')) {
    let line = ''; const lines: string[] = [];
    for (const w of clean(para, f).split(/\s+/)) { const n = line ? `${line} ${w}` : w; if (line && f.widthOfTextAtSize(n, 11) > 468) { lines.push(line); line = w; } else line = n; }
    lines.push(line);
    for (const l of lines) { if (y < 72) { page = pdf.addPage([612, 792]); y = 720; } if (l) page.drawText(l, { x: 72, y, size: 11, font: f }); y -= 15.5; }
  }
  return pdf.save();
}

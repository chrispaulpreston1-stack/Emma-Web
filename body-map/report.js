/* Body map report: turns what a visitor has marked and answered into an A4 PDF, made on their own device. Nothing is sent anywhere.
   Written by hand so the page needs no library: real text in the site's own fonts, drawn shapes, and pictures as JPEG.
   Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), like the rest of the body map (see LICENCE.txt). */
(function () {
'use strict';
const W = 595.28, H = 841.89, M = 42, END = H - 92, WIDE = W - 2 * M; // A4 in points. Only the footer goes below END
const DEEP = [20, 70, 75], TEAL = [20, 110, 110], SLATE = [45, 58, 68], SOFT = [82, 93, 103], SAND = [230, 221, 206], WHITE = [255, 255, 255];
const FACE = { head: ['600', 'Montserrat', 'Montserrat-SemiBold'], text: ['400', 'Inter', 'Inter-Regular'], bold: ['600', 'Inter', 'Inter-SemiBold'] };

/* a PDF font holds one byte a letter: the standard Western set. This gives a letter's byte, or 0 if it isn't in the set */
const HIGH = '\u20ac\0\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\0\u017d\0\0\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\0\u017e\u0178';
const code = c => { const u = c.codePointAt(0); return u > 31 && u < 127 || u > 159 && u < 256 ? u : u > 255 && HIGH.includes(c) ? 128 + HIGH.indexOf(c) : 0; };

/* read what the PDF needs to know from a font file: how wide each letter is, and its height */
function face(buf) {
  const d = new DataView(buf), u = o => d.getUint16(o), T = {}; for (let i = 0, o = 12; i < u(4); i++, o += 16) T[String.fromCharCode(...new Uint8Array(buf, o, 4))] = d.getUint32(o + 8);
  const k = 1000 / u(T.head + 18), nh = u(T.hhea + 34), sg = o => Math.round(d.getInt16(o) * k); let c = 0; for (let i = 0; i < u(T.cmap + 2); i++) { const o = T.cmap + d.getUint32(T.cmap + 8 + i * 8); if (u(o) === 4) c = o; }
  const seg = u(c + 6) / 2, glyph = x => { for (let i = 0; i < seg; i++) if (u(c + 14 + i * 2) >= x) { const s = u(c + 16 + (seg + i) * 2), add = u(c + 16 + (seg * 2 + i) * 2), o = c + 16 + (seg * 3 + i) * 2, r = u(o); if (s > x) return 0; const g = r ? u(o + r + (x - s) * 2) : x; return g ? g + add & 65535 : 0; } return 0; };
  const w = []; for (let i = 32; i < 256; i++) { const x = i > 127 && i < 160 ? HIGH.charCodeAt(i - 128) : i, g = x ? glyph(x) : 0; w[i] = g ? Math.round(u(T.hmtx + Math.min(g, nh - 1) * 4) * k) : 0; }
  return { bytes: new Uint8Array(buf), w, box: [36, 38, 40, 42].map(o => sg(T.head + o)), up: sg(T.hhea + 4), down: sg(T.hhea + 6) };
}
const latin = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const wideText = s => '<FEFF' + [...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';

window.BodyReport = async function ({ name, when, logo, pic, facts, spots, load }) {
  const F = {}; for (const k in FACE) F[k] = face(await load('pdf-' + k + '.ttf'));
  const pages = [], pics = [], n = v => +v.toFixed(2), ink = c => c.map(v => +(v / 255).toFixed(3)).join(' '), day = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); let p, y; const head = spots.length ? 'Where it hurts' : 'I\u2019d like to book in';

  /* ---- drawing. Distances run down from the top of the page, as they do on a screen ---- */
  const put = (c, x, top, w, h, r = 0) => { let i = pics.indexOf(c); if (i < 0) i = pics.push(c) - 1; p.pics.add(i); p.ops.push('q', ...(r ? [path(x, top, w, h, r) + ' W n'] : []), [n(w), 0, 0, n(h), n(x), n(H - top - h)].join(' ') + ' cm /P' + i + ' Do Q'); };
  const path = (x, top, w, h, r) => { const a = n(x), b = n(x + w), c = n(H - top - h), d = n(H - top), k = r * .4477, q = v => n(v); return [`${q(x + r)} ${c} m ${q(x + w - r)} ${c} l ${q(x + w - k)} ${c} ${b} ${q(c + k)} ${b} ${q(c + r)} c`, `${b} ${q(d - r)} l ${b} ${q(d - k)} ${q(x + w - k)} ${d} ${q(x + w - r)} ${d} c`, `${q(x + r)} ${d} l ${q(x + k)} ${d} ${a} ${q(d - k)} ${a} ${q(d - r)} c`, `${a} ${q(c + r)} l ${a} ${q(c + k)} ${q(x + k)} ${c} ${q(x + r)} ${c} c h`].join(' '); };
  const box = (x, top, w, h, r, c) => p.ops.push(ink(c) + ' rg ' + path(x, top, w, h, r) + ' f'), rule = (top, c = SAND) => p.ops.push(ink(c) + ' RG .7 w ' + n(M) + ' ' + n(H - top) + ' m ' + n(W - M) + ' ' + n(H - top) + ' l S');
  const pen = document.createElement('canvas').getContext('2d'), font = (f, z) => FACE[f][0] + ' ' + z + 'px ' + FACE[f][1] + ', sans-serif', western = (s, f) => [...s].every(c => F[f].w[code(c)]);
  const width = (s, f, z) => { if (western(s, f)) return [...s].reduce((t, c) => t + F[f].w[code(c)], 0) * z / 1000; pen.font = font(f, 100); return pen.measureText(s).width * z / 100; };
  function text(s, x, base, f, z, c, o = {}) {
    s = s.replace(/(\w)'(\w)/g, '$1\u2019$2'); const w = width(s, f, z) + (o.gap || 0) * s.length; x -= o.right ? w : o.mid ? w / 2 : 0;
    if (western(s, f)) p.ops.push('BT /' + f + ' ' + z + ' Tf ' + ink(c) + ' rg ' + (o.gap || 0) + ' Tc ' + n(x) + ' ' + n(H - base) + ' Td (' + [...s].map(q => String.fromCharCode(code(q))).join('').replace(/[\\()]/g, '\\$&') + ') Tj ET');
    else { // letters outside the Western set, such as a name in Polish or Greek, go in as a small picture of the words
      const k = 5, g = document.createElement('canvas'), t = g.getContext('2d'); g.width = Math.ceil((w + 2) * k); g.height = Math.ceil(z * 1.6 * k); t.fillStyle = '#fff'; t.fillRect(0, 0, g.width, g.height); t.scale(k, k); t.font = font(f, z); t.fillStyle = 'rgb(' + c + ')'; t.fillText(s, 0, z * 1.15); p.ops.push('/Span << /ActualText ' + wideText(s) + ' >> BDC'); put({ jpeg: latin(atob(g.toDataURL('image/jpeg', .95).split(',')[1])), w: g.width, h: g.height }, x, base - z * 1.15, g.width / k, g.height / k); p.ops.push('BT /' + f + ' ' + z + ' Tf 3 Tr ' + n(100000 * w / (F[f].w[32] * z)) + ' Tz ' + n(x) + ' ' + n(H - base) + ' Td ( ) Tj 0 Tr 100 Tz ET EMC'); // an unseen space as wide as the words, for them to belong to
    }
    if (o.url) p.links.push([x, base - z, w, z * 1.35, o.url]); return w;
  }
  /* break a line where it fits, and a very long word anywhere */
  function wrap(s, f, z, room) {
    const out = []; let line = ''; for (let w of s.split(/\s+/).filter(Boolean)) { while (width(w, f, z) > room) { if (line) { out.push(line); line = ''; } const a = [...w]; let k = a.length - 1; while (k > 1 && width(a.slice(0, k).join(''), f, z) > room) k--; out.push(a.slice(0, k).join('')); w = a.slice(k).join(''); } const t = line ? line + ' ' + w : w; if (width(t, f, z) > room) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out;
  }
  const lines = (L, x, top, f, z, step, c) => { L.forEach((s, i) => text(s, x, top + i * step, f, z, c)); return L.length * step; };

  /* ---- the page. If a line or two would spill onto another page, it's laid out again with everything a touch closer ---- */
  let near = 0; const lay = k => { near = k; pages.length = pics.length = 0; body(); };
  function page() { p = { ops: [], links: [], pics: new Set() }; pages.push(p); if (pages.length > 1) { text(head + (name ? ': ' + name : '') + ', continued', M, 50, 'bold', 9.5, DEEP); text(day, W - M, 50, 'text', 9, SOFT, { right: true }); rule(60); y = 84; } }
  const room = h => { if (y + h > END) page(); }, title = (s, h) => { room(h + 22); text(s, M, y + 11, 'head', 13, DEEP); y += 27 - 3 * near; };
  function body() {
  page(); /* the logo's own empty edge hangs outside the margin */ if (logo) put(logo, M - 16.6, 22.4, 108, 108 * logo.h / logo.w); text('BODY MAP', W - M, 40, 'bold', 7.5, TEAL, { right: true, gap: 1.3 }); text(name || day, W - M, 56, 'bold', name ? 11.5 : 9.5, SLATE, { right: true }); if (name) text(day, W - M, 70, 'text', 9, SOFT, { right: true });
  text(head, M, 108 - 5 * near, 'head', 23, DEEP); y = 122 - 8 * near;
  if (pic && spots.length) { const h = WIDE * pic.h / pic.w; put(pic, M, y, WIDE, h, 9); pic.sides.forEach((s, i) => text(s, M + WIDE * (i + .5) / pic.sides.length, y + 16, 'bold', 8.2, DEEP, { mid: true })); y += h + 24 - 8 * near; } else y += 12;

  if (spots.length) {
    const gap = 24, w = (WIDE - gap) / 2, cells = spots.map(s => { const a = wrap(s.title, 'bold', 10, w - 72), m = s.more ? wrap(s.more, 'text', 8.8, a.length > 1 ? w - 24 : w - 72) : [], u = s.under ? wrap('Under it: ' + s.under, 'text', 8.8, s.more ? w - 24 : w - 72) : []; return { s, a, m, u, h: a.length * 13 + (m.length + u.length) * 11.6 + 11 - 3 * near }; });
    title(spots.length > 1 ? 'Sore spots' : 'Sore spot', cells[0].h);
    for (let i = 0; i < cells.length; i += 2) { const pair = cells.slice(i, i + 2), h = Math.max(...pair.map(c => c.h)); room(h);
      pair.forEach((c, k) => { const x = M + k * (w + gap), r = 8.2; box(x, y - 1, 2 * r, 2 * r, r, c.s.colour); text(String(c.s.n), x + r, y + 10.2, 'bold', 8.6, WHITE, { mid: true });
        text(c.s.level + ' / 10', x + w, y + 10, 'bold', 9.6, DEEP, { right: true }); box(x + w - 40, y + 15, 40, 3.6, 1.8, SAND); box(x + w - 40, y + 15, Math.max(3.6, 4 * c.s.level), 3.6, 1.8, c.s.colour);
        let t = y + 10; t += lines(c.a, x + 24, t, 'bold', 10, 13, DEEP); t += lines(c.m, x + 24, t - .6, 'text', 8.8, 11.6, SOFT); lines(c.u, x + 24, t - .6, 'text', 8.8, 11.6, SLATE); }); y += h; }
    y += 9 - 4 * near;
  }
  if (facts.length) {
    const rows = facts.map(([k, v]) => ({ k: wrap(k, 'bold', 9.4, 132), v: wrap(v.charAt(0).toUpperCase() + v.slice(1), 'text', 9.8, WIDE - 150) })), h = r => Math.max(r.k.length, r.v.length) * 13.4 + 8 - 2.6 * near; title('About it', h(rows[0]));
    rows.forEach((r, i) => { room(h(r)); if (i && y > 90) rule(y - 5.4 + 1.3 * near); lines(r.k, M, y + 9, 'bold', 9.4, 13.4, DEEP); lines(r.v, M + 150, y + 9, 'text', 9.8, 13.4, SLATE); y += h(r); }); y += 9;
  }
  /* the rest of the last page is for Emma to write on */
  if (END - y > 84) { title('Notes for the session', 40); for (let t = y + 14; t < END - 2; t += 21) rule(t); }
  }
  lay(0); const long = pages.length; if (long > 1) { lay(1); if (pages.length === long) lay(0); }

  pages.forEach((q, i) => { p = q; let t = END + 12; rule(t); t += 14; text('Emma Hazeldine', M, t, 'bold', 8.6, DEEP); const at = [['emmahazeldine.co.uk', 'https://emmahazeldine.co.uk/'], ['biomechanicsandrecovery@outlook.com', 'mailto:biomechanicsandrecovery@outlook.com'], ['07902 081 951', 'tel:+447902081951']]; let x = W - M; at.forEach(([s, url]) => { x -= text(s, x, t, 'text', 8.4, SLATE, { right: true, url }) + 14; });
    t += 14; text('This map helps Emma see where to start. It doesn\u2019t diagnose anything.', M, t, 'text', 8.2, SOFT); if (pages.length > 1) text('Page ' + (i + 1) + ' of ' + pages.length, W - M, t, 'text', 8.2, SOFT, { right: true });
    if (pic && spots.length && !i) { t += 13; text('Anatomy changed from Z-Anatomy (CC BY-SA 4.0) and BodyParts3D, \u00a9 The Database Center for Life Science (CC BY 4.0). Picture shared under CC BY-SA 4.0.', M, t, 'text', 6.7, SOFT); text('Links and full credits: emmahazeldine.co.uk/body-map', M, t + 9, 'text', 6.7, SOFT, { url: 'https://emmahazeldine.co.uk/body-map' }); } });

  /* ---- the file itself ---- */
  const out = [], at = []; let size = 0; const raw = a => { out.push(a); size += a.length; }, str = s => raw(latin(s));
  const obj = (id, head, body) => { at[id] = size; str(id + ' 0 obj\n<< ' + head + (body ? ' /Length ' + body.length + ' >>\nstream\n' : ' >>')); if (body) { raw(body); str('\nendstream'); } str('\nendobj\n'); };
  const fonts = Object.keys(FACE), P0 = 4 + fonts.length * 3, G0 = P0 + pics.length, two = v => String(v).padStart(2, '0'), stamp = 'D:' + when.getUTCFullYear() + [when.getUTCMonth() + 1, when.getUTCDate(), when.getUTCHours(), when.getUTCMinutes(), when.getUTCSeconds()].map(two).join('') + 'Z';
  str('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n'); obj(1, '/Type /Catalog /Pages 2 0 R /Lang (en-GB) /ViewerPreferences << /DisplayDocTitle true >>'); obj(2, '/Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((q, i) => G0 + i * 2 + ' 0 R').join(' ') + ']'); obj(3, '/Title ' + wideText(head + (name ? ': ' + name : '') + ', ' + day) + ' /Creator (emmahazeldine.co.uk body map) /CreationDate (' + stamp + ')');
  fonts.forEach((k, i) => { const f = F[k], id = 4 + i * 3, nm = 'EMMAPX+' + FACE[k][2]; obj(id, '/Type /Font /Subtype /TrueType /BaseFont /' + nm + ' /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [' + f.w.slice(32).join(' ') + '] /FontDescriptor ' + (id + 1) + ' 0 R'); obj(id + 1, '/Type /FontDescriptor /FontName /' + nm + ' /Flags 32 /FontBBox [' + f.box.join(' ') + '] /ItalicAngle 0 /Ascent ' + f.up + ' /Descent ' + f.down + ' /CapHeight 700 /StemV ' + (k === 'text' ? 84 : 120) + ' /FontFile2 ' + (id + 2) + ' 0 R'); obj(id + 2, '/Length1 ' + f.bytes.length, f.bytes); });
  pics.forEach((c, i) => obj(P0 + i, '/Type /XObject /Subtype /Image /Width ' + c.w + ' /Height ' + c.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', c.jpeg));
  pages.forEach((q, i) => { const id = G0 + i * 2; obj(id, '/Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Contents ' + (id + 1) + ' 0 R /Resources << /Font << ' + fonts.map((k, j) => '/' + k + ' ' + (4 + j * 3) + ' 0 R').join(' ') + ' >> /XObject << ' + [...q.pics].map(j => '/P' + j + ' ' + (P0 + j) + ' 0 R').join(' ') + ' >> >> /Annots [' + q.links.map(([x, t, w, h, u]) => '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' + [x, H - t - h, x + w, H - t].map(n).join(' ') + '] /A << /S /URI /URI (' + u + ') >> >>').join(' ') + ']'); obj(id + 1, '', latin(q.ops.join('\n'))); });
  const start = size, count = at.length; str('xref\n0 ' + count + '\n0000000000 65535 f \n' + at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + count + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
  return new Blob(out, { type: 'application/pdf' });
};
})();

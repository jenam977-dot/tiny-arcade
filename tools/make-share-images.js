#!/usr/bin/env node
/*
 * Tiny Arcade — share images + app icons generator.
 *
 * Draws, from the inline SVG artwork of every game card on index.html:
 *   img/share/<name>.png   1200x630 social share image per game page
 *                          (games/snake.html -> snake.png, extra/maze.html -> extra-maze.png)
 *   img/share/home.png     collage for the home page and other non-game pages
 *   icons/icon-192.png, icons/icon-512.png, icons/maskable-512.png   PWA icons
 *
 * Run from the repo root (needs Node 18+ and the "canvas" package, v3):
 *   npm install canvas            # once, anywhere on NODE_PATH or in the repo
 *   node tools/make-share-images.js
 * Options:
 *   --only=snake,extra-maze      only redraw these share images
 *   --no-icons                   skip the icons
 *
 * Everything is drawn in code; no images are downloaded.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let Canvas;
try {
  Canvas = require('canvas');
} catch (e) {
  console.error('This tool needs the "canvas" npm package (v3).\n' +
    'Install it with:  npm install canvas\n' +
    'or point NODE_PATH at a node_modules folder that has it.');
  process.exit(1);
}
const { createCanvas, loadImage, registerFont } = Canvas;

const ROOT = path.resolve(__dirname, '..');
const W = 1200, H = 630;

// Palette from styles.css :root (dark theme).
const C = {
  bg: '#070812', bgSoft: '#0b0e1e', surface: '#12152b', surface2: '#1a1e3d',
  ink: '#eef0ff', inkSoft: '#c6cadf', muted: '#9aa3c7',
  violet: '#7c5cff', blue: '#2f7bff', cyan: '#22d3ee'
};

// Fonts: use Inter when the system has it, else fall back through the
// same stack the site uses (pango resolves the comma list).
(function fonts() {
  const dirs = ['/usr/share/fonts/opentype/inter', '/usr/share/fonts/truetype/inter',
    path.join(process.env.HOME || '', '.fonts'), path.join(process.env.HOME || '', '.local/share/fonts')];
  for (const d of dirs) {
    try {
      const b = path.join(d, 'Inter-Bold.otf'), x = path.join(d, 'Inter-ExtraBold.otf'),
        m = path.join(d, 'Inter-Medium.otf'), s = path.join(d, 'Inter-SemiBold.otf');
      if (fs.existsSync(b)) {
        registerFont(b, { family: 'TA Inter', weight: 'bold' });
        if (fs.existsSync(x)) registerFont(x, { family: 'TA Inter', weight: '800' });
        if (fs.existsSync(m)) registerFont(m, { family: 'TA Inter', weight: '500' });
        if (fs.existsSync(s)) registerFont(s, { family: 'TA Inter', weight: '600' });
        return;
      }
    } catch (e) { /* ignore */ }
  }
})();
const FONT = '"TA Inter", Inter, "Segoe UI", Roboto, "Helvetica Neue", Arial, "DejaVu Sans", sans-serif';
const font = (weight, px) => `${weight} ${px}px ${FONT}`;

const args = process.argv.slice(2);
const only = (args.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const noIcons = args.includes('--no-icons');

function decode(s) {
  return String(s).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
}
function attr(tag, name) {
  const m = tag.match(new RegExp('\\s' + name + '="([^"]*)"'));
  return m ? decode(m[1]) : '';
}

// ---- read the cards ---------------------------------------------------
function readCards() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cards = [];
  const re = /<article\s[^>]*\bclass="card(?:\s[^"]*)?"[^>]*>[\s\S]*?<\/article>/g;
  let m;
  while ((m = re.exec(html))) {
    const block = m[0];
    const open = block.match(/^<article[^>]*>/)[0];
    const slug = attr(open, 'data-slug');
    const title = attr(open, 'data-title');
    const desc = attr(open, 'data-desc');
    const art = block.match(/<div class="card-art">\s*(<svg[\s\S]*?<\/svg>)/);
    const href = (block.match(/class="art-link" href="([^"]+)"/) || block.match(/<h3><a href="([^"]+)"/) || [])[1] || '';
    if (!slug || !art || !href) { console.warn('skip card (missing parts):', slug || '?'); continue; }
    // file name: games/snake.html -> snake ; extra/maze.html -> extra-maze
    const parts = href.replace(/^\.?\//, '').split('/');
    const base = parts[parts.length - 1].replace(/\.html$/, '');
    const name = parts.length > 1 && parts[0] !== 'games' ? parts[0] + '-' + base : base;
    cards.push({ slug, title, desc, svg: art[1], href, name });
  }
  return cards;
}

function svgBuffer(svg, w, h) {
  let s = svg;
  if (!/\sxmlns=/.test(s)) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  if (/xlink:href/.test(s) && !/xmlns:xlink=/.test(s)) s = s.replace('<svg', '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  // render at a fixed pixel size; viewBox 400x225 is kept, slice keeps aspect
  s = s.replace(/<svg([^>]*)>/, (all, a) => '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ` width="${w}" height="${h}">`);
  return Buffer.from(s);
}
async function artImage(svg, scale) {
  return loadImage(svgBuffer(svg, Math.round(400 * scale), Math.round(225 * scale)));
}

// ---- drawing helpers --------------------------------------------------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function brandGrad(ctx, x, y, s) {
  const g = ctx.createLinearGradient(x, y, x + s, y + s);
  g.addColorStop(0, C.violet);
  g.addColorStop(1, C.blue);
  return g;
}
// The site logo: white play triangle (path M9 7.5v9l8-4.5Z in a 24 box,
// drawn at 19/32 of the mark) on the violet-blue rounded square.
function drawPlay(ctx, cx, cy, size) {
  const u = size / 24; // size = width of the 24-unit box
  const ox = cx - 12 * u, oy = cy - 12 * u;
  ctx.beginPath();
  ctx.moveTo(ox + 9 * u, oy + 7.5 * u);
  ctx.lineTo(ox + 9 * u, oy + 16.5 * u);
  ctx.lineTo(ox + 17 * u, oy + 12 * u);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
}
function drawLogo(ctx, x, y, s) {
  roundRect(ctx, x, y, s, s, s * 9 / 32);
  ctx.fillStyle = brandGrad(ctx, x, y, s);
  ctx.fill();
  drawPlay(ctx, x + s / 2, y + s / 2, s * 19 / 32);
}
function wrap(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const t = cur ? cur + ' ' + words[i] : words[i];
    if (ctx.measureText(t).width <= maxW || !cur) { cur = t; continue; }
    lines.push(cur);
    cur = words[i];
    if (lines.length === maxLines) { cur = ''; lines.truncated = true; break; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines.truncated = true; }
  if (lines.truncated) {
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > maxW) last = last.replace(/\s*\S+$/, '');
    lines[maxLines - 1] = last.replace(/[,.;:!—-]+$/, '') + '…';
  }
  return lines;
}
// Full description if it fits in 2 lines (27px, then 24px); otherwise
// drop trailing sentences; ellipsis only as a last resort.
function fitTagline(ctx, desc, maxW) {
  const text = String(desc).trim();
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text];
  for (let n = sentences.length; n >= 1; n--) {
    const t = sentences.slice(0, n).join('').trim();
    for (const size of [27, 24]) {
      ctx.font = font('500', size);
      const lines = wrap(ctx, t, maxW, 2);
      if (!lines.truncated) return { size, lines };
    }
  }
  // One long sentence: cut it at a clause boundary and close it with a full stop.
  const clauses = sentences[0].trim().replace(/[.!?]+$/, '').split(/,\s+|\s+\u2014\s+|;\s+/);
  for (let n = clauses.length - 1; n >= 1; n--) {
    const t = clauses.slice(0, n).join(', ') + '.';
    for (const size of [27, 24]) {
      ctx.font = font('500', size);
      const lines = wrap(ctx, t, maxW, 2);
      if (!lines.truncated) return { size, lines };
    }
  }
  // Still too long: end the sentence just before a joining word
  // ("... every crystal" before "before your shots run out").
  const words = sentences[0].trim().replace(/[.!?]+$/, '').split(/\s+/);
  const joiners = /^(before|while|until|and|or|to|with|in|into|of|out|so|as|for|then|but|after|without)$/i;
  for (let n = words.length - 1; n >= 3; n--) {
    if (!joiners.test(words[n])) continue;
    const t = words.slice(0, n).join(' ').replace(/[,;:\u2014-]+$/, '') + '.';
    for (const size of [27, 24]) {
      ctx.font = font('500', size);
      const lines = wrap(ctx, t, maxW, 2);
      if (!lines.truncated) return { size, lines };
    }
  }
  ctx.font = font('500', 24);
  return { size: 24, lines: wrap(ctx, text, maxW, 2) };
}

// ---- PNG output (lossless; palette-quantised fallback if too big) ----
const MAX_BYTES = (+process.env.TA_MAX_KB || 250) * 1024;
function pngOf(canvas) {
  return canvas.toBuffer('image/png', { compressionLevel: 9, filters: canvas.PNG_ALL_FILTERS });
}
// Fallback: 256-colour palette PNG (median cut + light ordered dither).
function quantisedPng(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  // build histogram at 5 bits per channel
  const hist = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  let boxes = [[...hist.entries()].map(([k, n]) => [(k >> 10) & 31, (k >> 5) & 31, k & 31, n])];
  while (boxes.length < 256) {
    // split the box with the largest (range * count)
    let bi = -1, best = 0, bch = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      let n = 0;
      for (let c = 0; c < 3; c++) {
        let lo = 99, hi = -1;
        for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }
        const tot = b.reduce((s, p) => s + p[3], 0);
        const score = (hi - lo) * Math.sqrt(tot);
        if (score > best) { best = score; bi = i; bch = c; }
      }
    });
    if (bi < 0) break;
    const b = boxes[bi].sort((p, q) => p[bch] - q[bch]);
    const tot = b.reduce((s, p) => s + p[3], 0);
    let acc = 0, cut = 1;
    for (let i = 0; i < b.length - 1; i++) { acc += b[i][3]; if (acc >= tot / 2) { cut = i + 1; break; } }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  const pal = boxes.map(b => {
    let r = 0, g = 0, bl = 0, n = 0;
    for (const p of b) { r += p[0] * p[3]; g += p[1] * p[3]; bl += p[2] * p[3]; n += p[3]; }
    return [Math.round(r / n * 8.226), Math.round(g / n * 8.226), Math.round(bl / n * 8.226)];
  });
  const cache = new Map();
  let lastDist = 0;
  function nearest(r, g, b) {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    let v = cache.get(k);
    if (v !== undefined) { lastDist = v[1]; return v[0]; }
    let bd = 1e9, bi = 0;
    for (let i = 0; i < pal.length; i++) {
      const dr = pal[i][0] - r, dg = pal[i][1] - g, db = pal[i][2] - b;
      const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
      if (d < bd) { bd = d; bi = i; }
    }
    cache.set(k, [bi, bd]);
    lastDist = bd;
    return bi;
  }
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, d = (bayer[(y & 3) * 4 + (x & 3)] - 7.5) * 0.6;
      const cl = v => Math.max(0, Math.min(255, Math.round(v + d)));
      // flat colours (text, shapes) that the palette already holds: no dither
      const plain = nearest(data[i], data[i + 1], data[i + 2]);
      raw[y * (w + 1) + 1 + x] = lastDist < 60 ? plain : nearest(cl(data[i]), cl(data[i + 1]), cl(data[i + 2]));
    }
  }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32 ? zlib.crc32(tb) >>> 0 : crc32(tb));
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  const plte = Buffer.from(pal.flat());
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('PLTE', plte), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function posterised(canvas, bits) {
  const c2 = createCanvas(canvas.width, canvas.height);
  const x2 = c2.getContext('2d');
  x2.drawImage(canvas, 0, 0);
  const im = x2.getImageData(0, 0, c2.width, c2.height);
  const d = im.data, sh = 8 - bits, half = 1 << (sh - 1);
  for (let i = 0; i < d.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      const v = Math.min(255, ((d[i + k] + half) >> sh) << sh);
      d[i + k] = v | (v >> bits); // spread to full range
    }
  }
  x2.putImageData(im, 0, 0);
  return c2;
}
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function save(canvas, file) {
  let buf = pngOf(canvas);
  let note = '';
  // Too big: drop the lowest colour bits (invisible on gradients), then
  // fall back to a 256-colour palette as a last resort.
  for (const bits of [6, 5]) {
    if (buf.length <= MAX_BYTES) break;
    buf = pngOf(posterised(canvas, bits));
    note = ` (${bits}-bit colour)`;
  }
  if (buf.length > MAX_BYTES) { buf = quantisedPng(canvas); note = ' (256-colour)'; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return { bytes: buf.length, note };
}

// ---- game share image -------------------------------------------------
const ART_W = 760; // artwork region on the left
async function drawGame(card) {
  const cv = createCanvas(W, H);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Artwork: cover-crop 400x225 into ART_W x H.
  const scale = Math.max(ART_W / 400, H / 225);
  const img = await artImage(card.svg, scale);
  const dw = 400 * scale, dh = 225 * scale;
  ctx.drawImage(img, (ART_W - dw) / 2 - 10, (H - dh) / 2, dw, dh);
  // Soft fade of the artwork into the panel and a gentle vignette.
  let g = ctx.createLinearGradient(ART_W - 300, 0, ART_W + 30, 0);
  g.addColorStop(0, 'rgba(7,8,18,0)');
  g.addColorStop(0.5, 'rgba(7,8,18,0.55)');
  g.addColorStop(0.82, 'rgba(7,8,18,0.92)');
  g.addColorStop(1, 'rgba(7,8,18,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(7,8,18,0.25)');
  g.addColorStop(0.18, 'rgba(7,8,18,0)');
  g.addColorStop(0.8, 'rgba(7,8,18,0)');
  g.addColorStop(1, 'rgba(7,8,18,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ART_W + 30, H);

  // Panel: dark gradient with a faint brand glow.
  const px = ART_W + 30;
  ctx.fillStyle = C.bg;
  ctx.fillRect(px, 0, W - px, H);
  g = ctx.createLinearGradient(ART_W - 120, 0, W, 0);
  g.addColorStop(0, 'rgba(18,21,43,0)');
  g.addColorStop(1, 'rgba(18,21,43,0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(ART_W - 120, 0, W - ART_W + 120, H);
  const glow = ctx.createRadialGradient(W - 40, 40, 10, W - 40, 40, 420);
  glow.addColorStop(0, 'rgba(124,92,255,0.30)');
  glow.addColorStop(1, 'rgba(124,92,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ART_W - 120, 0, W - ART_W + 120, H);

  // Text column.
  const tx = ART_W - 10, tw = W - tx - 56;
  // Kicker pill
  ctx.font = font('bold', 20);
  const kicker = card.name.startsWith('extra-') ? 'MINI GAME' : 'FREE GAME';
  const kw = ctx.measureText(kicker).width + 36;
  roundRect(ctx, tx, 92, kw, 38, 19);
  ctx.fillStyle = 'rgba(124,92,255,0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(124,92,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#c9bcff';
  ctx.textBaseline = 'middle';
  ctx.fillText(kicker, tx + 18, 112);

  // Title: biggest size that fits in 2 lines.
  ctx.textBaseline = 'alphabetic';
  let size = 76, lines;
  for (; size >= 44; size -= 2) {
    ctx.font = font('800', size);
    lines = wrap(ctx, card.title, tw, 2);
    if (!lines.truncated && lines.every(l => ctx.measureText(l).width <= tw)) break;
  }
  ctx.fillStyle = C.ink;
  let y = 160 + size;
  for (const l of lines) { ctx.fillText(l, tx, y); y += size * 1.08; }
  y += 6;
  // Accent bar
  roundRect(ctx, tx, y - size * 0.35, 64, 6, 3);
  ctx.fillStyle = brandGrad(ctx, tx, y, 64);
  ctx.fill();
  y += 46;
  // Tagline, max 2 lines.
  let tl = fitTagline(ctx, card.desc, tw);
  ctx.font = font('500', tl.size);
  ctx.fillStyle = C.inkSoft;
  for (const l of tl.lines) { ctx.fillText(l, tx, y); y += Math.round(tl.size * 1.4); }

  // Footer brand line.
  const fy = H - 70;
  drawLogo(ctx, tx, fy - 22, 44);
  ctx.font = font('bold', 22);
  ctx.fillStyle = C.ink;
  ctx.textBaseline = 'middle';
  ctx.fillText('Tiny Arcade', tx + 58, fy - 9);
  ctx.font = font('500', 18);
  ctx.fillStyle = C.muted;
  ctx.fillText('Play free in your browser', tx + 58, fy + 15);
  ctx.textBaseline = 'alphabetic';

  // Big "play" button over the art.
  const bx = 70, by = H - 120;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, bx, by, 196, 64, 32);
  ctx.fillStyle = brandGrad(ctx, bx, by, 196);
  ctx.fill();
  ctx.restore();
  drawPlay(ctx, bx + 40, by + 32, 40);
  ctx.font = font('bold', 26);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText('Play now', bx + 70, by + 33);
  ctx.textBaseline = 'alphabetic';
  return cv;
}

// ---- home collage -----------------------------------------------------
async function drawHome(cards) {
  const cv = createCanvas(W, H);
  const ctx = cv.getContext('2d');
  let g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, C.bg);
  g.addColorStop(1, C.bgSoft);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 8 artworks in a tilted 3-column wall on the right.
  const pick = ['fruit-slice', 'nova-rush', 'snake', 'beat-lanes', 'breaker', 'putt-planet', 'chain-pop', 'extra-orbit', 'sky-hopper']
    .map(s => cards.find(c => c.slug === s)).filter(Boolean);
  while (pick.length < 9 && pick.length < cards.length) {
    const c = cards.find(k => !pick.includes(k)); if (!c) break; pick.push(c);
  }
  const tw = 300, th = 169, gap = 22;
  ctx.save();
  ctx.translate(900, 300);
  ctx.rotate(-0.16);
  const slots = [0, 1, 2, 3, 4, 5, 7, 8]; // 8 tiles; bottom-left slot sits under the text
  for (let k = 0; k < Math.min(slots.length, pick.length); k++) {
    const i = slots[k];
    const col = i % 3, row = Math.floor(i / 3);
    const x = (col - 1) * (tw + gap) - tw / 2 + (col - 1) * 0 , y = (row - 1) * (th + gap) - th / 2 + (col === 1 ? -60 : col === 2 ? 40 : 0);
    const img = await artImage(pick[k].svg, 1.5);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    roundRect(ctx, x, y, tw, th, 18);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, tw, th, 18);
    ctx.clip();
    ctx.drawImage(img, x, y, tw, th);
    ctx.restore();
    roundRect(ctx, x + 0.5, y + 0.5, tw - 1, th - 1, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Left fade panel for text.
  g = ctx.createLinearGradient(0, 0, 760, 0);
  g.addColorStop(0, 'rgba(7,8,18,1)');
  g.addColorStop(0.7, 'rgba(7,8,18,0.96)');
  g.addColorStop(1, 'rgba(7,8,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(140, 120, 10, 140, 120, 460);
  glow.addColorStop(0, 'rgba(124,92,255,0.28)');
  glow.addColorStop(1, 'rgba(124,92,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const x = 72;
  drawLogo(ctx, x, 120, 84);
  ctx.font = font('800', 84);
  ctx.fillStyle = C.ink;
  ctx.fillText('Tiny', x, 300);
  const tinyW = ctx.measureText('Tiny ').width;
  ctx.fillStyle = '#9d86ff';
  ctx.fillText('Arcade', x + tinyW, 300);
  ctx.font = font('bold', 40);
  ctx.fillStyle = C.ink;
  ctx.fillText(`${cards.length} free games, no sign-up`, x, 372);
  ctx.font = font('500', 26);
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('Quick mini games that play right in your browser.', x, 424);
  ctx.fillText('Phone, tablet or desktop.', x, 460);
  // URL pill
  ctx.font = font('bold', 22);
  const url = 'arcade.manasonroads.cv';
  const uw = ctx.measureText(url).width + 44;
  roundRect(ctx, x, 506, uw, 48, 24);
  ctx.fillStyle = brandGrad(ctx, x, 506, uw);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText(url, x + 22, 531);
  ctx.textBaseline = 'alphabetic';
  return cv;
}

// ---- icons ------------------------------------------------------------
function drawIcon(size, maskable) {
  const cv = createCanvas(size, size);
  const ctx = cv.getContext('2d');
  if (maskable) {
    // Full-bleed gradient; the logo stays inside the 80% safe zone.
    ctx.fillStyle = brandGrad(ctx, 0, 0, size);
    ctx.fillRect(0, 0, size, size);
    const glow = ctx.createRadialGradient(size * 0.3, size * 0.25, 0, size * 0.3, size * 0.25, size * 0.8);
    glow.addColorStop(0, 'rgba(255,255,255,0.14)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    drawPlay(ctx, size / 2 + size * 0.012, size / 2, size * 0.8);
  } else {
    // Transparent corners, rounded square like the site's brand mark.
    const pad = size * 0.04, s = size - pad * 2;
    roundRect(ctx, pad, pad, s, s, s * 9 / 32);
    ctx.fillStyle = brandGrad(ctx, pad, pad, s);
    ctx.fill();
    ctx.save();
    roundRect(ctx, pad, pad, s, s, s * 9 / 32);
    ctx.clip();
    const glow = ctx.createRadialGradient(size * 0.3, size * 0.25, 0, size * 0.3, size * 0.25, size * 0.8);
    glow.addColorStop(0, 'rgba(255,255,255,0.14)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
    drawPlay(ctx, size / 2 + size * 0.012, size / 2, s * 0.74);
  }
  return cv;
}

// ---- main -------------------------------------------------------------
(async function main() {
  const cards = readCards();
  if (!cards.length) { console.error('No game cards found in index.html'); process.exit(1); }
  const outDir = path.join(ROOT, 'img', 'share');
  const names = new Set();
  let n = 0;
  for (const card of cards) {
    if (names.has(card.name)) { console.warn('duplicate share name, skipped:', card.name); continue; }
    names.add(card.name);
    if (only.length && !only.includes(card.name)) continue;
    const r = save(await drawGame(card), path.join(outDir, card.name + '.png'));
    console.log(`img/share/${card.name}.png  ${(r.bytes / 1024).toFixed(0)} KB${r.note}  ${card.title}`);
    n++;
  }
  if (!only.length || only.includes('home')) {
    const r = save(await drawHome(cards), path.join(outDir, 'home.png'));
    console.log(`img/share/home.png  ${(r.bytes / 1024).toFixed(0)} KB${r.note}`);
    n++;
  }
  if (!noIcons && !only.length) {
    const iconDir = path.join(ROOT, 'icons');
    fs.mkdirSync(iconDir, { recursive: true });
    for (const [file, size, mask] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['maskable-512.png', 512, true]]) {
      fs.writeFileSync(path.join(iconDir, file), pngOf(drawIcon(size, mask)));
      console.log('icons/' + file);
    }
  }
  console.log(`Done: ${n} share image(s).`);
})().catch(e => { console.error(e); process.exit(1); });

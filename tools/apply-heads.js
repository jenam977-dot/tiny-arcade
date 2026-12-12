#!/usr/bin/env node
/*
 * Tiny Arcade — add the PWA head block and per-page share images.
 *
 * Run from the repo root (no dependencies):
 *   node tools/apply-heads.js           # write changes
 *   node tools/apply-heads.js --check   # only report what would change
 *
 * For every page (root *.html, games/*.html, extra/*.html; not google*.html
 * or offline.html) it:
 *   1. puts this block just before </head>, replacing an earlier copy:
 *        <!-- ta-head --> manifest link, theme-color, app-capable metas,
 *        app title, <script src="/js/pwa.js" defer> <!-- /ta-head -->
 *      (theme-color is left out when the page already sets its own one)
 *   2. points og:image and twitter:image at the page's own share image
 *      (img/share/<name>.png; games/snake.html -> snake.png,
 *      extra/maze.html -> extra-maze.png) or at img/share/home.png,
 *   3. adds or updates og:image:alt right after og:image.
 * Nothing else in the page is touched. Safe to run again.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const CHECK = process.argv.includes('--check');
const SITE = 'https://arcade.manasonroads.cv';
const THEME = '#070812';
const START = '<!-- ta-head -->';
const END = '<!-- /ta-head -->';

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('Run this from the repo root (index.html not found in ' + ROOT + ').');
  process.exit(1);
}

function list(dir) {
  const d = path.join(ROOT, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.html')).sort().map((f) => (dir ? dir + '/' : '') + f);
}
const pages = [...list(''), ...list('games'), ...list('extra')]
  .filter((p) => !/^google[^/]*\.html$/.test(path.basename(p)) && p !== 'offline.html');

function decode(s) {
  return String(s).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Game titles from the home page cards, keyed by page path.
const titles = {};
let gameCount = 0;
{
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const re = /<article\s[^>]*\bclass="card(?:\s[^"]*)?"[^>]*>[\s\S]*?<\/article>/g;
  let m;
  while ((m = re.exec(html))) {
    gameCount++;
    const open = m[0].match(/^<article[^>]*>/)[0];
    const t = (open.match(/\sdata-title="([^"]*)"/) || [])[1];
    const href = (m[0].match(/class="art-link" href="([^"]+)"/) || m[0].match(/<h3><a href="([^"]+)"/) || [])[1];
    if (t && href) titles[href.replace(/^\.?\//, '')] = decode(t);
  }
}
const HOME_ALT = `Tiny Arcade — ${gameCount || 24} free games, no sign-up`;

function shareName(page) {
  const parts = page.split('/');
  const base = parts[parts.length - 1].replace(/\.html$/, '');
  if (parts.length === 1) return base === 'index' ? 'home' : base;
  return parts[0] === 'games' ? base : parts[0] + '-' + base;
}

// Find a <meta> tag by attribute (property/name) value, either attribute order.
function metaRe(attr, value) {
  const v = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`<meta\\b(?=[^>]*\\s${attr}="${v}")[^>]*>`, 'i');
}
function setContent(tag, value) {
  if (/\scontent="[^"]*"/.test(tag)) return tag.replace(/\scontent="[^"]*"/, ` content="${esc(value)}"`);
  return tag.replace(/\s*\/?>$/, (end) => ` content="${esc(value)}"${end.trim()}`);
}

function headBlock(hasTheme) {
  const lines = [
    START,
    '<link rel="manifest" href="/manifest.webmanifest">',
    hasTheme ? null : `<meta name="theme-color" content="${THEME}">`,
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="Tiny Arcade">',
    '<script src="/js/pwa.js" defer></script>',
    END
  ].filter(Boolean);
  return lines.join('\n');
}

const report = [];
let changedFiles = 0;
for (const page of pages) {
  const file = path.join(ROOT, page);
  const before = fs.readFileSync(file, 'utf8');
  let html = before;
  const notes = [];

  // 1. head block
  const blockRe = new RegExp(`${START.replace(/[-/]/g, '\\$&')}[\\s\\S]*?${END.replace(/[-/]/g, '\\$&')}\\n?`);
  const outside = html.replace(blockRe, '');
  const hasTheme = metaRe('name', 'theme-color').test(outside);
  const block = headBlock(hasTheme);
  if (blockRe.test(html)) {
    html = html.replace(blockRe, block + '\n');
  } else if (/<\/head>/i.test(html)) {
    html = html.replace(/([ \t]*)<\/head>/i, (all, indent) => block + '\n' + indent + '</head>');
  } else {
    notes.push('no </head>, head block skipped');
  }
  if (hasTheme) notes.push('own theme-color kept');

  // 2. share image
  const name = shareName(page);
  const own = name !== 'home' && fs.existsSync(path.join(ROOT, 'img', 'share', name + '.png'));
  const img = `${SITE}/img/share/${own ? name : 'home'}.png`;
  const alt = own ? (titles[page] || decode(((outside.match(metaRe('property', 'og:title')) || [''])[0].match(/content="([^"]*)"/) || [, 'Tiny Arcade'])[1])) : HOME_ALT;

  const ogRe = metaRe('property', 'og:image');
  const ogM = html.match(ogRe);
  if (ogM) {
    html = html.replace(ogRe, setContent(ogM[0], img));
    const altRe = metaRe('property', 'og:image:alt');
    const altM = html.match(altRe);
    if (altM) {
      html = html.replace(altRe, setContent(altM[0], alt));
    } else {
      // insert on the line after og:image, same indentation
      html = html.replace(/^([ \t]*)(<meta\b(?=[^>]*\sproperty="og:image")[^>]*>)[ \t]*(\r?\n)/m,
        (all, indent, tag, nl) => `${indent}${tag}${nl}${indent}<meta property="og:image:alt" content="${esc(alt)}">${nl}`);
    }
  } else {
    notes.push('no og:image');
  }
  const twRe = metaRe('name', 'twitter:image');
  const twM = html.match(twRe);
  if (twM) html = html.replace(twRe, setContent(twM[0], img));
  else notes.push('no twitter:image');

  const changed = html !== before;
  if (changed) {
    changedFiles++;
    if (!CHECK) fs.writeFileSync(file, html);
  }
  report.push(`${changed ? (CHECK ? 'would change' : 'updated     ') : 'unchanged   '}  ${page.padEnd(24)} -> ${own ? name : 'home'}.png${notes.length ? '  (' + notes.join('; ') + ')' : ''}`);
}

console.log(report.join('\n'));
console.log(`\n${pages.length} page(s) checked, ${changedFiles} ${CHECK ? 'would change' : 'changed'}.`);
if (CHECK && changedFiles) process.exitCode = 0;

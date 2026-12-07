{
/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const app = $('#app');
const V = Object.fromEntries(VULNS.map(v => [v.key, v]));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const STARTERS = ['overflow', 'fmt', 'cmdi'];

/* ================= persistent state ================= */
const KEY = 'bugcollector.v1';
const DEF = { money: 0, xp: 0, level: 1, unlocked: STARTERS.slice(), stats: {}, lastSeen: {}, streak: 0, best: 0,
  round: 0, sound: true, newUnlock: null, lastSnip: -1, earned: 0, sgSeen: [] };
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.assign(JSON.parse(JSON.stringify(DEF)), s || {}); }
  catch (e) { return JSON.parse(JSON.stringify(DEF)); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
const stat = k => (S.stats[k] = S.stats[k] || { found: 0, missed: 0, seen: 0 });

/* ================= progression ================= */
const xpNeed = L => 80 + 40 * L;                 // XP to go from L to L+1
const decoyCount = L => Math.min(L - 1, 11);     // extra functions in the codebase
const estLines = L => 10 + decoyCount(L) * 9;
const rankOf = L => RANKS.filter(r => L >= r[0]).pop()[1];
const r5 = n => Math.round(n / 5) * 5;
const SG = Object.fromEntries(SAFEGUARDS.map(g => [g.key, g]));
const sgUnlocked = () => SAFEGUARDS.filter(g => S.level >= g.level);
const sgUnseen = () => sgUnlocked().filter(g => !S.sgSeen.includes(g.key));
// a snippet's key = its first function name (used to look up PATCHES)
const snipKey = sn => (sn.code.match(/^[A-Za-z][^\n;=(]*?(\w+)\(/m) || [])[1];
const proseOrCode = t => /^[A-Z][a-z]/.test(t) ? `<p class="fixtext">${esc(t)}</p>` : codeBlock(t);
function addXP(n) {
  S.xp += n; let ups = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; ups++; }
  return ups;
}

/* ================= sound + haptics ================= */
let ac = null;
function tone(seq) {
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    let t = ac.currentTime;
    for (const [f, d, type = 'triangle', vol = .12] of seq) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.start(t); o.stop(t + d); t += d * .8;
    }
  } catch (e) {}
}
const SFX = {
  tap: () => tone([[880, .04, 'sine', .05]]),
  good: () => tone([[523, .1], [659, .1], [784, .1], [1047, .22]]),
  miss: () => tone([[330, .16, 'sine', .1], [262, .28, 'sine', .1]]),
  coin: () => tone([[988, .07, 'square', .05], [1319, .18, 'square', .05]]),
  unlock: () => tone([[392, .12], [523, .12], [659, .12], [784, .12], [1047, .35]]),
  level: () => tone([[523, .1], [784, .1], [1047, .1], [1568, .3]])
};
function buzz(ms) { try { if (window.Android && Android.vibrate) Android.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

/* ================= critter art (procedural SVG) ================= */
function critter(v, o = {}) {
  const L = v.look, lock = !!o.locked, id = 'cr' + v.key + (lock ? 'x' : '');
  const h = L.hue;
  const base = lock ? 'var(--line)' : `hsl(${h} 62% 50%)`;
  const dark = lock ? 'var(--line)' : `hsl(${h} 55% 25%)`;
  const light = lock ? 'var(--line)' : `hsl(${h} 90% 76%)`;
  const legc = lock ? 'var(--line)' : `hsl(${h} 35% 17%)`;
  let ab = { cy: 74, rx: 24, ry: 28 }, th = { cy: 44, rx: 14, ry: 11 }, hd = { cy: 27, r: 10 };
  const B = L.body;
  if (B === 'wide') ab = { cy: 72, rx: 31, ry: 24 };
  if (B === 'long') ab = { cy: 77, rx: 17, ry: 31 };
  if (B === 'small') { ab = { cy: 70, rx: 18, ry: 20 }; th = { cy: 47, rx: 11, ry: 9 }; hd = { cy: 34, r: 8 }; }
  if (B === 'wasp') { ab = { cy: 82, rx: 17, ry: 24 }; th = { cy: 45, rx: 13, ry: 12 }; }
  if (B === 'mantis') { ab = { cy: 82, rx: 12, ry: 25 }; th = { cy: 46, rx: 7, ry: 15 }; hd = { cy: 24, r: 9 }; }
  if (B === 'grub') { ab = { cy: 70, rx: 22, ry: 32 }; th = { cy: 40, rx: 0, ry: 0 }; hd = { cy: 30, r: 13 }; }
  if (B === 'spider') { ab = { cy: 78, rx: 24, ry: 25 }; th = { cy: 45, rx: 16, ry: 14 }; hd = { cy: 33, r: 0 }; }
  if (B === 'cricket') { ab = { cy: 77, rx: 15, ry: 28 }; th = { cy: 45, rx: 13, ry: 12 }; }
  const seg = B === 'segmented';
  let s = '';
  // legs
  const legLine = (pts, w = 3) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${legc}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const pair = (y, x0, k, f, w) => legLine([[60 - x0, y], [60 - x0 - k[0], y + k[1]], [60 - x0 - f[0], y + f[1]]], w) + legLine([[60 + x0, y], [60 + x0 + k[0], y + k[1]], [60 + x0 + f[0], y + f[1]]], w);
  if (seg) {
    for (let i = 0; i < 7; i++) { const y = 30 + i * 11; s += pair(y, 9, [12, -2], [18, 4], 2.4); }
  } else if (L.legs === 8) {
    const x0 = th.rx * .7, sc = B === 'spider' ? 1 : .7;
    [[-8, [26, -14], [36, -4]], [-2, [28, -8], [42, 6]], [4, [26, 4], [40, 20]], [10, [22, 14], [32, 34]]]
      .forEach(([dy, k, f]) => s += pair(th.cy + dy, x0, k.map(n => n * sc), f.map(n => n * sc), 2.8));
  } else {
    const x0 = Math.max(th.rx, 8) * .75, cy = B === 'grub' ? 50 : th.cy, legSc = B === 'grub' ? .45 : 1;
    let legs = [[-6, [18, -8], [24, -20]], [0, [20, 2], [30, 4]], [6, [18, 12], [26, 30]]];
    if (B === 'mantis') legs[0] = [-10, [14, -16], [6, -26]];
    legs.forEach(([dy, k, f], i) => s += pair(cy + dy, x0, k.map(n => n * legSc), f.map(n => n * legSc), B === 'mantis' && i === 0 ? 4.5 : 3));
    if (B === 'cricket') s += pair(th.cy + 10, x0, [20, 26], [14, 52], 5);
  }
  // antennae
  const ay = (hd.r ? hd.cy - hd.r + 2 : th.cy - th.ry + 2);
  const ant = L.antenna;
  const A = (d) => `<path d="${d}" fill="none" stroke="${legc}" stroke-width="2.2" stroke-linecap="round"/>`;
  const mir = d => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (m, x, y) => (120 - +x) + ',' + y);
  let ad = '';
  if (ant === 'straight') ad = `M56,${ay} L44,${ay - 16}`;
  if (ant === 'long') ad = `M56,${ay} Q40,${ay - 20} 22,${ay - 22}`;
  if (ant === 'curly') ad = `M56,${ay} Q46,${ay - 18} 40,${ay - 12} Q36,${ay - 6} 42,${ay - 6}`;
  if (ant === 'club' || ant === 'feather') ad = `M56,${ay} Q48,${ay - 10} 44,${ay - 17}`;
  if (ad) { s += A(ad) + A(mir(ad)); }
  if (ant === 'club') s += `<circle cx="44" cy="${ay - 18}" r="3.4" fill="${legc}"/><circle cx="76" cy="${ay - 18}" r="3.4" fill="${legc}"/>`;
  if (ant === 'feather') { for (let i = 0; i < 3; i++) { const y = ay - 7 - i * 4; s += A(`M${49 - i * 1.6},${y} l-5,-1`) + A(`M${71 + i * 1.6},${y} l5,-1`); } }
  // body
  const defs = `<defs><radialGradient id="${id}g" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <clipPath id="${id}c"><ellipse cx="60" cy="${ab.cy}" rx="${ab.rx}" ry="${ab.ry}"/></clipPath></defs>`;
  const fill = `url(#${id}g)`;
  let body = `<ellipse cx="64" cy="${(seg ? 62 : ab.cy) + 5}" rx="${seg ? 16 : ab.rx + 4}" ry="${seg ? 44 : ab.ry + 3}" fill="#000" opacity=".14"/>`;
  if (seg) {
    for (let i = 6; i >= 0; i--) body += `<circle cx="60" cy="${30 + i * 11}" r="${10 - Math.abs(i - 3) * .6}" fill="${fill}" stroke="${dark}" stroke-width="1"/>`;
    body += `<circle cx="60" cy="20" r="9" fill="${fill}" stroke="${dark}" stroke-width="1"/>`;
    if (!lock) for (let i = 0; i < 7; i++) body += `<circle cx="60" cy="${30 + i * 11}" r="2.2" fill="${light}" opacity=".8"/>`;
  } else {
    if (L.wings) body += `<ellipse cx="44" cy="${ab.cy - 4}" rx="13" ry="${ab.ry * .9}" transform="rotate(18 44 ${ab.cy - 4})" fill="${lock ? 'var(--line)' : '#fff'}" opacity=".45" stroke="${light}"/>
      <ellipse cx="76" cy="${ab.cy - 4}" rx="13" ry="${ab.ry * .9}" transform="rotate(-18 76 ${ab.cy - 4})" fill="${lock ? 'var(--line)' : '#fff'}" opacity=".45" stroke="${light}"/>`;
    if (L.pincers) body += A(`M54,${ab.cy + ab.ry - 2} Q50,${ab.cy + ab.ry + 12} 56,${ab.cy + ab.ry + 18}`) + A(`M66,${ab.cy + ab.ry - 2} Q70,${ab.cy + ab.ry + 12} 64,${ab.cy + ab.ry + 18}`);
    body += `<g opacity="${L.ghost && !lock ? .78 : 1}"><ellipse cx="60" cy="${ab.cy}" rx="${ab.rx}" ry="${ab.ry}" fill="${fill}" stroke="${dark}" stroke-width="1.2"/>`;
    if (!lock) {
      let p = '';
      if (L.pattern === 'dots') [[-8, -10], [9, -4], [-4, 8], [8, 14], [-11, 18], [0, -20]].forEach(([dx, dy]) => p += `<circle cx="${60 + dx * ab.rx / 24}" cy="${ab.cy + dy * ab.ry / 28}" r="${3.2 * ab.rx / 24 + .6}" fill="${dark}" opacity=".75"/>`);
      if (L.pattern === 'stripes') for (let i = -2; i <= 2; i++) p += `<rect x="20" y="${ab.cy + i * ab.ry * .36 - 2.5}" width="80" height="5" fill="${dark}" opacity=".7"/>`;
      if (L.pattern === 'chevron') for (let i = -1; i <= 2; i++) p += `<polyline points="${60 - ab.rx},${ab.cy + i * 11 - 6} 60,${ab.cy + i * 11 + 4} ${60 + ab.rx},${ab.cy + i * 11 - 6}" fill="none" stroke="${dark}" stroke-width="3.5" opacity=".7"/>`;
      body += `<g clip-path="url(#${id}c)">${p}</g>`;
      body += `<ellipse cx="${60 - ab.rx * .35}" cy="${ab.cy - ab.ry * .45}" rx="${ab.rx * .28}" ry="${ab.ry * .16}" fill="#fff" opacity=".35"/>`;
      if (B === 'grub') for (let i = -3; i <= 3; i++) body += `<path d="M${60 - ab.rx * .9},${ab.cy + i * 8} Q60,${ab.cy + i * 8 + 4} ${60 + ab.rx * .9},${ab.cy + i * 8}" fill="none" stroke="${dark}" stroke-width="1.2" opacity=".5"/>`;
    }
    body += `</g>`;
    if (th.rx) body += `<ellipse cx="60" cy="${th.cy}" rx="${th.rx}" ry="${th.ry}" fill="${fill}" stroke="${dark}" stroke-width="1.2"/>`;
    if (hd.r) body += `<circle cx="60" cy="${hd.cy}" r="${hd.r}" fill="${lock ? 'var(--line)' : dark}"/>`;
  }
  // eyes
  if (!lock) {
    const ey = seg ? 18 : (hd.r ? hd.cy - 1 : th.cy - th.ry * .45), ex = seg ? 4 : (hd.r ? hd.r * .45 : 5), er = seg ? 2.6 : (hd.r ? Math.max(2.6, hd.r * .32) : 2.4);
    for (const sx of [-1, 1]) body += `<circle cx="${60 + sx * ex}" cy="${ey}" r="${er}" fill="#fff"/><circle cx="${60 + sx * ex + .5}" cy="${ey - .4}" r="${er * .5}" fill="#111"/>`;
    if (B === 'spider') for (const sx of [-1, 1]) body += `<circle cx="${60 + sx * 9}" cy="${ey + 3}" r="1.6" fill="#fff"/>`;
  } else {
    body += `<text x="60" y="${(seg ? 62 : ab.cy) + 8}" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="24" font-weight="700" fill="var(--card)">?</text>`;
  }
  if (o.pin) body += `<circle cx="60" cy="${seg ? 40 : th.cy || 40}" r="4" fill="#b3261e" stroke="#5c120d"/><circle cx="58.8" cy="${(seg ? 40 : th.cy || 40) - 1.2}" r="1.2" fill="#fff" opacity=".8"/>`;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(lock ? 'Locked specimen' : v.critter)}"${o.wig ? ' class="wig"' : ''}>${defs}${s}${body}</svg>`;
}
const tierHTML = t => `<span class="tier" aria-label="Difficulty ${t} of 5">${'●'.repeat(t)}<i>${'●'.repeat(5 - t)}</i></span>`;

/* ================= C syntax highlight ================= */
const KW = new Set('int char void if else return for while do struct const static unsigned signed size_t ssize_t uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t sizeof goto NULL FILE break continue switch case default long short'.split(' '));
function hl(src, st) {
  let out = '', i = 0;
  const span = (c, t) => `<span class="${c}">${esc(t)}</span>`;
  while (i < src.length) {
    if (st.inC) {
      const j = src.indexOf('*/', i);
      if (j < 0) { out += span('c', src.slice(i)); break; }
      out += span('c', src.slice(i, j + 2)); i = j + 2; st.inC = false; continue;
    }
    const ch = src[i], rest = src.slice(i);
    if (rest.startsWith('/*')) { const j = src.indexOf('*/', i + 2); if (j < 0) { out += span('c', rest); st.inC = true; break; } out += span('c', src.slice(i, j + 2)); i = j + 2; continue; }
    if (rest.startsWith('//')) { out += span('c', rest); break; }
    if (ch === '"' || ch === "'") {
      let j = i + 1; while (j < src.length && src[j] !== ch) { if (src[j] === '\\') j++; j++; }
      out += span('s', src.slice(i, j + 1)); i = j + 1; continue;
    }
    if (ch === '#' && /^#\w+/.test(rest)) { const m = rest.match(/^#\w+/); out += span('p', m[0]); i += m[0].length; continue; }
    let m;
    if ((m = rest.match(/^(0x[0-9a-fA-F]+|\d+)/)) && !/\w/.test(src[i - 1] || '')) { out += span('n', m[0]); i += m[0].length; continue; }
    if ((m = rest.match(/^[A-Za-z_]\w*/))) {
      const w = m[0], after = src.slice(i + w.length).trimStart();
      if (KW.has(w)) out += span('k', w);
      else if (after[0] === '(') out += span('f', w);
      else if (/^[A-Z][A-Z0-9_]{2,}$/.test(w)) out += span('n', w);
      else out += esc(w);
      i += w.length; continue;
    }
    out += esc(ch); i++;
  }
  return out;
}
const codeBlock = txt => { const st = {}; return `<div class="fix">${txt.split('\n').map(l => hl(l, st)).join('\n')}</div>`; };

/* ================= round generation ================= */
function parseLine(raw) {
  const i = raw.indexOf(' //@');
  if (i < 0) return { t: raw };
  const t = raw.slice(0, i).replace(/\s+$/, ''), tag = raw.slice(i + 4);
  if (tag.startsWith('BUG')) return { t, bug: true };
  if (tag.startsWith('SAFE:')) return { t, safe: tag.slice(5).trim() };
  return { t };
}
function pickType() {
  if (S.newUnlock && S.unlocked.includes(S.newUnlock)) { const k = S.newUnlock; S.newUnlock = null; return k; }
  const w = S.unlocked.map(k => {
    const since = S.round - (S.lastSeen[k] ?? -20);
    return 1 + Math.min(4, since / 2) + (stat(k).seen < 2 ? 3 : 0);
  });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return S.unlocked[i]; }
  return S.unlocked[0];
}
let R = null;   // current round
function newRound() {
  const type = pickType();
  const pool = SNIPPETS.map((s, i) => [s, i]).filter(([s, i]) => s.type === type && i !== S.lastSnip);
  const [snip, si] = rnd(pool.length ? pool : SNIPPETS.map((s, i) => [s, i]).filter(([s]) => s.type === type));
  S.lastSnip = si;
  // decoys: favour lookalikes of unlocked types, since those are the ones that fool you
  const n = decoyCount(S.level);
  const cand = shuffle(DECOYS).map(d => ({ d, w: Math.random() * (d.near && S.unlocked.includes(d.near) ? 3 : 1) }))
    .sort((a, b) => b.w - a.w).slice(0, n).map(x => x.d);
  const [device, file] = rnd(DEVICES);
  const blocks = shuffle([snip, ...cand]);
  // safeguards: each one you have unlocked is switched on in ~75% of builds
  const sgs = sgUnlocked().filter(() => Math.random() < .75);
  const raw = [`/* ${file}: ${device} firmware */`];
  if (sgs.length) raw.push(`/* built with: ${sgs.map(g => g.short).join(', ')} */`);
  raw.push('#include <stdio.h>', '#include <stdlib.h>', '#include <string.h>');
  for (const b of blocks) { raw.push(''); raw.push(...b.code.split("\n")); }
  // only the real snippet's //@BUG tags count (decoys never contain them)
  const lines = raw.map(parseLine);
  R = { type, snip, lines, device, file, sgs, sel: null, phase: 'hunt', peek: false };
  // optional patch bonus: the real fix + two tempting wrong ones
  const P = PATCHES[snipKey(snip)];
  R.patch = P ? { opts: shuffle([{ c: snip.fix, ok: true, why: P.ok }, ...P.wrong.map(([c, why]) => ({ c, why }))]), pick: null, shown: false } : null;
  // optional safeguard question, only for clear-cut (safeguard, bug type) pairs; favour ones that DO something
  const qs = sgs.filter(g => g.effect[type] && !(g.skip || []).includes(snipKey(snip)));
  if (qs.length) {
    const w = qs.map(g => g.effect[type][0] === 'none' ? 1 : 3);
    let x = Math.random() * w.reduce((a, b) => a + b, 0), g = qs[0];
    for (let i = 0; i < qs.length; i++) { x -= w[i]; if (x <= 0) { g = qs[i]; break; } }
    R.sgq = { g, pick: null };
  }
  S.round++; S.lastSeen[type] = S.round; stat(type).seen++;
  save();
}

/* ================= navigation ================= */
const stack = [];
function go(name, arg, replace) {
  if (replace) stack.pop();
  stack.push([name, arg]);
  render();
  window.scrollTo(0, 0);
}
function back() {
  if ($('.scrim') && R && R.phase === 'inplay') { R.phase = 'hunt'; render(); return true; }
  if (stack.length <= 1) return false;
  stack.pop(); render(); return true;
}
window.onAndroidBack = () => back();
function render() {
  const [name, arg] = stack[stack.length - 1];
  app.innerHTML = VIEWS[name](arg);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { SFX.tap(); go(b.dataset.go, b.dataset.arg); });
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { SFX.tap(); back(); });
  (BIND[name] || (() => {}))(arg);
}
function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
const topbar = (title, sub, right = '') => `<header class="bar"><button class="icon-btn" data-back aria-label="Back">←</button><div class="t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</header>`;

/* ================= views ================= */
const VIEWS = {}, BIND = {};

VIEWS.home = () => {
  const owned = S.unlocked.length, affordable = VULNS.filter(v => !S.unlocked.includes(v.key) && v.price <= S.money).length;
  const pins = VULNS.map(v => {
    const has = S.unlocked.includes(v.key);
    return `<div class="pin">${critter(v, { locked: !has, pin: has })}<small>${has ? esc(v.critter) : ''}</small></div>`;
  }).join('');
  const first = S.round === 0;
  return `<section class="screen">
  <div class="case">
    <h1>Bug Collector</h1>
    <p class="sub">Hunt vulnerabilities in gadget firmware. Pin every species.</p>
    <div class="drawer" aria-label="Your specimen collection">${pins}</div>
  </div>
  <div class="player">
    <div class="prow"><div><span class="lvl">Level ${S.level}</span> <span class="rank">${rankOf(S.level)}</span></div><div class="money">${money(S.money)}</div></div>
    <div class="xpbar" aria-label="Experience"><i style="width:${Math.min(100, S.xp / xpNeed(S.level) * 100)}%"></i></div>
    <div class="xpnum"><span>${S.xp} / ${xpNeed(S.level)} XP</span><span>Streak ${S.streak} · Best ${S.best}</span></div>
  </div>
  <div class="menu">
    ${first ? `<div class="hint-card"><b>How it works.</b> Each target is a slice of device firmware with exactly one vulnerability. Tap the line you think is vulnerable and report it. Right or wrong, you'll see where the bug was and why. Bounty money unlocks new bug species. Levels make the codebases longer.</div>` : ''}
    ${(u => u.length === 1 ? `<button class="hint-card sgnew" data-go="guard" data-arg="${u[0].key}">${shield(u[0])}<span><b>New safeguard briefing: ${esc(u[0].name)}.</b> Builds of the firmware you hunt can now ship with it. Tap to read.</span></button>`
      : u.length ? `<button class="hint-card sgnew" data-go="book">${shield(u[0])}<span><b>${u.length} new safeguard briefings.</b> ${u.map(g => esc(g.name)).join(', ')}. Read them in the field guide.</span></button>` : '')(sgUnseen())}
    <button class="btn primary" id="hunt">Start hunt <span style="font-weight:400;font-size:15px;opacity:.9">· ~${estLines(S.level)} lines</span></button>
    <div class="row2">
      <button class="btn" data-go="book">Field guide <span class="mute" style="font-weight:400">${owned}/${VULNS.length}</span></button>
      <button class="btn" data-go="lab">Unlock lab ${affordable ? `<span class="badge">${affordable}</span>` : ''}</button>
    </div>
    <button class="btn" data-go="settings">Settings</button>
  </div></section>`;
};
BIND.home = () => { $('#hunt').onclick = () => { SFX.tap(); newRound(); go('hunt'); }; };

VIEWS.hunt = () => {
  const r = R, n = r.lines.length;
  const st = {};
  const rows = r.lines.map((l, i) => {
    let cls = 'ln';
    if (r.phase === 'hunt' || r.phase === 'inplay' || r.phase === 'classify') { if (r.sel === i) cls += ' sel'; }
    else { if (l.bug) cls += ' isbug'; else if (r.sel === i) cls += ' wrong'; }
    return `<div class="${cls}" data-i="${i}" role="button" tabindex="0" aria-label="Line ${i + 1}"><span class="no">${i + 1}</span><code>${hl(l.t, st) || ' '}</code></div>`;
  }).join('');
  const done = r.phase === 'result';
  return `<section class="screen hunt">
  ${topbar(esc(r.file), `${esc(r.device)} · ${n} lines`, `<span class="chip ${S.streak >= 2 ? 'hot' : ''}">Streak ${S.streak}</span>`)}
  <div class="brief"><span>${done ? 'Red lines = the vulnerability.' : 'Find the <b>1</b> vulnerability.'}</span><button class="chip" id="inplay">Possible types (${S.unlocked.length})</button></div>
  <div class="code" id="code">${rows}</div>
  <div class="act">
    ${done ? `<div class="selinfo">Review the code, then continue.</div><button class="btn" id="details">Show result</button>`
      : `<div class="selinfo" id="selinfo">${r.sel == null ? 'Tap the line you think is vulnerable.' : `Line ${r.sel + 1} selected`}</div><button class="btn primary" id="report" ${r.sel == null ? 'disabled' : ''}>Report line</button>`}
  </div>
  ${r.phase === 'classify' ? classifySheet() : ''}${r.phase === 'result' && !r.peek ? resultSheet() : ''}${r.phase === 'inplay' ? inplaySheet() : ''}
  </section>`;
};
BIND.hunt = () => {
  const code = $('#code');
  code.onclick = e => {
    const ln = e.target.closest('.ln'); if (!ln || R.phase !== 'hunt') return;
    const i = +ln.dataset.i;
    code.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
    if (R.sel === i) { R.sel = null; } else { R.sel = i; ln.classList.add('sel'); }
    SFX.tap(); buzz(8);
    $('#selinfo').textContent = R.sel == null ? 'Tap the line you think is vulnerable.' : `Line ${R.sel + 1} selected`;
    $('#report').disabled = R.sel == null;
  };
  code.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } };
  $('#inplay').onclick = () => { if (R.phase === 'hunt') { R.phase = 'inplay'; keepScroll(); } };
  if ($('#report')) $('#report').onclick = report;
  if ($('#details')) $('#details').onclick = () => { R.peek = false; R.still = false; keepScroll(); };
  bindSheet();
  if (R.phase === 'result') R.still = true;
  if (R.phase === 'result' && R.scrollTo != null) {
    const el = code.querySelector(`[data-i="${R.scrollTo}"]`); if (el) code.scrollTop = Math.max(0, el.offsetTop - 12); R.scrollTo = null;
  } else if (R.codeScroll) code.scrollTop = R.codeScroll;
};
function keepScroll() { R.codeScroll = $('#code') ? $('#code').scrollTop : 0; render(); }

function report() {
  const l = R.lines[R.sel];
  if (l.bug) {
    SFX.good(); buzz(30);
    R.correct = true;
    R.choices = shuffle([R.type, ...shuffle(S.unlocked.filter(k => k !== R.type)).slice(0, 3)]);
    R.phase = 'classify'; keepScroll();
  } else {
    SFX.miss(); buzz(60);
    R.correct = false; finish(null);
  }
}
function classifySheet() {
  return `<div class="scrim"><div class="sheet" role="dialog" aria-label="Classify the bug">
    <h2>Nice find!</h2>
    <p class="mute">Bonus round: what kind of bug is on line ${R.sel + 1}? A correct answer pays 1.5×.</p>
    <div class="opts">${R.choices.map(k => `<button class="opt" data-k="${k}">${critter(V[k])}<span><b>${esc(V[k].name)}</b><small>${V[k].cwe}</small></span></button>`).join('')}</div>
  </div></div>`;
}
function inplaySheet() {
  return `<div class="scrim" id="closeinplay"><div class="sheet" role="dialog" aria-label="Possible bug types">
    <div class="grab"><button aria-label="Close" data-close><span></span></button></div>
    <h2>Possible types</h2><p class="mute">The bug in this file is one of your unlocked species. Field tips:</p>
    <div class="opts">${S.unlocked.map(k => `<div class="opt">${critter(V[k])}<span><b>${esc(V[k].name)}</b><small>${esc(V[k].tip)}</small></span></div>`).join('')}</div>
    <button class="btn" style="width:100%;margin-top:12px" data-close>Back to the code</button>
  </div></div>`;
}
function finish(chosenType) {
  const v = V[R.type], lines = R.lines.length, st = stat(R.type);
  const lenMul = 1 + lines / 40;
  const res = { cash: 0, xp: 0, parts: [], ups: 0 };
  if (R.correct) {
    const classOk = chosenType === R.type;
    const streakMul = 1 + 0.1 * Math.min(S.streak, 5);
    res.classOk = classOk; res.chosen = chosenType;
    res.cash = Math.round(v.reward * (classOk ? 1.5 : 1) * streakMul / 5) * 5;
    res.xp = Math.round(v.xp * lenMul * (classOk ? 1.25 : 1));
    res.parts.push(`${money(v.reward)} base`);
    if (classOk) res.parts.push('×1.5 named it');
    if (streakMul > 1) res.parts.push(`×${streakMul.toFixed(1)} streak`);
    S.streak++; S.best = Math.max(S.best, S.streak);
    st.found++; S.money += res.cash; S.earned += res.cash;
    if (classOk) SFX.coin();
  } else {
    res.xp = Math.round(v.xp * lenMul * .25);
    S.streak = 0; st.missed++;
  }
  res.ups = addXP(res.xp);
  if (res.ups) setTimeout(() => { SFX.level(); buzz(80); }, 350);
  R.res = res; R.phase = 'result'; R.peek = false; R.still = false;
  R.scrollTo = R.lines.findIndex(l => l.bug);
  save(); render();
}
function resultSheet() {
  const v = V[R.type], res = R.res, picked = R.lines[R.sel];
  const bugNo = R.lines.map((l, i) => l.bug ? i + 1 : 0).filter(Boolean);
  const bugTxt = bugNo.length > 1 ? `lines ${bugNo.join(', ')}` : `line ${bugNo[0]}`;
  let verdict;
  if (R.correct) {
    verdict = res.classOk
      ? `<div class="note ok"><b>Spot on.</b> Right line, right species.</div>`
      : `<div class="note info"><b>Right line!</b> You called it <b>${esc(V[res.chosen].name)}</b>, but it's <b>${esc(v.name)}</b>. Tip: ${esc(v.tip)}</div>`;
  } else {
    verdict = `<div class="note bad"><b>You picked line ${R.sel + 1}.</b> ${picked.safe ? 'That line is safe: ' + esc(picked.safe) : "That line isn't part of the vulnerable code."}<br>The bug was on <b>${bugTxt}</b> (in red).</div>`;
  }
  const lvl = res.ups ? `<div class="levelup">Level up! You're now level ${S.level} (${rankOf(S.level)}).<small>Codebases grow to about ${estLines(S.level)} lines.${sgUnseen().map(g => ` New safeguard briefing: <b>${esc(g.name)}</b>.`).join('')}</small></div>` : '';
  return `<div class="scrim${R.still ? ' still' : ''}"><div class="sheet" role="dialog" aria-label="Result">
    <div class="grab"><button id="peek" aria-label="Hide result to view the code"><span></span></button></div>
    <h2>${R.correct ? 'Bug collected!' : 'This one got away'}</h2>
    <div class="hero">${critter(v, { wig: R.correct })}<div><b style="font-size:20px">${esc(v.name)}</b><br><span class="mute">${esc(v.critter)}</span><br><span class="tag">${v.cwe}</span><span class="tag">${tierHTML(v.tier)}</span></div></div>
    <div class="rewards"><div class="rw cash"><b>+${money(res.cash)}</b><small>${R.correct ? esc(res.parts.join(' · ')) : 'No bounty this time'}</small></div>
      <div class="rw xp"><b>+${res.xp} XP</b><small>${R.correct ? `${R.lines.length}-line codebase` : 'For reading the write-up'}</small></div></div>
    ${lvl}${verdict}
    <p><b>Why it's vulnerable:</b> ${esc(R.snip.why)}</p>
    ${patchCard()}${sgCard()}
    <div class="btns"><button class="btn" id="notes">Field notes</button><button class="btn primary" id="next">Next target</button></div>
    <button class="btn" style="width:100%;margin-top:10px" id="peek2">View the code</button>
    <button class="linkbtn" id="home">Done for now (back to home)</button>
  </div></div>`;
}
const PATCH_CASH = v => r5(v.reward * .3), PATCH_XP = v => Math.round(v.xp * .4);
const SG_CASH = v => r5(v.reward * .2 + 25), SG_XP = v => Math.round(v.xp * .3 + 5);
function patchCard() {
  const P = R.patch, v = V[R.type];
  if (!P) return `<p style="margin-bottom:0"><b>Fix:</b></p>${proseOrCode(R.snip.fix)}`;
  const done = P.pick != null || P.shown;
  const opts = P.opts.map((o, i) => {
    let cls = 'popt';
    if (done) cls += o.ok ? ' right' : (P.pick === i ? ' wrongpick' : ' faded');
    return `<button class="${cls}" data-p="${i}" ${done ? 'disabled' : ''}>${proseOrCode(o.c)}${done ? `<span class="pwhy"><b>${o.ok ? 'Fixes it.' : "Doesn't fix it."}</b> ${esc(o.why)}</span>` : ''}</button>`;
  }).join('');
  const head = P.pick == null ? (P.shown ? `<p class="mute">Here's the fix, and why the others fall short.</p>` : `<p class="mute">Which change actually fixes it? One try. Optional.</p>`)
    : P.opts[P.pick].ok ? `<div class="note ok"><b>Correct patch!</b> +${money(PATCH_CASH(v))} · +${PATCH_XP(v)} XP</div>` : `<div class="note bad"><b>Not quite.</b> That change leaves the bug in place. The real fix is in green.</div>`;
  return `<div class="bonus"><div class="bh"><b>Patch bonus</b><span class="tag">+${money(PATCH_CASH(v))} · +${PATCH_XP(v)} XP</span></div>${head}<div class="popts">${opts}</div>
    ${done ? '' : `<button class="linkbtn" id="showfix">Skip: just show me the fix</button>`}</div>`;
}
function sgCard() {
  const Q = R.sgq, v = V[R.type];
  if (!Q || !R.patch || !(R.patch.pick != null || R.patch.shown)) return Q ? `<p class="mute" style="font-size:14px">Patch it (or skip) to unlock a safeguard question.</p>` : '';
  const [ans, expl] = Q.g.effect[R.type];
  const opts = Object.entries(SG_VERDICTS).map(([k, [lab, sub]]) => {
    let cls = 'opt sgopt';
    if (Q.pick) cls += k === ans ? ' right' : (Q.pick === k ? ' wrongpick' : ' faded');
    return `<button class="${cls}" data-sg="${k}" ${Q.pick ? 'disabled' : ''}><span><b>${lab}</b><small>${sub}</small></span></button>`;
  }).join('');
  const res = !Q.pick ? '' : (Q.pick === ans ? `<div class="note ok"><b>Correct!</b> +${money(SG_CASH(v))} · +${SG_XP(v)} XP. ${esc(expl)}</div>`
    : `<div class="note bad"><b>Not quite: ${SG_VERDICTS[ans][0].toLowerCase()}.</b> ${esc(expl)}</div>`);
  return `<div class="bonus"><div class="bh"><b>Safeguard check</b><span class="tag">+${money(SG_CASH(v))} · +${SG_XP(v)} XP</span></div>
    <p>This firmware was built with <b>${esc(Q.g.name)}</b>. What does it do about this ${esc(v.name.toLowerCase())} bug?</p>
    <div class="opts">${opts}</div>${res}${Q.pick ? `<button class="linkbtn" data-go="guard" data-arg="${Q.g.key}">Read the ${esc(Q.g.name)} briefing</button>` : ''}</div>`;
}
function award(cash, xp) {
  S.money += cash; S.earned += cash;
  const ups = addXP(xp);
  if (ups) { R.res.ups += ups; setTimeout(() => { SFX.level(); buzz(80); }, 300); }
  save();
}
function rerenderSheet() { const sh = $('.sheet'); R.sheetTop = sh ? sh.scrollTop : 0; R.still = true; keepScroll(); }
function bindSheet() {
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    const P = R.patch; if (P.pick != null || P.shown) return;
    P.pick = +b.dataset.p; const v = V[R.type];
    if (P.opts[P.pick].ok) { SFX.coin(); buzz(30); award(PATCH_CASH(v), PATCH_XP(v)); } else { SFX.miss(); }
    rerenderSheet();
  });
  if ($('#showfix')) $('#showfix').onclick = () => { R.patch.shown = true; SFX.tap(); rerenderSheet(); };
  document.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => {
    const Q = R.sgq; if (Q.pick) return;
    Q.pick = b.dataset.sg; const v = V[R.type];
    if (Q.pick === Q.g.effect[R.type][0]) { SFX.coin(); buzz(30); award(SG_CASH(v), SG_XP(v)); } else { SFX.miss(); }
    rerenderSheet();
  });
  const sh = $('.sheet'); if (sh && R.sheetTop) { sh.scrollTop = R.sheetTop; R.sheetTop = 0; }
  document.querySelectorAll('.opt[data-k]').forEach(b => b.onclick = () => finish(b.dataset.k));
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = e => { e.stopPropagation(); R.phase = 'hunt'; keepScroll(); });
  const ci = $('#closeinplay'); if (ci) ci.onclick = e => { if (e.target === ci) { R.phase = 'hunt'; keepScroll(); } };
  const peek = () => { R.peek = true; keepScroll(); };
  if ($('#peek')) $('#peek').onclick = peek;
  if ($('#peek2')) $('#peek2').onclick = peek;
  if ($('#next')) $('#next').onclick = () => { SFX.tap(); newRound(); go('hunt', null, true); };
  if ($('#home')) $('#home').onclick = () => { SFX.tap(); stack.length = 0; go('home'); };
  if ($('#notes')) $('#notes').onclick = () => { SFX.tap(); go('entry', R.type); };
}

VIEWS.book = () => topbar('Field guide', `${S.unlocked.length}/${VULNS.length} species · ${sgUnlocked().length}/${SAFEGUARDS.length} safeguards`) +
  `<h3 class="sect">Bug species</h3><div class="grid">${VULNS.map(v => {
    const has = S.unlocked.includes(v.key), st = stat(v.key);
    return has
      ? `<button class="spec" data-go="entry" data-arg="${v.key}">${critter(v)}<b>${esc(v.name)}</b><small>${v.cwe} · found ${st.found}</small>${tierHTML(v.tier)}</button>`
      : `<button class="spec locked" data-go="lab">${critter(v, { locked: true })}<b>???</b><small>Unlock for ${money(v.price)}</small>${tierHTML(v.tier)}</button>`;
  }).join('')}</div>
  <h3 class="sect">Safeguards</h3><p class="mute sectsub">Protections compilers and systems add. New briefings unlock as you level up.</p>
  <div class="list">${SAFEGUARDS.map(g => S.level >= g.level
    ? `<button class="item" data-go="guard" data-arg="${g.key}">${shield(g)}<div class="mid"><b>${esc(g.name)}</b><small>${esc(g.lesson)}</small></div></button>`
    : `<div class="item locked">${shield(g, true)}<div class="mid"><b>Classified briefing</b><small>Reach level ${g.level} to unlock</small></div></div>`).join('')}</div>`;

function shield(g, lock) {
  const c = lock ? 'var(--line)' : `hsl(${g.hue} 55% 42%)`, d = lock ? 'var(--line)' : `hsl(${g.hue} 55% 24%)`;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(lock ? 'Locked safeguard' : g.name)}"><ellipse cx="64" cy="106" rx="30" ry="6" fill="#000" opacity=".12"/>
    <path d="M60 12 L98 26 V58 C98 84 80 100 60 108 C40 100 22 84 22 58 V26 Z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M60 21 L90 32 V58 C90 78 77 91 60 98 Z" fill="#fff" opacity=".16"/>
    <text x="60" y="71" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="30" fill="${lock ? 'var(--card)' : '#fff'}">${lock ? '?' : g.mark}</text></svg>`;
}

VIEWS.guard = k => {
  const g = SG[k];
  if (!S.sgSeen.includes(k)) { S.sgSeen.push(k); save(); }
  const rows = VULNS.filter(v => g.effect[v.key]).map(v => {
    const [ans, why] = g.effect[v.key], has = S.unlocked.includes(v.key);
    return has ? `<div class="eff">${critter(v)}<div><b>${esc(v.name)}</b> <span class="verd ${ans}">${SG_VERDICTS[ans][0]}</span><small>${esc(why)}</small></div></div>`
      : `<div class="eff">${critter(v, { locked: true })}<div><b>Unknown species</b><small>Unlock it in the lab to see how this safeguard affects it.</small></div></div>`;
  }).join('');
  return topbar(esc(g.name), `Safeguard briefing · level ${g.level}`) + `<article class="entry">
    <div class="top">${shield(g)}<h2>${esc(g.name)}</h2></div>
    <h3>What it does</h3><p>${esc(g.what)}</p>
    <h3>What it doesn't do</h3><p>${esc(g.gaps)}</p>
    <div class="newbanner"><b>The lesson.</b> ${esc(g.lesson)}</div>
    <h3>Against each species</h3><div class="effs">${rows}</div>
  </article>`;
};

VIEWS.entry = k => {
  const v = V[k], st = stat(k), isNew = S.justUnlocked === k;
  S.justUnlocked = null;
  return topbar(esc(v.name), v.cwe) + `<article class="entry">
    <div class="top">${critter(v, { wig: true })}<h2>${esc(v.name)}</h2><div class="crit">${esc(v.critter)}</div>
      <div style="margin-top:6px"><span class="tag">${v.cwe}</span><span class="tag">${tierHTML(v.tier)}</span><span class="tag">Pays ${money(v.reward)}</span></div></div>
    ${isNew ? `<div class="newbanner"><b>New species unlocked!</b> Read the field notes: your next hunt will feature this bug.</div>` : ''}
    <p style="font-size:17px">${esc(v.summary)}</p>
    <h3>Why it matters</h3><p>${esc(v.impact)}</p>
    <h3>How to spot it</h3><ul>${v.spot.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
    <h3>Example</h3>
    <div class="lbl bad">Vulnerable</div>${codeBlock(v.bad)}
    <div class="lbl good">Fixed</div>${codeBlock(v.good)}
    ${v.famous ? `<h3>In the wild</h3><p>${esc(v.famous)}</p>` : ''}
    <h3>Your record</h3><div class="stats"><div><b>${st.found}</b><small class="mute">found</small></div><div><b>${st.missed}</b><small class="mute">missed</small></div><div><b>${st.seen}</b><small class="mute">seen</small></div></div>
  </article>`;
};

VIEWS.lab = () => topbar('Unlock lab', 'Spend bounty to add new bug species to the hunt') +
  `<div class="wallet"><span class="mute">Your bounty</span><span class="money">${money(S.money)}</span></div>
  <div class="list">${VULNS.slice().sort((a, b) => a.price - b.price).map(v => {
    const has = S.unlocked.includes(v.key), can = S.money >= v.price;
    const right = has ? `<span class="owned">In the pool</span>`
      : `<div><button class="btn gold" data-buy="${v.key}" ${can ? '' : 'disabled'}>${money(v.price)}</button>${can ? '' : `<div class="need">need ${money(v.price - S.money)}</div>`}</div>`;
    return `<div class="item">${critter(v, { locked: !has })}<div class="mid"><b>${has ? esc(v.name) : 'Unknown species'}</b>
      <small>${has ? v.cwe + ' · ' : ''}Pays ${money(v.reward)} per find</small>${tierHTML(v.tier)}</div>${right}</div>`;
  }).join('')}</div>`;
BIND.lab = () => document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
  const v = V[b.dataset.buy];
  if (S.money < v.price || S.unlocked.includes(v.key)) return;
  S.money -= v.price; S.unlocked.push(v.key); S.newUnlock = v.key; S.justUnlocked = v.key;
  save(); SFX.unlock(); buzz(60);
  go('entry', v.key);
});

VIEWS.settings = () => topbar('Settings') + `<div class="set">
  <button class="toggle" id="snd"><span>Sound</span><span class="sw ${S.sound ? 'on' : ''}"></span></button>
  <div class="hint-card"><b>Playtest tools.</b> For tuning the economy while we iterate.</div>
  <div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
    <button class="btn" id="cash">+ $1,000</button><button class="btn" id="lvl">+ 1 level</button>
  </div>
  <button class="btn" id="reset" style="color:var(--bug)">Reset all progress</button>
  <p class="mute" style="font-size:14px">Rounds played: ${S.round} · Lifetime bounty: ${money(S.earned)}</p>
  <p class="mute" style="font-size:14px">All devices, vendors and code in this game are fictional. Code is simplified C for teaching.</p>
</div>`;
BIND.settings = () => {
  $('#snd').onclick = () => { S.sound = !S.sound; save(); render(); SFX.tap(); };
  $('#cash').onclick = () => { S.money += 1000; save(); SFX.coin(); toast('Added $1,000 (playtest)'); };
  $('#lvl').onclick = () => { S.level++; S.xp = 0; save(); SFX.level(); toast(`Now level ${S.level}: ~${estLines(S.level)} lines per codebase`); };
  $('#reset').onclick = e => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to erase everything'; return; }
    S = JSON.parse(JSON.stringify(DEF)); save(); toast('Progress reset'); stack.length = 0; go('home');
  };
};

window.__bc = { round: () => R, state: () => S };
go('home');
}

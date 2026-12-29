import { doing, reading, write } from './words.js';
const $ = (i) => document.getElementById(i), s = $('s'), h = $('h'), grip = $('grip'), claw = $('claw'), chip = claw.querySelector('.chip'), NS = 'http://www.w3.org/2000/svg';
const add = (tag, at, life, to = s) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); to.append(e); if (life) setTimeout(() => e.remove(), life); return e; };
let ghost, timer, noteT, idleT, points = 0, pos = null;
const clear = () => { s.replaceChildren(); h.replaceChildren(); ghost = null; points = 0; clearTimeout(timer); clearTimeout(noteT); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A hand-drawn loop that overshoots its own start, like a circle made with a marker.
function loop(r) {
  const px = Math.max(10, Math.min(40, r.w * 0.09)), py = Math.max(9, Math.min(30, r.h * 0.18)), cx = r.x + r.w / 2, cy = r.y + r.h / 2, a = r.w / 2 + px, b = r.h / 2 + py; let d = '';
  for (let i = 0; i <= 110; i++) { const t = -2.2 + (i / 110) * 6.75, k = 1 + 0.035 * (i / 110); d += (i ? 'L' : 'M') + (cx + Math.cos(t) * a * k).toFixed(1) + ' ' + (cy + Math.sin(t) * b * k).toFixed(1); }
  return d;
}
/** Finds every label a free spot near its target: off the targets, off Shaheen's bar, off each other. Far ones get a line back. */
let items = [], bar = null;
function layout() {
  items = items.filter((i) => i.e.isConnected); const box = (r, m) => ({ l: r.x - m, t: r.y - m, r: r.x + r.w + m, b: r.y + r.h + m });
  const taken = [...items.filter((i) => i.r.w > 2).map((i) => box(i.r, 10)), ...(bar ? [box(bar, 4)] : [])];
  for (const { e, r, gap, lead } of items) {
    const w = e.offsetWidth, k = e.offsetHeight, cx = r.x + r.w / 2, cy = r.y + r.h / 2, xs = [cx - w / 2, r.x, r.x + r.w - w, cx + 30, cx - w - 30]; let best = null;
    const ys = [cy - k / 2]; for (let n = 0; n < 8; n++) ys.push(r.y + r.h + gap + n * (k + 10), r.y - gap - k - n * (k + 10));
    const tries = []; for (const y of ys.slice(1)) for (const x of xs) tries.push([x, y]); for (const x of [r.x + r.w + gap + 6, r.x - w - gap - 6]) tries.push([x, ys[0]]);
    for (let [x, y] of tries) {
      if (y < 10 || y + k > innerHeight - 10) continue; x = clamp(x, 10, innerWidth - w - 10); const q = { l: x, t: y, r: x + w, b: y + k };
      const hit = taken.filter((o) => q.l < o.r + 5 && q.r > o.l - 5 && q.t < o.b + 5 && q.b > o.t - 5).length, cost = Math.hypot((x + w / 2 - cx) * 0.6, y + k / 2 - cy) + hit * 5000; if (!best || cost < best.cost) best = { x, y, cost };
    }
    if (!best) best = { x: clamp(cx - w / 2, 10, innerWidth - w - 10), y: clamp(r.y + r.h + gap, 10, innerHeight - k - 10) };
    const { x, y } = best; e.style.left = x + 'px'; e.style.top = y + 'px'; taken.push({ l: x, t: y, r: x + w, b: y + k });
    lead.replaceChildren(); const below = y > r.y + r.h, above = y + k < r.y, far = below ? y - r.y - r.h : above ? r.y - y - k : 0;
    if (r.w > 2 && far > gap + 12) { const px = clamp(cx, x + 18, x + w - 18), d = `M${cx} ${below ? r.y + r.h + 13 : r.y - 13}L${px} ${below ? y : y + k}`; for (const c of ['under', 'ink']) add('path', { d, class: c + ' lead' }, 0, lead); }
  }
}
function place(e, r, gap) { items.push({ e, r, gap, lead: add('g', {}, 0) }); layout(); }
function label(text, n) {
  const t = document.createElement('div'); t.className = 'tag' + (n ? ' num' : ''); t.dir = 'auto'; const body = document.createElement('div'); t.append(body); body.textContent = text;
  if (n) { const i = document.createElement('i'); i.textContent = n; t.prepend(i); t.dir = /[\u0600-\u06ff]/.test(text) ? 'rtl' : 'ltr'; } h.append(t); return { t, body };
}
function hold(r) {
  if (!r) return grip.classList.remove('on');
  const L = clamp(r.x, 3, innerWidth), T = clamp(r.y, 3, innerHeight), R = clamp(r.x + r.w, 0, innerWidth - 3), B = clamp(r.y + r.h, 0, innerHeight - 3), n = 26, c = 9; if (R - L < 80 || B - T < 60) return grip.classList.remove('on');
  const d = [[L, T, 1, 1], [R, T, -1, 1], [R, B, -1, -1], [L, B, 1, -1]].map(([x, y, i, j]) => `M${x} ${y + j * n}V${y + j * c}Q${x} ${y} ${x + i * c} ${y}H${x + i * n}`).join('');
  if (grip.dataset.d !== d) { grip.dataset.d = d; grip.replaceChildren(); for (const k of ['under', 'ink']) add('path', { d, class: k }, 0, grip); } grip.classList.add('on');
}
function moveClaw(p, from) {
  clearTimeout(idleT); if (!pos && from) { claw.classList.remove('fly'); claw.style.transform = `translate(${from.x}px,${from.y}px)`; claw.getBoundingClientRect(); }
  claw.classList.toggle('fly', !!(pos || from)); claw.style.transform = `translate(${p.x}px,${p.y}px)`; pos = p; claw.classList.add('on'); side();
}
/** Keeps the chip on screen, on whichever side of the claw has room. */
function side() { if (!pos || chip.hidden) return; const w = chip.offsetWidth; chip.style.left = (pos.x + 40 + w > innerWidth - 8 ? -w - 8 : 38) + 'px'; chip.style.top = (pos.y + 54 > innerHeight ? -26 : 18) + 'px'; }
function rest() { claw.classList.remove('on'); chip.hidden = true; pos = null; hold(null); }

shaheen.onDraw((m) => {
  if (m.t === 'clear') clear();
  if (m.t === 'fresh') { clearTimeout(idleT); for (const e of [...h.querySelectorAll('.tag,.note')]) e.remove(); s.replaceChildren(); ghost = null; points = 0; clearTimeout(timer); clearTimeout(noteT); rest(); }
  if (m.t === 'rest') { chip.hidden = true; hold(null); clearTimeout(idleT); idleT = setTimeout(rest, m.now ? 0 : 900); }
  if (m.t === 'grip') hold(m.rect);
  if (m.t === 'bar') { bar = m.rect; layout(); }
  if (m.t === 'doing') { const text = doing(m.lang, m.kind, m.what); chip.hidden = false; chip.textContent = text; side(); }
  if (m.t === 'claw') { if (m.rect) moveClaw({ x: m.rect.x, y: m.rect.y }); else rest(); }
  if (m.t === 'ghost') { if (ghost) ghost.remove(); ghost = m.rect && add('rect', { class: 'ghost', x: m.rect.x - 3, y: m.rect.y - 3, width: m.rect.w + 6, height: m.rect.h + 6, rx: 6 }); }
  if (m.t === 'ring') {
    if (m.kind !== 'point') clear(); else if (h.querySelector('.hint')) clear();
    const n = m.kind === 'point' ? ++points : 0, d = loop(m.rect); for (const c of ['under', 'ink']) add('path', { d, pathLength: 1, class: c + ' draw' });
    if (m.label) { if (n === 2) { const f = h.querySelector('.tag:not(.num)'); if (f) { f.classList.add('num'); const i = document.createElement('i'); i.textContent = 1; f.dir = /[\u0600-\u06ff]/.test(f.textContent) ? 'rtl' : 'ltr'; f.prepend(i); f.style.left = 0; } } const { t, body } = label(m.label, n > 1 ? n : 0); place(t, m.rect, 20); write(body, m.label); }
    // Several notes are a guide: they wait for the next request.
    if (n) { clearTimeout(timer); timer = setTimeout(clear, n > 1 ? 60000 : Math.max(9000, reading(m.label || ''))); }
  }
  if (m.t === 'note') {
    clearTimeout(noteT); for (const e of h.querySelectorAll('.note')) e.remove(); const e = document.createElement('div'); e.className = 'note'; e.dir = 'auto'; e.textContent = m.text; h.append(e); place(e, m.rect, 16); write(e, m.text);
    noteT = setTimeout(() => { e.classList.add('away'); setTimeout(() => e.remove(), 220); }, reading(m.text));
  }
  // What is under a note matters more than the note: it fades when the pointer comes.
  if (m.t === 'mouse') for (const e of h.querySelectorAll('.note,.tag')) { const b = e.getBoundingClientRect(); e.classList.toggle('away', m.x > b.left - 6 && m.x < b.right + 6 && m.y > b.top - 6 && m.y < b.bottom + 6); }
  if (m.t === 'hints') { clear(); for (const { n, rect } of m.hints) { const e = document.createElement('div'); e.className = 'hint'; e.textContent = n; e.style.left = Math.max(0, rect.x - 3) + 'px'; e.style.top = Math.max(0, rect.y - 6) + 'px'; h.append(e); } }
  if (m.t === 'dive') {
    const { from: a, to: b } = m, dx = b.x - a.x, dy = b.y - a.y; moveClaw({ x: b.x, y: b.y }, a);
    if (Math.hypot(dx, dy) > 20) { const d = `M${a.x} ${a.y}Q${a.x + dx * 0.5 - dy * 0.12} ${a.y + dy * 0.5 + dx * 0.12 * (dx > 0 ? -1 : 1)} ${b.x} ${b.y}`; add('path', { d, pathLength: 1, class: 'under trail' }, 400); add('path', { d, pathLength: 1, class: 'ink trail' }, 400); }
    setTimeout(() => add('circle', { cx: b.x, cy: b.y, class: 'hit' }, 440), 170);
  }
});

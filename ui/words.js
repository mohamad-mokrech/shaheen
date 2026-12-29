// Shared by the bar and the drawings: what Shaheen is doing right now, and how a reply is written out.
const DO = {
  ar: { open: 'عم افتح %', url: 'عم افتح الصفحة', click: 'عم اكبس %', type: 'عم اكتب', keys: 'عم اضغط %', scroll: 'عم مرّر', window: 'عم رتّب النوافذ', look: 'عم شوف الشاشة', think: 'عم فكّر', wait: 'لحظة', point: 'عم دلّك', hints: 'عم رقّم العناصر', clear: 'عم امسح' },
  en: { open: 'Opening %', url: 'Opening the page', click: 'Clicking %', type: 'Typing', keys: 'Pressing %', scroll: 'Scrolling', window: 'Arranging windows', look: 'Looking at the screen', think: 'Thinking', wait: 'One moment', point: 'Showing you', hints: 'Numbering items', clear: 'Clearing' },
};
export const doing = (lang, kind, what) => (DO[lang][kind] || DO[lang].think).replace('%', what ? `\u2068${what}\u2069` : '').trim();
/** How long someone needs to read this. */
export const reading = (s) => Math.min(40000, 5000 + String(s).length * 75);
/** Writes text word by word. `since` lets a redrawn reply carry on instead of starting over. */
export function write(el, text, since = 0) {
  const parts = String(text).split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/), words = String(text).split(/\s+/).length, step = Math.min(48, 1500 / words); let i = 0; el.replaceChildren();
  for (const p of parts) {
    if (!p) continue; const strong = /^\*\*.+\*\*$/.test(p), code = /^`.+`$/.test(p), host = strong ? document.createElement('b') : code ? document.createElement('bdi') : el;
    for (const w of (strong ? p.slice(2, -2) : code ? p.slice(1, -1) : p).split(/(\s+)/)) { if (!w) continue; if (/^\s+$/.test(w)) { host.append(w); continue; } const s = document.createElement('span'); s.className = 'w'; s.textContent = w; s.style.animationDelay = Math.round(i++ * step - since) + 'ms'; host.append(s); }
    if (host !== el) el.append(host);
  }
  return i * step;
}

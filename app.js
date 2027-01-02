'use strict'; // wichtig: sonst überschreiben Funktionen wie open() die des Browsers (window.open)
/* Oberfläche. Jeder Bereich ist eine Funktion, die HTML liefert;
   Klicks laufen über data-a (Aktion), Eingaben über data-c (Änderung). */
{
for (const o of [EQUIP, RULES]) for (const k in o) o[k] = tr(o[k]);
const L = Logic, $ = s => document.querySelector(s);
let S = Store.load();
if (!S.lang && !S.plans.length && !S.sessions.length) S.lang = LANG; // neues Gerät: Sprache des Geräts merken
const ui = { pv: 'rank', tab: 'train', day: null, q: '', mus: '', prog: null, metric: 'e1rm', range: 365, cmp: false, editPlan: null };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const fmt = x => x == null ? '' : nf.format(x), kg = x => fmt(x) + '\u00a0kg', r1 = x => Math.round(x * 2) / 2;
const parse = v => { const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(x) ? null : x; };
const dfmt = (ts, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(LOCALE, o).format(ts);
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pl = (n, a, b) => `${n} ${LANG === 'en' ? (n === 1 ? a : b).toLowerCase() : n === 1 ? a : b}`;

// ---------- Daten ----------
const LIB = new Map(LIBRARY.map(e => [e.id, e]));
// Name: eigener Name vor allem anderen, sonst Deutsch oder Englisch aus der Übungsliste
const enName = e => e.en[0].replace(/^Plate-Loaded (.+)$/, '$1 (Plates)');
const libName = id => { const e = LIB.get(id); return e && (EXLANG === 'en' ? enName(e) : e.name); };
const exById = id => { const own = S.ex.find(x => x.id === id), e = own || LIB.get(id); return e && { ...e, ...(own ? {} : { name: libName(id), de: e.name }), ...(S.exo[id] || {}) }; };
// Zählweise bei zwei Seiten: sideOf = so gelten Werte ohne Angabe (z. B. aus dem Import), modeOf = so trägt man gerade ein.
// Jede in der App gespeicherte Übung merkt sich ihre Zählweise (item.side), deshalb bleibt der Verlauf beim Umschalten richtig.
const two = e => !!e && (e.equip === 'pl' || e.equip === 'db' || e.side === true), sideOf = e => e.side ?? e.equip === 'db', modeOf = e => e.mode ?? (e.equip === 'pl' && S.sideDef !== 'auto' ? S.sideDef === 'side' : sideOf(e));
const unitTxt = (e, side) => !two(e) ? 'kg' : e.equip === 'db' ? (side ? tr('kg je Hantel') : tr('kg für beide')) : side ? tr('kg pro Seite') : tr('kg gesamt');
const conv = (from, to) => from === to ? 1 : to ? 0.5 : 2, r3 = x => x == null ? x : Math.round(x * 1000) / 1000;
const eff = (e, m = modeOf(e)) => two(e) ? { ...e, step: e.step * conv(sideOf(e), m) } : e; // Gewichtsschritt in der Zählweise
L.factor = (id, it) => { const e = exById(id); return two(e) ? conv(it.side ?? sideOf(e), modeOf(e)) : 1; };
const allEx = () => [...S.ex, ...LIBRARY].map(e => exById(e.id));
// Cardio im Plan: { ex: 'cardio:tread', mins: 20 }. exById kennt diese Kennung absichtlich nicht, Krafttraining überspringt sie also
const planCardio = i => { const k = /^cardio:(\w+)$/.exec(i?.ex || '')?.[1]; return k && CARDIO[k] ? k : null; };
const exName = id => exById(id)?.name || CARDIO[planCardio({ ex: id })]?.[0] || tr('Gelöschte Übung');
const plan = () => S.plans.find(p => p.id === S.plan) || S.plans[0];
const done = () => S.sessions.filter(s => s.end).sort((a, b) => b.start - a.start);
const rootOf = id => exById(id)?.base || id;
const familyOf = id => { const r = rootOf(id); return allEx().filter(e => e.id === r || e.base === r).sort((a, b) => (b.id === r) - (a.id === r)); };
function nextDay() {
  const p = plan(); if (!p?.days.length) return null;
  if (ui.day) { const d = p.days.find(x => x.id === ui.day); if (d) return d; }
  const last = done().filter(s => s.planId === p.id && p.days.some(d => d.id === s.dayId)).reduce((a, s) => !a || s.end > a.end ? s : a, null);
  return p.days[last ? (p.days.findIndex(d => d.id === last.dayId) + 1) % p.days.length : 0];
}
const schemeTxt = s => `${s.sets} × ${s.min === s.max ? s.min : s.min + '–' + s.max}`;
// Steckgewichte: kleinste Platte, größte Platte und Schritt ergeben die möglichen Gewichte
const isStack = e => e.equip === 'mc' || e.equip === 'cb', grid = e => isStack(e) && e.min != null && e.max > e.min;
const snap = (e, w) => !grid(e) || w == null ? w : r3(Math.min(e.max, e.min + Math.max(0, Math.round((w - e.min) / e.step)) * e.step));
const nextW = (e, w, dir) => { const k = (w - e.min) / e.step; return r3(Math.min(e.max, e.min + Math.max(0, dir > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1) * e.step)); };
function sug(ex, sch) {
  const e = eff(exById(ex)), h = L.historyOf(S.sessions, ex), g = L.suggest(e, sch, h); if (!grid(e)) return g;
  const top = a => Math.max(0, ...a.map(s => s.w || 0)), last = h.length ? top(h[0].sets) : 0, want = top(g.sets);
  g.sets.forEach(s => { s.w = g.move === 'up' && s.w === want ? Math.max(snap(e, s.w), nextW(e, last, 1)) : snap(e, s.w); });
  if (g.move === 'up' && last >= e.max) { g.move = 'hold'; g.why = tr('Höchstes Gewicht erreicht'); g.sets.forEach(s => { if (s.w === e.max) s.r = sch.max; }); }
  return g;
}
function mkItem(ex, sch) {
  const e = exById(ex), g = sug(ex, sch);
  return { ex, ...(two(e) ? { side: modeOf(e) } : {}), sch: { ...sch }, why: g.why, move: g.move, note: '', sets: g.sets.map(s => ({ ...s, p: s.w, q: s.r, t: 'n', done: false })) };
}

// ---------- Aussehen ----------
// Vier abgestimmte Grundfarben über data-tone (style.css). Jede andere Farbe und der Akzent sind frei wählbar; passende Töne und lesbare Schrift rechnet die App selbst aus.
const TONES = { violet: [tr('Violett'), '#32143f'], blue: [tr('Blau'), '#123258'], green: [tr('Grün'), '#14402e'], graphite: [tr('Graphit'), '#26272c'] }, GO = '#ffcf24', ACCENTS = ['#ffcf24', '#ff8a3d', '#ff5c5c', '#ff7ac0', '#a78bfa', '#4da3ff', '#3fd3ff', '#2dd4bf', '#7ddc5a', '#c8f04a', '#f2f3f7'],
  BASES = ['#ffcf24', '#ff8a3d', '#ff5c5c', '#ff7ac0', '#a78bfa', '#4da3ff', '#2dd4bf']; // je 11 Farben, das zwölfte Feld ist die freie Wahl
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [a, b, c] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a + .7152 * b + .0722 * c; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const blendTo = (h, t, k) => '#' + rgb(h).map((v, i) => Math.round(v + (rgb(t)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const readable = (c, bg, min) => { const t = lum(bg) > .4 ? '#000000' : '#ffffff'; for (let k = 0; k <= 1; k += .05) { const x = blendTo(c, t, k); if (contrast(x, bg) >= min) return x; } return t; };
const isHex = x => /^#[0-9a-f]{6}$/i.test(x || ''), darkTo = (c, min) => { for (let k = 0; k < 1; k += .02) { const x = blendTo(c, '#000000', k); if (contrast(x, '#ffffff') >= min) return x; } return '#000000'; };
const baseOf = c => darkTo(c, 7), fieldNow = () => TONES[S.tone] ? TONES[S.tone][1] : isHex(S.tone) ? baseOf(S.tone) : TONES.violet[1];
// Alle Töne einer freien Grundfarbe: Paare [hell, dunkel] oder ein Wert für beide
function toneVars(f) {
  const W = '#ffffff', B = '#000000', bg = blendTo(darkTo(f, 11), '#09090b', .72);
  return { field: f, step: blendTo(f, W, .11), off: blendTo(f, W, .27), fline: blendTo(f, W, .22), on2: readable(blendTo(f, W, .72), blendTo(f, W, .11), 4.6), gd: blendTo(f, B, .22) + 'c7',
    bg: [W, bg], ink: [blendTo(darkTo(f, 11), B, .5), blendTo(W, f, .05)], mute: [readable(blendTo(f, '#6c6c76', .7), W, 5), readable(blendTo(f, '#b4b4bc', .8), bg, 5.5)], line: [blendTo(W, f, .14), blendTo(bg, W, .14)], soft: [blendTo(W, f, .055), blendTo(bg, W, .06)] };
}
const TVARS = ['field', 'step', 'off', 'fline', 'on2', 'gd', 'bg', 'ink', 'mute', 'line', 'soft'];
let lookKey = '';
function look() {
  const key = [S.theme, S.tone, S.accent].join(); if (key === lookKey) return; lookKey = key;
  const d = document.documentElement, free = !TONES[S.tone] && isHex(S.tone), c = isHex(S.accent) ? S.accent : GO, field = fieldNow(), go = readable(c, field, 2.2), tv = free ? toneVars(field) : {};
  // Eigene Wahl schlägt alles; data-theme setzt in der Claude-App der Rahmen und bleibt deshalb unberührt
  if (S.theme === 'light' || S.theme === 'dark') d.style.setProperty('color-scheme', S.theme, 'important'); else d.style.removeProperty('color-scheme');
  d.dataset.tone = free ? 'own' : TONES[S.tone] ? S.tone : 'violet'; const ink = contrast('#16161a', go) >= contrast('#ffffff', go) ? '#16161a' : '#ffffff';
  for (const k of TVARS) { const v = tv[k]; if (v) d.style.setProperty('--' + k, Array.isArray(v) ? `light-dark(${v})` : v); else d.style.removeProperty('--' + k); }
  for (const [k, v] of Object.entries({ go, goink: ink, gof: readable(c, field, 4.5), gol: readable(c, '#ffffff', 4.5), god: readable(c, '#1c1c20', 4.5), mus: go })) d.style.setProperty('--' + k, v);
  retint(go);
}
const lookVal = k => S[k] || { theme: 'auto', tone: 'violet', accent: GO }[k], isOwn = k => isHex(lookVal(k)) && !(k === 'tone' ? BASES : ACCENTS).includes(lookVal(k));
const swatch = (k, v, c, t) => `<button class="sw" data-a="look" data-k="${k}" data-v="${v}" style="--c:${c}" aria-pressed="${lookVal(k) === v}" aria-label="${t}"></button>`;
const ownSwatch = k => `<label class="sw own" data-k="${k}" style="--c:${isOwn(k) ? k === 'tone' ? fieldNow() : lookVal(k) : 'transparent'}" aria-pressed="${isOwn(k)}"><input type="color" data-c="colour" data-k="${k}" value="${isHex(lookVal(k)) ? lookVal(k) : fieldNow()}" aria-label="${tr('Eigene Farbe wählen')}"></label>`;
function lookSec() {
  return `<section class="sec"><h2>${tr('Aussehen')}</h2><div class="stack">
    <div class="seg" role="group" aria-label="${tr('Hell oder dunkel')}">${Object.entries({ auto: tr('Automatisch'), light: tr('Hell'), dark: tr('Dunkel') }).map(([k, t]) => `<button data-a="look" data-k="theme" data-v="${k}" aria-pressed="${(S.theme || 'auto') === k}">${t}</button>`).join('')}</div>
    <div class="demo">${pic('press-inc-pl', 'th')}<span class="grow"><b>${tr('Brustpresse schräg')}</b><small>3 × 8</small></span><b class="num" style="color:var(--gof)">↑ 50 kg</b></div>
    <div><p class="lab">${tr('Grundfarbe')}</p><div class="sws">${[...Object.entries(TONES).map(([k, [t, f]]) => swatch('tone', k, f, t)), ...BASES.map(x => swatch('tone', x, baseOf(x), `${tr('Grundfarbe')} ${x}`)), ownSwatch('tone')].join('')}</div></div>
    <div><p class="lab">${tr('Akzentfarbe')}</p><div class="sws">${[...ACCENTS.map(x => swatch('accent', x, x, `${tr('Akzentfarbe')} ${x}`)), ownSwatch('accent')].join('')}</div></div></div></section>`;
}
const paintLook = () => { look(); document.querySelectorAll('[data-a=look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === lookVal(b.dataset.k))); document.querySelectorAll('.sw.own').forEach(o => { const k = o.dataset.k; o.setAttribute('aria-pressed', isOwn(k)); o.style.setProperty('--c', isOwn(k) ? k === 'tone' ? fieldNow() : lookVal(k) : 'transparent'); }); };
// Solange die Farbauswahl des Geräts offen ist, darf die Seite nicht neu gezeichnet werden, sonst schließt sie sich
let picking = null;
const pickEnd = () => { if (!picking) return; const p = picking; picking = null; clearTimeout(p.t); paintLook(); Store.save(); if (p.later) render(true); };
document.addEventListener('click', e => { if (e.target.matches?.('input[type=color]')) picking = { el: e.target }; });
document.addEventListener('focusout', e => { if (e.target === picking?.el) pickEnd(); });
document.addEventListener('pointerdown', e => { if (picking && !e.target.closest('.sw.own')) pickEnd(); }, true);

// ---------- Gerät zeichnen ----------
// Geräte mit Scheiben: gerendertes Gerät (render/gear.js), die Scheiben werden auf beide Dorne gezeichnet.
// IMAGES.gear: je Seite (hintere zuerst) Anfang des Dorns o und Bildpunkte je Meter entlang a (Dorn), y (hoch), z (vor).
const GEARS = { 'calf-45': 'legpress-45' }, BYMUS = { Brust: 'press-pl', Schultern: 'ohp-pl', Trizeps: 'press-pl', Rücken: 'row-pl', Quadrizeps: 'legpress-45', Gesäß: 'legpress-45', Waden: 'legpress-45' };
const gearOf = e => [e.id, e.base].map(i => GEARS[i] || i).find(i => IMAGES.gear[i]) || BYMUS[e.muscle];
const DISC = { 25: [.225, .05], 20: [.225, .045], 15: [.2, .04], 10: [.17, .035], 5: [.13, .025], 2.5: [.105, .02], 1.25: [.085, .015] };
function loaded(id, out) {
  const rod = '#dfe1e6', len = out.reduce((a, q) => a + DISC[q][1] + .004, 0), k = Math.min(1, .3 / (len || 1)), n1 = x => x.toFixed(1);
  const side = (g, near) => {
    const at = d => [g.o[0] + g.a[0] * d, g.o[1] + g.a[1] * d], lw = n1(Math.hypot(...g.y) * .046), line = (a, b) => `<path d="M${at(a).map(n1)}L${at(b).map(n1)}" stroke="${rod}" stroke-width="${lw}" stroke-linecap="round"/>`;
    const disc = (d, r, fill, more = '') => `<circle r="${r}" fill="${fill}" ${more} transform="matrix(${[...g.z, ...g.y, ...at(d)].map(n1).join(' ')})"/>`;
    let d = 0; const ps = out.map(q => { const [r, w] = DISC[q], a = d; d += (w + .004) * k; const from = near ? a : a + w * k, to = near ? a + w * k : a, c = PL[q][0]; let o = '';
      for (let i = 0; i < 5; i++) { const x = from + (to - from) * i / 5; o += disc(x, r, c) + disc(x, r, '#0006'); }
      return o + disc(to, r, c) + disc(to, r * .74, '#0002') + disc(to, r * .68, c) + disc(to, .04, rod); });
    return line(-.03, .34) + (near ? ps : ps.reverse()).join('') + (near ? line(d + .01, Math.max(.34, d + .02)) : '');
  };
  const G = IMAGES.gear[id];
  return `<svg class="gear big" viewBox="0 0 480 360" aria-hidden="true">${side(G[0], false)}<image href="img/g-${id}.webp" width="480" height="360"/>${side(G[1], true)}</svg>`;
}
// Steckgewicht: Bild der Übung und daneben der Gewichtsblock mit Stift
function stack(e, w) {
  const real = grid(e), n = real ? Math.min(40, Math.round((e.max - e.min) / e.step) + 1) : 12, h = 138 / n, max = Math.max(100, (w || 0) * 1.25);
  const on = !w ? 0 : Math.max(1, Math.min(n, Math.round(real ? (w - e.min) / (e.max - e.min) * (n - 1) + 1 : w / max * n))), y = i => 8 + i * h, tx = (X, Y, t, c, more = '') => `<text x="${X}" y="${Y.toFixed(1)}" fill="${c}" ${more}>${t}</text>`;
  let b = '<rect x="106" y="0" width="8" height="9" fill="#c9cbd2"/>';
  for (let i = 0; i < n; i++) b += `<rect x="50" y="${y(i).toFixed(1)}" width="120" height="${(h - Math.min(2, h * .25)).toFixed(1)}" rx="${Math.min(2, h / 4).toFixed(1)}" fill="${i < on ? '#fff' : 'var(--off)'}"/>`;
  if (on) { const Y = y(on - 1) + h / 2 - .5; b += `<rect x="156" y="${(Y - 2.5).toFixed(1)}" width="34" height="5" rx="2.5" fill="var(--gof)"/><circle cx="192" cy="${Y.toFixed(1)}" r="7" fill="var(--gof)"/>` + tx(204, Y + 5.5, fmt(w), 'var(--gof)', 'font-weight="700" font-size="16"'); }
  if (real) b += tx(42, 18, fmt(e.min), 'var(--on2)', 'text-anchor="end" font-size="13"') + tx(42, 145, fmt(e.max), 'var(--on2)', 'text-anchor="end" font-size="13"');
  const p = picOf(e);
  return `<div class="gm">${p ? pic(p) : ''}<svg viewBox="0 0 250 150" aria-hidden="true">${b}</svg></div>` + (e.id ? `<button class="load num lnk" data-a="exEdit" data-id="${esc(e.id)}">${real ? `${fmt(e.min)}–${kg(e.max)}${tr(', Schritt')} ${kg(e.step)}` : tr('Kleinstes und größtes Gewicht einstellen')}</button>` : '<p class="load"></p>');
}
const PL = { 25: ['#e5382f', 16, 124], 20: ['#3b7cf0', 15, 124], 15: ['#ffcf24', 13, 112], 10: ['#2fae6b', 12, 98], 5: ['#fff', 9, 74], 2.5: ['#e5382f', 7, 56], 1.25: ['#c9cbd2', 6, 44] };
function gear(ex, w, side = ex && modeOf(ex)) {
  const st = '#c9cbd2', svg = (b, t) => `<svg class="gear" viewBox="0 0 360 130" aria-hidden="true">${b}</svg><p class="load num">${t}</p>`;
  if (!ex) return '';
  if (ex.equip === 'pl' && gearOf(ex)) { const p = L.plates((w || 0) * (two(ex) && side ? 2 : 1), ex.bar ?? 0, S.disc); return loaded(gearOf(ex), p.out) + `<p class="load num">${p.out.length ? `${tr('Pro Seite')} ${p.out.map(fmt).join(' + ')}${p.rest > 0 ? `, ${kg(p.rest)} ${tr('nicht ladbar')}` : ''}` : ''}</p>`; }
  if (isStack(ex)) return stack(ex, w);
  if (ex.equip === 'bb' || ex.equip === 'pl' || ex.equip === 'ot') {
    const bar = ex.equip === 'ot' ? 0 : ex.bar ?? 20, p = L.plates((two(ex) && side ? (w || 0) * 2 : w) ?? bar, bar, S.disc), tot = p.out.reduce((a, x) => a + PL[x][1] + 2, 0), k = Math.min(1, 92 / (tot || 1));
    let x = 250, b = `<rect x="6" y="61" width="348" height="8" rx="3" fill="${st}"/><rect x="118" y="62.5" width="124" height="5" fill="#9fa2ac"/><rect x="242" y="54" width="7" height="22" rx="2" fill="${st}"/><rect x="111" y="54" width="7" height="22" rx="2" fill="${st}"/>`;
    for (const q of p.out) { const [c, pw, h] = PL[q], W = pw * k; for (const X of [x, 360 - x - W]) b += `<rect x="${X}" y="${65 - h / 2}" width="${W}" height="${h}" rx="3" fill="${c}"/><rect x="${X + W * .62}" y="${65 - h / 2 + 3}" width="${W * .2}" height="${h - 6}" fill="#0003"/>`; x += W + 2 * k; }
    return svg(b, ex.equip === 'ot' || (!bar && !w) ? '' : w == null ? `${tr('Stange')} ${kg(bar)}` : p.rest < 0 ? `${tr('Leichter als die Stange (')}${kg(bar)})` : p.out.length ? `${tr('Pro Seite')} ${p.out.map(fmt).join(' + ')}${p.rest ? `, ${kg(p.rest)} ${tr('nicht ladbar')}` : ''}` : `${tr('Nur die Stange,')} ${kg(bar)}`);
  }
  if (ex.equip === 'bw') {
    let b = `<rect x="40" y="4" width="280" height="8" rx="3" fill="${st}"/>`;
    for (const x of [120, 240]) b += `<path d="M${x} 12V70" stroke="#9fa2ac" stroke-width="6"/><circle cx="${x}" cy="92" r="23" fill="none" stroke="#fff" stroke-width="8"/>`;
    if (w) { const c = [...S.disc].sort((a, b) => b - a).find(p => w >= p) || 1.25, R = PL[c][2] * .36; b += `<path d="M180 12V${86 - R}" stroke="${st}" stroke-width="3" stroke-dasharray="6 3"/><circle cx="180" cy="86" r="${R}" fill="${PL[c][0]}"/><circle cx="180" cy="86" r="5" fill="#26272c"/>`; }
    return svg(b, w ? `${tr('Körpergewicht plus')} ${kg(w)}` : tr('Nur Körpergewicht'));
  }
  if (ex.equip === 'db' && !side && w) w /= 2;
  const h = 34 + Math.min(56, (w || 0) * 1.3), one = (x, y) => `<rect x="${x + 30}" y="${y - 6}" width="70" height="12" fill="#9fa2ac"/>` + [x, x + 92].map(X => `<rect x="${X}" y="${y - h / 2}" width="38" height="${h}" rx="7" fill="${st}"/><rect x="${X + 24}" y="${y - h / 2 + 4}" width="8" height="${h - 8}" fill="#0002"/>`).join('');
  return svg(one(32, 65) + one(198, 65), !w ? '' : side ? `${tr('Zusammen')} ${kg(w * 2)}` : `${tr('Je Hantel')} ${kg(w)}`);
}

// ---------- Bilder ----------
// Übungen mit eigenem Bild zeigen das Gerät, alle anderen die Figur mit markierten Muskeln.
// Jedes Bild ist neutral grau und freigestellt; die Muskeln liegen als eigene Ebene darüber und bekommen die Akzentfarbe (--mus).
const HAS = new Set(IMAGES.ex), MAPS = new Set(IMAGES.maps), LOW = new Set(['Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden']), BACK = new Set(['Rücken', 'Trizeps', 'Beinbeuger', 'Gesäß', 'Waden']);
// Grundbild und Muskeln werden einmal je Farbe zu einem fertigen Bild verrechnet (bake). Danach sind es gewöhnliche Bilder, das hält das Scrollen flüssig.
let baked = {}, bakeCol = '', bakeQ = [], baking = false, blobOk = true;
const picTag = (base, layers, cls, alt) => { const k = `${base}|${layers.join()}|${/\bth\b/.test(cls) ? 192 : 440}`, src = baked[k] || (layers.length && baked[`${base}||440`]); return `<span class="pic ${cls}"><img data-p="${k}" ${src ? `src="${src}"` : ''} alt="${alt}"></span>`; };
const pic = (id, cls = '', alt = '') => picTag(id, [id + '-m'], cls, alt);
const mapPic = (v, m, sec = [], cls = '', alt = '') => picTag('m-' + v, [...new Set([m, ...sec])].map((x, i) => [`m${MUSCLES.indexOf(x)}-${v}`, i]).filter(([k]) => MAPS.has(k)).map(([k, i]) => k + (i ? '*' : '')), cls, alt);
const loadPic = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `img/${n}.webp`; });
async function bakeCv(key) {
  const [base, layers, w] = key.split('|'), col = bakeCol, im = await loadPic(base), W = Math.min(+w, im.width), H = Math.round(W * im.height / im.width), cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const out = cv(), g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H);
  for (const n of layers ? layers.split(',') : []) {
    const l = await loadPic(n.replace('*', '')), c = cv(), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    x.drawImage(l, 0, 0, W, H); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-in'; x.drawImage(l, 0, 0, W, H);
    g.globalAlpha = n.endsWith('*') ? .5 : 1; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  }
  if (base.startsWith('m-')) { const f = g.createLinearGradient(0, 0, W, 0); f.addColorStop(0, '#0000'); f.addColorStop(.08, '#000'); f.addColorStop(.92, '#000'); f.addColorStop(1, '#0000'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = f; g.fillRect(0, 0, W, H); }
  return [col, out];
}
async function bake(key) { const [col, out] = await bakeCv(key), b = blobOk && await new Promise(ok => out.toBlob(ok)); return [col, b ? URL.createObjectURL(b) : out.toDataURL()]; }
// Bewegte Bilder: 30 Einzelbilder je Sekunde, vor und zurück abgespielt. Je 24 liegen auf einem Bogen (6 Spalten), zugeschnitten auf die Bewegung.
// IMAGES.anim[id]: [Anzahl, x, y, Breite, Höhe im 440er-Bild]. Nur die zuletzt gezeigte Übung bleibt im Speicher.
const ANIM = IMAGES.anim || {}, movPic = id => pic(id, ANIM[id] ? 'mov' : '');
let roll = {};
async function playMov(el) {
  const id = el.querySelector('img').dataset.p.split('|')[0], A = ANIM[id]; if (!A || el.querySelector('canvas') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const [n, x, y, w, h] = A;
  if (roll.k !== id + bakeCol) { const k = id + bakeCol, r = []; roll = {}; try { for (let b = 0; b * 24 < n; b++) { r.push((await bakeCv(`${id}-a${b}|${id}-am${b}|9999`))[1]); if (!el.isConnected) return; } } catch { return; } roll = { k, r }; }
  const sheets = roll.r, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 440; let t0 = 0;
  const put = (i, a) => { const q = i % 24; g.globalAlpha = a; g.drawImage(sheets[i / 24 | 0], q % 6 * w, (q / 6 | 0) * h, w, h, x, y, w, h); };
  const step = t => {
    if (!el.isConnected) return; t0 ||= t; const m = n - 1, p = (t - t0) * .03 % (2 * m), q = p < m ? m - p : p - m, i = Math.min(m - 1, q | 0), f = q - i; // beginnt beim letzten Bild, das zeigt auch das Standbild
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 440, 440); put(i, 1 - f); g.globalCompositeOperation = 'lighter'; put(i + 1, f);
    if (!c.isConnected) { el.append(c); el.classList.add('on'); } requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
async function bakeRun() {
  if (baking) return; baking = true;
  while (bakeQ.length) {
    const key = bakeQ.shift(); if (!baked[key]) try { const [c, u] = await bake(key); if (c !== bakeCol) { bakeQ.push(key); continue; } baked[key] = u; } catch { baked[key] = `img/${key.split('|')[0]}.webp`; }
    document.querySelectorAll(`img[data-p="${key}"]`).forEach(i => { if (i.getAttribute('src') !== baked[key]) i.src = baked[key]; });
  }
  baking = false;
}
const need = i => { const k = i.dataset.p; if (baked[k]) { if (i.getAttribute('src') !== baked[k]) i.src = baked[k]; } else if (!bakeQ.includes(k)) { bakeQ.push(k); bakeRun(); } };
const picIO = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { picIO.unobserve(x.target); need(x.target); } }), { rootMargin: '400px' });
new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) (n.matches('img[data-p]') ? [n] : n.querySelectorAll('img[data-p]')).forEach(i => { picIO.observe(i); const m = i.closest('.mov'); if (m) playMov(m); }); }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('error', e => { const i = e.target; if (i.dataset?.p && /^blob:/.test(i.src) && blobOk) { blobOk = false; baked = {}; document.querySelectorAll('img[data-p]').forEach(need); } }, true); // falls Blob-Adressen gesperrt sind
function retint(c) { if (c === bakeCol) return; const old = baked; bakeCol = c; baked = {}; bakeQ = []; document.querySelectorAll('img[data-p]').forEach(i => { picIO.unobserve(i); picIO.observe(i); }); setTimeout(() => Object.values(old).forEach(u => { if (/^blob:/.test(u)) URL.revokeObjectURL(u); }), 4000); }
const picOf = e => HAS.has(e.id) ? e.id : e.base && !LIB.has(e.id) && HAS.has(e.base) && exById(e.base)?.equip === e.equip ? e.base : null;
const thumb = e => picOf(e) ? pic(picOf(e), 'th') : mapPic(BACK.has(e.muscle) ? 'b' : 'f', e.muscle, e.sec, 'th ' + (LOW.has(e.muscle) ? 'lo' : 'hi'));
// In der Trainingsliste zeigt das Bild das Gerät. Ohne eigenes Bild steht es klein neben dem Namen.
const shortName = e => e.name.replace(/ \((Scheiben|Plates|Machine|Barbell|Dumbbell|Cable)\)$/, '');
const extra = e => { const q = { bb: tr('Langhantel'), db: tr('Kurzhantel'), cb: tr('Kabel'), mc: tr('Maschine'), pl: tr('Scheiben') }[e.equip]; return !q || picOf(e) || shortName(e) === e.name && e.name.toLowerCase().includes(q.toLowerCase()) ? '' : q; };
const figure = e => `<div class="fig">${picOf(e) ? pic(picOf(e), 'big', esc(e.name)) : ''}<div class="maps">${mapPic('f', e.muscle, e.sec, '', tr('Muskeln von vorne'))}${mapPic('b', e.muscle, e.sec, '', tr('Muskeln von hinten'))}</div></div>`;
// Figur zum Antippen: zeigt vorne und hinten, IMAGES.hit ordnet jede Stelle einem Muskel zu
const bodyPick = cb => `<div class="body ${ui.mus ? 'set' : ''}" id="body"><i class="bodybg"></i>${['f', 'b'].map(v => `<button data-a="tapBody" data-v="${v}" data-cb="${cb}" aria-label="${tr('Muskel auf der Figur wählen,')} ${v === 'f' ? tr('Vorderseite') : tr('Rückseite')}">${mapPic(v, ui.mus)}</button>`).join('')}</div>`;

// ---------- Bausteine ----------
const I = {
  train: '<path d="M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11"/>', ex: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  plans: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', prog: '<path d="M3 20h18M5 15l5-5 4 3 6-8"/>',
  data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cardio: '<path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6.200-8.500 11.200-8.500 11.200Z"/><path d="M6.500 11.500h3l1.500-2.500 2 4.500 1.300-2h3.200"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', right: '<path d="M9 5l7 7-7 7"/>'
};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const ibh = (...a) => ib(...a).replace('class="ico"', 'class="ico kb"'); // nur für Tastatur und Vorlesefunktion sichtbar
const ib = (k, a, label, d = '') => `<button class="ico" data-a="${a}" ${d} aria-label="${label}">${ic(k)}</button>`;
const opts = (o, sel) => (Array.isArray(o) ? o.map(x => [x, x]) : Object.entries(o)).map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
const corner = () => `<div class="corner"><button class="ico me" data-a="profile" aria-label="${tr('Profil und Einstellungen')}">${Cloud.user() ? `<b>${esc((Cloud.user().displayName || Cloud.user().email || '?')[0].toUpperCase())}</b>` : ic('user')}</button><small class="num">v${VERSION}</small></div>`;
const head = t => `<header class="top in"><h1>${t}</h1>${corner()}</header>`;

// ---------- Training: Start ----------
const calSec = () => { const now = new Date(), log = done(); return `<section class="sec"><button class="calbtn" data-a="cal" aria-label="${tr('Kalender mit allen Trainings öffnen')}">${month(now.getFullYear(), now.getMonth(), byDay(), true)}</button>${log.length ? '' : '<p class="s" style="padding-top:8px">' + tr('Noch keine Trainings') + '</p>'}</section>`; };
function vHome() {
  const p = plan(), d = nextDay(), log = done(), demo = S.sessions.some(s => s.demo);
  if (!p) return `<section class="field"><header class="top in"><h1>${tr('Erstelle deinen Plan')}</h1>${corner()}</header>
    <div class="in">${gear(LIB.get('bench'), 100).replace(/<p class="load.*$/, '')}<button class="save" style="margin-top:22px" data-a="newPlan">${tr('Plan erstellen')}</button><div class="two"><button data-a="start" data-id="free">${ic('train')}${tr('Freies Training')}</button><button data-a="cardio">${ic('cardio')}Cardio</button></div></div></section>
    <div class="in"><div class="sec stack">${canDerive() ? '<button class="btn wide" data-a="fromLog">' + tr('Plan aus meinen Trainings') + '</button>' : ''}${Cloud.available() && !Cloud.user() && !Cloud.pending() ? '<button class="btn wide" data-a="login">' + tr('Ich habe schon ein Konto') + '</button>' : ''}</div>${calSec()}<div class="end"></div>${demo ? '<button class="lnk" data-a="demoOff">' + tr('Beispieldaten entfernen') + '</button>' : ''}</div>`;
  const now = new Date(), topW = g => Math.max(0, ...g.sets.map(s => s.w || 0)) || null, free = ui.day === 'free', cur = free ? 'free' : d?.id;
  const row = (i, n) => { const ck = planCardio(i), e = exById(i.ex); if (ck) return `<li data-i="${n}">${cPic(ck, 'th')}<div class="grow"><b>${CARDIO[ck][0]}</b><small>Cardio</small></div><span class="kg">${i.mins} min</span></li>`; if (!e) return ''; const g = sug(i.ex, i), w = topW(g), up = g.move === 'up';
    return `<li data-i="${n}">${thumb(e)}<div class="grow"><b>${esc(shortName(e))}${extra(e) ? ` <small>${extra(e)}</small>` : ''}</b><small>${pl(i.sets, tr('Satz'), tr('Sätze'))}, ${i.min === i.max ? i.min : `${i.min}–${i.max}`} ${tr('Wdh.')}</small></div>${w ? `<span class="kg ${up ? 'up' : ''}">${up ? '↑ ' : ''}${kg(w)}</span>` : ''}</li>`; };
  const tab = (id, name) => `<button class="chip" data-a="day" data-id="${id}" aria-pressed="${id === cur}">${name}</button>`;
  return `<section class="field home"><header class="top in"><div><h1>${tr('Training')}</h1><p class="s" style="margin-top:6px">${esc(p.name)}</p></div>${corner()}</header>
    <div class="in">${d ? `<div class="chips" id="days">${p.days.map(x => tab(x.id, esc(x.name))).join('')}${tab('free', tr('Frei'))}</div>
    <div class="days">${p.days.map(x => `<ul class="todo num" data-sort="day" data-day="${x.id}" ${x.id === cur ? '' : 'inert'}>${x.items.map(row).join('') || '<li>' + tr('Noch keine Übungen') + '</li>'}</ul>`).join('')}<div class="todo free" data-day="free" ${free ? '' : 'inert'}><b>${tr('Freies Training')}</b><p class="s">${tr('Du wählst die Übungen während des Trainings.')}</p></div></div>
    <div class="stickrow"><button class="save stick" data-a="start" data-id="${cur}">${tr('Training starten')}</button><button class="cbtn" data-a="cardio">${ic('cardio')}<small>Cardio</small></button></div>` : `<button class="save" data-a="editPlan" data-id="${p.id}">${tr('Plan bearbeiten')}</button>`}</div></section>
  <div class="in">${demo ? `<p class="note" style="margin-top:16px">${tr('Das sind Beispieldaten.')} <button class="lnk" data-a="demoOff">${tr('Beispieldaten entfernen')}</button></p>` : ''}
  ${calSec()}<div class="end"></div></div>`;
}
// ---------- Kalender ----------
const dayKey = t => { const d = new Date(t); return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate(); };
const byDay = () => { const m = new Map(); done().reverse().forEach(s => { const k = dayKey(s.start); m.has(k) ? m.get(k).push(s) : m.set(k, [s]); }); return m; };
// Ein Monat als Wochenraster. mini: nur Punkte für die Startseite, sonst Tage zum Antippen mit Namen des Trainings
function month(y, m, log, mini) {
  const off = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), today = dayKey(Date.now()); let n = 0, out = '';
  for (let c = 1 - off; c <= Math.ceil((days + off) / 7) * 7 - off; c++) {
    const t = new Date(y, m, c), k = dayKey(t), l = log.get(k) || [], other = c < 1 || c > days; if (!other) n += l.length;
    if (other && !mini) { out += '<span></span>'; continue; }
    const cls = `cd ${l.length ? (l.every(s => s.cardio) ? 'on run' : 'on') : ''} ${other ? 'oth' : ''} ${k === today ? 'now' : ''}`, num = `<i>${t.getDate()}</i>`;
    out += mini || !l.length ? `<span class="${cls}">${num}</span>`
      : `<button class="${cls}" ${l.length > 1 ? `data-a="calDay" data-k="${k}"` : `data-a="sess" data-id="${esc(l[0].id)}"`} aria-label="${dfmt(t, { day: 'numeric', month: 'long' })}: ${esc(l.map(s => s.name).join(', '))}">${num}<small>${l.length > 1 ? l.length + '×' : esc(l[0].name.split(/[\s/,]+/)[0])}</small></button>`;
  }
  return `<span class="mh"><b>${dfmt(new Date(y, m, 1), { month: 'long', year: 'numeric' })}</b><small>${n ? pl(n, tr('Training'), tr('Trainings')) : ''}</small></span><span class="cal num ${mini ? 'mini' : ''}">${mini ? WD : ''}${out}</span>`;
}
const WD = [tr('Mo'), tr('Di'), tr('Mi'), tr('Do'), tr('Fr'), tr('Sa'), tr('So')].map(x => `<span class="wd">${x}</span>`).join('');
function vCal() {
  const log = byDay(), now = new Date(), first = new Date(Math.min(now, ...done().map(s => s.start))); let out = '';
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= now; d.setMonth(d.getMonth() + 1)) out += `<section class="mon">${month(d.getFullYear(), d.getMonth(), log)}</section>`;
  return `<div class="calhead"><header class="top in"><h1>${tr('Kalender')}</h1><button class="btn main" data-a="calEnd">${tr('Fertig')}</button></header><div class="in"><div class="cal">${WD}</div></div></div><div class="in">${out}<div class="end"></div></div>`;
}
const trainRow = s => `<button class="li" data-a="sess" data-id="${esc(s.id)}"><span class="grow"><b>${esc(cName(s))}</b></span><small class="num">${s.cardio ? cardioTxt(s.cardio) : pl(s.items.reduce((a, i) => a + L.working(i.sets).length, 0), tr('Satz'), tr('Sätze'))}</small></button>`;
// ---------- Aufwärmen und Dehnen (moves.js) ----------
const mName = id => MOVES[id][LANG === 'en' ? 1 : 0], mText = id => MOVES[id][LANG === 'en' ? 5 : 4], mMus = id => MOVES[id][2].split(' '), mSec = id => MOVES[id][3] === 'je' ? 30 : typeof MOVES[id][3] === 'number' ? MOVES[id][3] : 0;
const mDose = id => { const d = MOVES[id][3]; return d === 'je' ? `30 s ${tr('je Seite')}` : typeof d === 'number' ? `${d} s` : d.replace('je Seite', tr('je Seite')); };
// Was heute dran ist: Hauptmuskeln zählen voll, Nebenmuskeln weniger. Danach so auswählen, dass möglichst alles vorkommt
function movesFor(exs, kind, n) {
  const need = {}; exs.map(exById).filter(Boolean).forEach(e => { need[e.muscle] = (need[e.muscle] || 0) + 1; (e.sec || []).forEach(m => { need[m] = (need[m] || 0) + .3; }); });
  const ids = Object.keys(MOVES).filter(k => k[0] === kind), out = [], left = { ...need };
  while (out.length < n) { let best = null, bv = .1; for (const k of ids) { if (out.includes(k)) continue; const v = mMus(k).reduce((a, m, i) => a + (left[m] || 0) * (i ? .5 : 1), 0); if (v > bv) { bv = v; best = k; } } if (!best) break; out.push(best); mMus(best).forEach((m, i) => { if (left[m]) left[m] *= i ? .6 : .35; }); }
  return out.length ? out : kind === 'w' ? ['w-jack', 'w-circles', 'w-squat'] : ['s-chest', 's-child', 's-quad', 's-ham'];
}
const dayEx = () => S.cur?.items.map(i => i.ex) || [];
let rt = null, rtT = 0; // laufender Durchgang: Liste, Stelle, Uhr
function routine(kind, exs, i = 0) {
  clearInterval(rtT); const ids = [...(kind === 'w' ? ['start'] : []), ...movesFor(exs, kind, kind === 'w' ? 4 : 5), ...(kind === 'w' && S.cur?.items.length ? ['sets'] : [])]; rt = { kind, exs, ids, i, side: 1 }; rtShow();
}
function rtShow() {
  clearInterval(rtT); const { ids, i, kind, side } = rt, id = ids[i], last = i === ids.length - 1, f = S.cur?.items[0], fe = f && exById(f.ex), can = id === 'sets' && fe && f.sets[0]?.w && fe.equip !== 'bw' && !f.sets.some(x => x.t === 'w' || x.done) && !L.isRamp(f.sets);
  const [name, dose, text, img] = id === 'start' ? [tr('Locker in Bewegung kommen'), '5 min', tr('Laufband, Rad oder Crosstrainer in ruhigem Tempo. Du solltest dabei noch reden können.'), pic('c-bike')] : id === 'sets' ? [tr('Leichte Sätze'), fe ? shortName(fe) : '', tr('Mach deine erste Übung zuerst mit wenig Gewicht und steigere dich in zwei bis drei Sätzen.'), fe ? picOf(fe) ? pic(picOf(fe)) : mapPic(BACK.has(fe.muscle) ? 'b' : 'f', fe.muscle, fe.sec) : ''] : [mName(id), mDose(id), mText(id), movPic(id)], sec = MOVES[id] ? mSec(id) : 0;
  open(kind === 'w' ? tr('Aufwärmen') : tr('Dehnen'), `<div class="rt"><div class="dots" aria-label="${i + 1} / ${ids.length}">${ids.map((x, k) => `<i class="${k < i ? 'did' : k === i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="cbig">${img}</div><h3>${esc(name)}</h3><p class="num rtd">${esc(dose)}</p><p class="s">${text}</p>
    ${sec ? `<button class="btn go wide num" id="rt-t" data-a="rtTimer">${MOVES[id][3] === 'je' ? `${tr('Seite')} ${side}: ` : ''}${sec} s ${tr('starten')}</button>` : ''}
    ${can ? `<button class="btn go wide" data-a="rtSets">${tr('Aufwärmsätze einfügen')}</button>` : ''}
    <div class="row">${i ? `<button class="btn" data-a="rtGo" data-d="-1">${tr('Zurück')}</button>` : ''}<button class="btn main grow" data-a="rtGo" data-d="1">${last ? tr('Fertig') : tr('Weiter')}</button></div></div>`);
}
const moveRow = id => `<button class="li" data-a="moveInfo" data-k="${id}">${pic(id, 'th')}<span class="grow"><b>${mName(id)}</b><small>${mMus(id).slice(0, 2).map(tr).join(', ')}</small></span><small class="num">${mDose(id)}</small></button>`;
const vExMoves = () => `${head(tr('Übungen'))}<div class="in">${exTabs()}${[['w', tr('Aufwärmen'), tr('Vor dem Training, locker und in Bewegung.')], ['s', tr('Dehnen'), tr('Nach dem Training oder an freien Tagen. Es soll ziehen, aber nicht wehtun.')]].map(([k, t, x]) => `<section class="sec" style="padding-top:8px"><h2>${t}</h2><p class="s" style="margin:-4px 0 10px">${x}</p><div class="list">${Object.keys(MOVES).filter(m => m[0] === k).map(moveRow).join('')}</div></section>`).join('')}<div class="end"></div></div>`;

// ---------- Cardio ----------
const d1 = x => Math.round(x * 10) / 10;
// Art: [Name, Felder, Namen in Importen]. km Distanz, lvl Stufe, inc Steigung in %, fl Stockwerke
const CARDIO = { tread: [tr('Laufband'), 'km inc', 'treadmill'], stair: [tr('Stairmaster'), 'fl lvl', 'stair|step'], bike: [tr('Rad im Gym'), 'km lvl', 'stationary|spinning|indoor cycl|ergometer'], cross: [tr('Crosstrainer'), 'km lvl', 'elliptical|cross.?train'], row: [tr('Rudergerät'), 'km lvl', 'row|ruder'],
  air: ['Air Bike', 'km', 'air.?bike|airdyne|assault'], run: [tr('Laufen'), 'km', 'run|jog|lauf'], walk: [tr('Spazieren'), 'km', 'walk|spazier|gehen'], hike: [tr('Wandern'), 'km hm', 'hik|wander'], cycle: [tr('Radfahren'), 'km hm', 'cycl|bik|rad'], swim: [tr('Schwimmen'), 'km', 'swim|schwimm'], rope: [tr('Seilspringen'), '', 'rope|seil'], pole: ['Pole Dance', '', 'pole'], other: [tr('Anderes'), 'km', ''] };
const cType = s => s.cardio.type || Object.keys(CARDIO).find(k => CARDIO[k][2] && new RegExp(CARDIO[k][2], 'i').test(s.name)) || 'other', cName = s => s.cardio ? (cType(s) === 'other' ? s.name : CARDIO[cType(s)][0]) : s.name;
const cLog = k => done().filter(s => s.cardio && (!k || cType(s) === k)), kmh = c => c.km && c.sec ? c.km / c.sec * 3600 : 0;
const pace = c => { const t = Math.round(c.sec / c.km); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} min/km`; };
// Kalorien: eigener Wert, sonst geschätzt mit dem Gewicht von damals
const kgAt = ts => { const l = bwLog(); return l.length ? bwAt(l, ts) : null; };
const kcalOf = s => s.cardio ? s.cardio.kcal || L.cardioKcal({ ...s.cardio, type: cType(s) }, kgAt(s.start)) : L.liftKcal(s, kgAt(s.start)), kcalTxt = s => { const k = kcalOf(s); return k ? `${s.cardio?.kcal ? '' : tr('ca.') + ' '}${fmt(k)} kcal` : ''; };
const cMore = s => (c => [c.km && c.sec && `${fmt(d1(kmh(c)))} km/h`, c.inc && `${fmt(c.inc)} % ${tr('Steigung')}`, c.lvl && `${tr('Stufe')} ${fmt(c.lvl)}`, c.fl && `${fmt(c.fl)} ${tr('Stockwerke')}`, c.hm && `${fmt(c.hm)} ${tr('Höhenmeter')}`, kcalTxt(s)].filter(Boolean).join(', '))(s.cardio);
const cPic = (k, cls = '') => k === 'other' ? `<span class="pic ${cls} heart">${ic('cardio')}</span>` : pic('c-' + k, cls);
function cTiles(act, more = '') {
  const n = {}; cLog().forEach(s => { n[cType(s)] = (n[cType(s)] || 0) + 1; }); const ks = Object.keys(CARDIO).sort((a, b) => (n[b] || 0) - (n[a] || 0));
  return `<div class="ctiles">${ks.map(k => `<button data-a="${act}" data-k="${k}" ${more}>${cPic(k)}<b>${CARDIO[k][0]}</b></button>`).join('')}</div>`;
}
const cardioPick = () => open(tr('Cardio eintragen'), cTiles('cardioForm'));
let cEdit = null;
function cardioForm(k, old, from = {}) { // from: { mins, slot, planId, dayId } wenn es aus dem Plan kommt
  const last = old || cLog(k)[0], c = old?.cardio || {}, p = last?.cardio || {}, F = CARDIO[k][1].split(' ').filter(Boolean), v = x => c[x] ? fmt(x === 'sec' ? Math.round(c.sec / 6) / 10 : c[x]) : '', h = x => p[x] ? fmt(x === 'sec' ? Math.round(p.sec / 60) : p[x]) : '';
  cEdit = { ...from, k, id: old?.id }; const T = { km: tr('Distanz, km'), inc: tr('Steigung, %'), lvl: tr('Stufe'), fl: tr('Stockwerke'), hm: tr('Höhenmeter') }, one = (x, t) => `<label>${t}<input id="c-${x}" data-c="cLive" inputmode="decimal" autocomplete="off" value="${x === 'sec' && from.mins ? from.mins : v(x)}" placeholder="${h(x)}"></label>`;
  open(CARDIO[k][0], `<div class="stack"><div class="chead">${cPic(k)}<div class="grow">${last && !old ? `<small>${tr('Letztes Mal')}</small><b class="num">${cardioTxt(p) || '–'}</b>` : ''}<p class="num s" id="c-out"></p></div></div>
    ${k === 'other' ? `<label>${tr('Name')}<input id="c-name" value="${esc(old?.name || '')}" placeholder="${tr('z. B. Fußball')}" autocomplete="off"></label>` : ''}
    <div class="grid2">${one('sec', tr('Zeit, Minuten'))}${F.map(x => one(x, T[x])).join('')}${one('kcal', tr('Kalorien'))}<label>${tr('Datum')}<input id="c-date" type="date" max="${dayId(Date.now())}" value="${dayId(old?.start || Date.now())}"></label></div>
    ${bwNow() ? '' : `<p class="s">${tr('Trägst du im Profil dein Gewicht ein, rechnet die App die Kalorien selbst aus.')}</p>`}
    <button class="btn main" data-a="cardioSave">${tr('Speichern')}</button>${old ? '' : `<button class="btn" data-a="cardio">${tr('Andere Aktivität')}</button>`}</div>`);
  cLive();
}
// "32" oder "32:30" oder "1:05:00"
const cSec = t => { const p = String(t).trim().split(':'); if (p.length > 1) return p.length > 3 || p.some(x => !/^\d+$/.test(x)) ? null : p.reduce((a, x) => a * 60 + +x, 0); const m = parse(t); return m == null ? null : Math.round(m * 60); };
const cRead = () => { const g = x => $('#c-' + x) ? parse($('#c-' + x).value) || 0 : 0, c = { type: cEdit.k, km: g('km'), sec: cSec($('#c-sec').value) || 0, kcal: Math.round(g('kcal')) }; for (const x of ['inc', 'lvl', 'fl', 'hm']) if (g(x)) c[x] = g(x); return c; };
function cLive() {
  const c = cRead(), o = $('#c-out'), ts = +new Date(($('#c-date')?.value || dayId(Date.now())) + 'T12:00'), k = L.cardioKcal(c, kgAt(ts)); if (!o) return;
  o.textContent = [c.km && c.sec && `${fmt(d1(kmh(c)))} km/h, ${pace(c)}`, k && !c.kcal && `${tr('ca.')} ${fmt(k)} kcal`].filter(Boolean).join(', '); $('#c-kcal').placeholder = k ? `${tr('ca.')} ${fmt(k)}` : '';
}
// Fortschritt
const CMET = { sec: [tr('Zeit'), 'min', c => c.sec / 60], km: [tr('Distanz'), 'km', c => c.km], kmh: [tr('Tempo'), 'km/h', kmh], fl: [tr('Stockwerke'), '', c => c.fl || 0] };
function vCardio() {
  const all = cLog(), top = `${head(tr('Fortschritt'))}<div class="in">${pvTabs()}`; if (!all.length) return `${top}<p>${tr('Trag deine erste Cardio-Einheit ein, dann siehst du hier deinen Verlauf.')}</p><button class="btn main wide" style="margin-top:16px" data-a="cardio">${tr('Cardio eintragen')}</button></div>`;
  const ks = [...new Set(all.map(cType))], k = ks.includes(ui.ck) ? ui.ck : ks[0], list = cLog(k), mets = Object.keys(CMET).filter(m => list.some(s => CMET[m][2](s.cardio) > 0)), met = mets.includes(ui.cm) ? ui.cm : mets[0] || 'sec', from = ui.range ? Date.now() - ui.range * L.DAY : 0, day = { day: 'numeric', month: 'short', year: '2-digit' };
  series = [{ e: { name: CARDIO[k][0] }, c: 'var(--s1)', pts: list.filter(s => s.start >= from && CMET[met][2](s.cardio) > 0).reverse().map(s => ({ ts: s.start, v: CMET[met][2](s.cardio) })) }];
  const best = m => list.reduce((a, s) => CMET[m][2](s.cardio) > (a ? CMET[m][2](a.cardio) : 0) ? s : a, null), ws = L.weekStart(Date.now()), min = (a, b) => Math.round(all.filter(s => s.start >= a && s.start < b).reduce((x, s) => x + s.cardio.sec, 0) / 60), wk = min(ws, Infinity), av = Math.round(min(ws - 28 * L.DAY, ws) / 4);
  return `${top}<button class="btn main wide" data-a="cardio">${tr('Cardio eintragen')}</button>
    <div class="best num" style="margin-top:14px;grid-template-columns:1fr 1fr"><div><small>${tr('Diese Woche')}</small><b>${wk} min</b>${(k => k ? `<small>${tr('ca.')} ${fmt(k)} kcal</small>` : '')(all.filter(s => s.start >= ws).reduce((a, s) => a + (kcalOf(s) || 0), 0))}</div><div><small>${tr('Schnitt der letzten 4 Wochen')}</small><b>${av} min</b></div></div>
    <div class="chips" style="padding-top:12px">${ks.map(x => `<button class="chip" data-a="ck" data-k="${x}" aria-pressed="${x === k}">${CARDIO[x][0]}</button>`).join('')}</div>
    ${mets.length > 1 ? `<div class="chips">${mets.map(m => `<button class="chip" data-a="cm" data-k="${m}" aria-pressed="${m === met}">${CMET[m][0]}</button>`).join('')}</div>` : ''}
    <div class="chips">${[[90, tr('3 Monate')], [365, tr('1 Jahr')], [0, tr('Alles')]].map(([x, t]) => `<button class="chip" data-a="range" data-k="${x}" aria-pressed="${ui.range === x}">${t}</button>`).join('')}</div>
    <div class="plot" data-unit="${CMET[met][1]}"><svg id="plot" role="img" aria-label="${tr('Verlauf')} ${CMET[met][0]}"></svg></div><p class="tip num" id="tip"></p>
    ${mets.length ? `<div class="best num" style="margin-top:12px">${mets.slice(0, 3).map(m => { const s = best(m); return `<div><small>${{ sec: tr('Längste Zeit'), km: tr('Weiteste Strecke'), kmh: tr('Schnellstes Tempo'), fl: tr('Meiste Stockwerke') }[m]}</small><b>${m === 'sec' ? durTxt(s.cardio.sec * 1000) : `${fmt(d1(CMET[m][2](s.cardio)))} ${CMET[m][1]}`}</b><small>${dfmt(s.start, day)}</small></div>`; }).join('')}</div>` : ''}
    <section class="sec"><h2>${tr('Einheiten')}</h2><div class="list">${list.slice(0, 50).map(s => `<button class="li" data-a="sess" data-id="${esc(s.id)}"><span class="grow"><b class="num">${cardioTxt(s.cardio) || '–'}</b><small class="num">${cMore(s)}</small></span><small class="num">${dfmt(s.start, day)}</small></button>`).join('')}</div></section><div class="end"></div></div>`;
}
const cardioTxt = c => [c.km && `${nf1.format(c.km)} km`, c.sec && (c.sec < 3600 ? `${Math.round(c.sec / 60)} min` : `${Math.floor(c.sec / 3600)} h ${Math.round(c.sec % 3600 / 60)} min`)].filter(Boolean).join(', ');
const ic2 = k => `<span class="ico" style="width:24px">${ic(k)}</span>`;

// ---------- Training: läuft ----------
// Noch nichts eingetragen oder geändert: Dann geht es ohne Nachfrage zurück zur Übersicht
const untouched = c => !c.items.length || c.items.length === (S.plans.find(p => p.id === c.planId)?.days.find(d => d.id === c.dayId)?.items.filter(i => exById(i.ex)).length ?? 0) && c.items.every(i => !i.note && !i.from && i.sets.length === i.sch.sets && i.sets.every(s => !s.done && s.w === s.p && s.t !== 'w' && s.r === (s.q ?? s.r)));
const curItem = () => S.cur?.items[S.cur.i], curSet = () => curItem()?.sets[S.cur.k];
const itemDone = it => it.sets.length > 0 && it.sets.every(s => s.done);
const cChips = (c, first) => (c.cardio || []).map((x, i) => x.first === first ? `<button class="chip cchip ${x.done ? 'done' : ''}" data-a="curCardio" data-i2="${i}">${ic('cardio')}${CARDIO[x.k][0]}, ${x.mins} min</button>` : '').join('');
function vWork() {
  const c = S.cur, it = curItem(), all = c.items.length && c.items.every(itemDone);
  const top = `<div class="row" style="padding-top:calc(8px + var(--edge,0px) + env(safe-area-inset-top,0px))"><span class="grow"><b>${esc(c.name)}</b> <span class="s num" id="clock"></span></span><button class="btn" style="background:var(--step);color:#fff" data-a="finish">${untouched(c) ? tr('Zurück') : tr('Beenden')}</button></div>
    <div class="chips" id="exs" data-sort="work">${cChips(c, true)}${c.items.map((x, i) => `<button class="chip ${itemDone(x) ? 'done' : ''}" data-a="goEx" data-i="${i}" ${i === c.i ? 'aria-current="true"' : ''}>${esc(exById(x.ex) ? shortName(exById(x.ex)) : exName(x.ex))}</button>`).join('')}${cChips(c, false)}<button class="chip" data-a="addEx">${tr('+ Übung')}</button></div>`;
  if (!it) return `<section class="field"><div class="in">${top}<h1 style="padding-block:40px 20px">${tr('Füge deine erste Übung hinzu')}</h1><button class="save" data-a="addEx">${tr('Übung auswählen')}</button></div></section>`;
  const ex = exById(it.ex) || { name: tr('Gelöschte Übung'), equip: 'ot', step: 2.5 }, s = curSet(), prev = L.historyOf(S.sessions, it.ex)[0], n = it.sets.filter((x, i) => x.t !== 'w' && i <= c.k).length;
  let wi = 0;
  return `<section class="field"><div class="in">${top}
    ${S.warmTip !== false && !c.warm && !c.items.some(x => x.sets.some(y => y.done)) ? `<button class="warmtip" data-a="warmUp"><span class="grow"><b>${tr('Zuerst aufwärmen')}</b><small>${tr('Passt zu deinen Übungen, ca. 8 min')}</small></span>${ic('right')}</button>` : ''}
    <div class="ex"><h1 style="flex:1">${esc(shortName(ex))}${ex.id && extra(ex) ? ` <small>${extra(ex)}</small>` : ''}</h1>${ib('swap', 'swap', tr('Übung tauschen'))}${ib('more', 'exMenu', tr('Mehr zu dieser Übung'))}</div>
    <div id="gear">${gear(ex, s?.w, it.side)}</div>
    ${s ? `<div class="step ${(s.w ?? 0) >= 100 && s.w % 1 ? 'long' : ''}"><div><button data-a="adj" data-f="w" data-d="-1" aria-label="${tr('Weniger Gewicht')}">−</button><input id="w" data-c="w" inputmode="decimal" autocomplete="off" value="${fmt(s.w)}" placeholder="–"><button data-a="adj" data-f="w" data-d="1" aria-label="${tr('Mehr Gewicht')}">+</button>${two(ex) ? `<div class="mode" role="group" aria-label="${tr('Gewicht gilt')}">${[[true, ex.equip === 'db' ? tr('je Hantel') : tr('pro Seite')], [false, ex.equip === 'db' ? tr('beide') : tr('gesamt')]].map(([m, t]) => `<button data-a="mode" data-m="${m}" aria-pressed="${(it.side ?? modeOf(ex)) === m}">${t}</button>`).join('')}</div>` : `<label for="w">${ex.equip === 'bw' ? tr('kg extra') : 'kg'}</label>`}</div>
    <div><button data-a="adj" data-f="r" data-d="-1" aria-label="${tr('Weniger Wiederholungen')}">−</button><input id="r" data-c="r" inputmode="numeric" autocomplete="off" value="${s.r ?? ''}"><button data-a="adj" data-f="r" data-d="1" aria-label="${tr('Mehr Wiederholungen')}">+</button><label for="r">${tr('Wdh., Ziel')} ${it.sch.min === it.sch.max ? it.sch.min : it.sch.min + '–' + it.sch.max}</label></div></div>
    <button class="save" ${s.done && !all ? 'style="background:#fff"' : ''} data-a="${all ? 'finish' : 'saveSet'}">${all ? tr('Training abschließen') : s.done ? tr('Weiter zum nächsten Satz') : s.t === 'w' ? tr('Aufwärmsatz abhaken') : `${tr('Satz')} ${n} ${tr('abhaken')}`}</button>
    <p class="why">${esc(it.why)}</p>` : ''}</div></section>
  <div class="in"><table class="sets"><thead><tr><th>${tr('Satz')}</th><th>${tr('Letztes Mal')}</th><th>${tr('Heute')}</th><th></th></tr></thead><tbody>${it.sets.map((x, i) => {
    const p = x.t === 'w' ? null : prev?.sets[wi]; if (x.t !== 'w') wi++;
    return `<tr class="${i === c.k ? 'now' : ''}"><td><button class="pick" data-a="goSet" data-i="${i}">${x.t === 'w' ? tr('Aufw.') : wi}</button></td><td class="s">${p ? `${fmt(p.w)} × ${p.r}` : '–'}</td><td><button class="pick ${x.done ? 'yes' : 'open'}" data-a="goSet" data-i="${i}">${x.w == null ? '–' : fmt(x.w)} × ${x.r}</button></td><td><button class="tick" data-a="tick" data-i="${i}" aria-pressed="${x.done}" aria-label="${tr('Satz')} ${i + 1} erledigt"><i>✓</i></button></td></tr>`; }).join('')}</tbody></table>
    <div class="row wrap" style="padding-block:12px"><button class="btn" data-a="addSet">${tr('+ Satz')}</button>${it.sets.length > 1 ? '<button class="btn" data-a="delSet">' + tr('Satz entfernen') + '</button>' : ''}${!it.sets.some(x => x.t === 'w' || x.done) && ex.equip !== 'bw' && it.sets[0]?.w && !L.isRamp(it.sets) ? '<button class="btn" data-a="warm">' + tr('Aufwärmsätze einfügen') + '</button>' : ''}<button class="btn" data-a="warmUp">${tr('Aufwärmen')}</button><button class="btn" data-a="stretch">${tr('Dehnen')}</button><button class="btn" data-a="cardio">${tr('Cardio eintragen')}</button></div>
    <label>${tr('Notiz')}<input id="note" data-c="note" value="${esc(it.note)}" placeholder="${tr('z. B. Sitzhöhe 4, Griff eng')}" autocomplete="off"></label>${lastNote(it)}<div class="end"></div></div>`;
}
function lastNote(it) {
  for (const s of done()) { const x = s.items.find(i => i.ex === it.ex && i.note); if (x) return `<p class="s" style="padding-top:8px">${tr('Notiz vom')} ${dfmt(s.start, { day: 'numeric', month: 'short' })}: ${esc(x.note)}</p>`; }
  return '';
}

// ---------- Übungen ----------
function exRows(cb) {
  const q = L.norm(ui.q), mine = new Set([...S.plans.flatMap(p => p.days.flatMap(d => d.items.map(i => i.ex))), ...(S.cur?.items.map(i => i.ex) || []), ...S.sessions.flatMap(x => x.items.map(i => i.ex))]);
  const match = e => (q || (!ui.mus || e.muscle === ui.mus) && (!ui.kind || kindOf(e) === ui.kind)) && (!q || L.norm(e.name + ' ' + (e.de || '') + ' ' + EQUIP[e.equip] + ' ' + (e.en || []).join(' ')).includes(q));
  const hit = e => match(e) && (q || ui.all || CORE.has(e.id) || mine.has(e.id) || !LIB.has(e.id));
  const all = allEx(), more = q || ui.all ? 0 : all.filter(e => match(e) && !hit(e)).length, rows = [], seen = new Set();
  const row = (e, sub) => { seen.add(e.id); rows.push(`<button class="li ${sub ? 'sub' : ''}" data-a="${cb}" data-id="${esc(e.id)}">${thumb(e)}<span class="grow"><b>${esc(e.name)}</b><small>${tr(e.muscle)}, ${eqShort(e)}</small></span></button>`); };
  all.filter(e => !e.base || !exById(e.base)).sort((a, b) => a.name.localeCompare(b.name, 'de')).forEach(e => { const h = hit(e); if (h) row(e); all.filter(v => v.base === e.id && hit(v)).forEach(v => row(v, h)); });
  return (rows.join('') || '<p class="s" style="padding-block:16px">' + tr('Keine Übung gefunden.') + '</p>') + (ui.q.trim() ? `<button class="li" data-a="newEx" data-name="${esc(ui.q.trim())}" data-cb="${cb}"><span class="grow"><b>„${esc(ui.q.trim())}${tr('“ neu anlegen')}</b></span></button>` : '') + (more ? `<button class="li" data-a="allEx" data-cb="${cb}"><span class="grow"><b>${more} ${tr('weitere anzeigen')}</b></span></button>` : '');
}
const eqShort = e => ({ mc: tr('Steckgewicht'), pl: tr('Scheiben') })[e.equip] || EQUIP[e.equip];
// Geräteart für den Filter. Multipressen hängen an Schienen und zählen daher als Maschine.
const KINDS = { fw: tr('Hanteln'), mc: tr('Maschine'), bw: tr('Körpergewicht'), cb: tr('Kabel') };
const kindOf = e => /-smith$/.test(e.id) || /-smith$/.test(e.base || '') ? 'mc' : ({ bb: 'fw', db: 'fw', ot: 'fw', mc: 'mc', pl: 'mc', cb: 'cb', bw: 'bw' })[e.equip];
const exFilter = cb => `<input id="q" data-c="q" data-cb="${cb}" type="search" value="${esc(ui.q)}" placeholder="${tr('Übung suchen')}" aria-label="${tr('Übung suchen')}" autocomplete="off">${bodyPick(cb)}<div class="chips" style="padding-block:10px">${['', ...MUSCLES].map(m => `<button class="chip" data-a="mus" data-m="${m}" data-cb="${cb}" aria-pressed="${ui.mus === m}">${m ? tr(m) : tr('Alle')}</button>`).join('')}</div><div class="chips" id="kinds" role="group" aria-label="${tr('Gerät')}" style="padding-bottom:12px">${Object.entries(KINDS).map(([k, t]) => `<button class="chip" data-a="kind" data-k="${k}" data-cb="${cb}" aria-pressed="${ui.kind === k}">${t}</button>`).join('')}</div><div class="list" id="exlist">${exRows(cb)}</div>`;
const exTabs = () => `<div class="chips" style="padding-bottom:12px">${[['', tr('Kraft')], ['cardio', 'Cardio'], ['moves', tr('Beweglichkeit')]].map(([k, t]) => `<button class="chip" data-a="exTab" data-k="${k}" aria-pressed="${(ui.exTab || '') === k}">${t}</button>`).join('')}</div>`;
// Cardio in der Übungsliste: Geräte und Draußen getrennt
const C_MUS = { tread: 'Quadrizeps Waden', stair: 'Gesäß Quadrizeps', bike: 'Quadrizeps', cross: 'Quadrizeps Gesäß', row: 'Rücken Quadrizeps', air: 'Quadrizeps Schultern', run: 'Quadrizeps Waden', walk: 'Waden', hike: 'Gesäß Waden', cycle: 'Quadrizeps', swim: 'Rücken Schultern', rope: 'Waden', pole: 'Rücken Schultern', other: '' }, cMus = k => C_MUS[k].split(' ').filter(Boolean).map(tr).join(', ');
const C_GROUPS = [[tr('Geräte'), ['tread', 'stair', 'bike', 'cross', 'row', 'air']], [tr('Draußen und mehr'), ['run', 'walk', 'hike', 'cycle', 'swim', 'rope', 'pole', 'other']]];
const vExCardio = () => `${head(tr('Übungen'))}<div class="in">${exTabs()}${C_GROUPS.map(([t, ks]) => `<section class="sec" style="padding-top:8px"><h2>${t}</h2><div class="list">${ks.map(k => { const l = cLog(k)[0]; return `<button class="li" data-a="cardioInfo" data-k="${k}">${cPic(k, 'th')}<span class="grow"><b>${CARDIO[k][0]}</b><small>${cMus(k) || tr('Mit eigenem Namen')}</small></span>${l ? `<small class="num">${cardioTxt(l.cardio)}</small>` : ''}</button>`; }).join('')}</div></section>`).join('')}<div class="end"></div></div>`;
const vEx = () => ui.exTab === 'cardio' ? vExCardio() : ui.exTab === 'moves' ? vExMoves() : `${head(tr('Übungen'))}<div class="in">${exTabs()}<button class="btn main wide" style="margin-bottom:12px" data-a="newEx" data-name="">${tr('Neue Übung')}</button>${exFilter('exInfo')}<div class="end"></div></div>`;

// ---------- Pläne ----------
const canDerive = () => L.derivePlan(S.sessions, exById).length > 1;
function vPlans() {
  const p = S.plans.find(x => x.id === ui.editPlan);
  if (!p) return `${head(tr('Pläne'))}<div class="in">${S.plans.length ? `<div class="list">${S.plans.map(x => `<div class="li"><span class="grow"><b>${esc(x.name)}</b><small>${pl(x.days.length, tr('Tag'), tr('Tage'))}</small></span>${x === plan() ? '<small>' + tr('Aktiv') + '</small>' : `<button class="btn" data-a="usePlan" data-id="${x.id}">${tr('Aktivieren')}</button>`}<button class="btn" data-a="editPlan" data-id="${x.id}">${tr('Bearbeiten')}</button></div>`).join('')}</div>` : ''}
    <div class="stack" style="padding-top:20px"><button class="btn main wide" data-a="newPlan">${tr('Neuer Plan')}</button>${!S.plans.length && canDerive() ? '<button class="btn wide" data-a="fromLog">' + tr('Plan aus meinen Trainings') + '</button>' : ''}</div></div>`;
  return `<header class="top in"><h1>${tr('Plan bearbeiten')}</h1><button class="btn main" data-a="editPlan" data-id="">${tr('Fertig')}</button></header><div class="in"><label>${tr('Name des Plans')}<input id="pn" data-c="pname" value="${esc(p.name)}"></label>
  <p class="s" style="padding-top:14px">${tr('Zum Sortieren halten und ziehen.')}</p>${p.days.length > 1 ? `<div class="chips" data-sort="days">${p.days.map((d, i) => `<button class="chip" data-a="goDay" data-i="${i}">${esc(d.name)}</button>`).join('')}</div>` : ''}
  ${p.days.map((d, di) => `<section class="sec" id="day${di}"><div class="row"><input id="dn${di}" aria-label="${tr('Name des Tages')}" data-c="dname" data-d="${di}" value="${esc(d.name)}" style="font-weight:700;font-size:18px">${ibh('up', 'dayUp', tr('Tag nach oben'), `data-d="${di}"`)}${ib('x', 'dayDel', tr('Tag löschen'), `data-d="${di}"`)}</div>
    <div data-sort="plan" data-d="${di}">${d.items.map((it, i) => planCardio(it) ? `<div class="pi" data-i="${i}"><div class="row">${cPic(planCardio(it), 'th')}<b class="grow">${exName(it.ex)}</b>${ib('swap', 'pCardio', tr('Cardio ersetzen'), `data-d="${di}" data-i="${i}"`)}${ibh('up', 'pUp', tr('Nach oben'), `data-d="${di}" data-i="${i}"`)}${ib('x', 'pDel', tr('Übung entfernen'), `data-d="${di}" data-i="${i}"`)}</div><div class="f num"><label>${tr('Minuten')}<input data-c="pmin" data-d="${di}" data-i="${i}" inputmode="numeric" value="${it.mins}"></label></div></div>` : `<div class="pi" data-i="${i}"><div class="row">${exById(it.ex) ? thumb(exById(it.ex)) : ''}<b class="grow">${esc(exName(it.ex))}</b>${ib('swap', 'pSwap', tr('Übung ersetzen'), `data-d="${di}" data-i="${i}"`)}${ibh('up', 'pUp', tr('Nach oben'), `data-d="${di}" data-i="${i}"`)}${ib('x', 'pDel', tr('Übung entfernen'), `data-d="${di}" data-i="${i}"`)}</div>
      <div class="f num">${[['sets', tr('Sätze')], ['min', tr('Wdh. ab')], ['max', tr('bis')], ['rest', tr('Pause s')]].map(([k, t]) => `<label>${t}<input id="p${di}-${i}-${k}" data-c="pnum" data-d="${di}" data-i="${i}" data-k="${k}" inputmode="numeric" value="${it[k]}"></label>`).join('')}</div></div>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn" data-a="pAdd" data-d="${di}">${tr('+ Übung')}</button><button class="btn" data-a="pCardio" data-d="${di}">+ Cardio</button></div></section>`).join('')}
  <div class="sec row wrap"><button class="btn main" data-a="dayAdd">${tr('+ Trainingstag')}</button><button class="btn" data-a="planCopy">${tr('Plan kopieren')}</button><button class="btn bad" data-a="planDel">${tr('Plan löschen')}</button></div><div class="end"></div></div>`;
}

// ---------- Fortschritt ----------
const METRIC = { e1rm: tr('Geschätztes 1RM'), top: tr('Schwerster Satz'), vol: tr('Volumen'), reps: tr('Meiste Wiederholungen') };
function progEx() {
  if (ui.prog && exById(ui.prog)) return ui.prog;
  const n = {}; S.sessions.forEach(s => s.items.forEach(i => { n[i.ex] = (n[i.ex] || 0) + 1; }));
  return Object.entries(n).filter(([k]) => exById(k)).sort((a, b) => b[1] - a[1])[0]?.[0];
}
let series = [];
// ---------- Körperdaten und Ränge ----------
const dayId = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const bwLog = () => Object.entries(S.bw || {}).sort((a, b) => a[0] < b[0] ? -1 : 1), bwNow = () => bwLog().at(-1)?.[1] ?? null;
const bwAt = (log, ts) => { const k = dayId(ts); let w = log[0]?.[1]; for (const [d, v] of log) if (d <= k) w = v; return w; }; // Gewicht zur Zeit des Trainings
const TIER = [[tr('Bronze'), '#e0a06a', '#a8632f'], [tr('Silber'), '#dfe5ec', '#8e9aa8'], [tr('Gold'), '#ffd95a', '#d99a06'], [tr('Platin'), '#8ff0e4', '#1f9f9a'], [tr('Diamant'), '#b9c8ff', '#5a6df0']];
const rankName = i => `${TIER[i / 3 | 0][0]} ${['III', 'II', 'I'][i % 3]}`;
// Abzeichen: Sechseck auf einer Langhantel, je Stufe eine Scheibe mehr
function badge(i, cls = '') {
  const t = i == null ? -1 : i / 3 | 0, [, a, b] = TIER[t] || [0, '#9a9ca6', '#63656f'], id = 'bg' + (i ?? 'x'); let p = '';
  for (let k = 0; k <= t; k++) { const h = 62 - k * 9, x = 34 - k * 7; p += `<rect x="${x - 6}" y="${55 - h / 2}" width="6" height="${h}" rx="2"/><rect x="${140 - x}" y="${55 - h / 2}" width="6" height="${h}" rx="2"/>`; }
  return `<svg class="badge ${cls}" viewBox="0 0 140 110" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="2" y="52" width="136" height="6" rx="3" fill="#c9cbd2"/><g fill="${b}">${p}</g>
    <path d="M70 6 112 30V80L70 104 28 80V30Z" fill="url(#${id})" stroke="${b}" stroke-width="3" stroke-linejoin="round"/><path d="M70 17 102 35.500V74.500L70 93 38 74.500V35.500Z" fill="#0003"/><text x="70" y="${i == null ? 66 : 67}" text-anchor="middle" fill="#fff" font-size="32" font-weight="800">${i == null ? '?' : ['III', 'II', 'I'][i % 3]}</text></svg>`;
}
const rankBar = t => `<span class="rb"><i style="width:${Math.round(t.part * 100)}%;background:${TIER[t.i / 3 | 0][2]}"></i></span>`;
const whoAt = kg => ({ kg, sex: S.body?.sex, age: S.body?.born ? new Date().getFullYear() - S.body.born : null });
const stdOf = id => { const e = exById(id), root = e && (STD[id] ? id : rootOf(id)); return !e || !STD[root] || e.assist ? null : { e, root, body: e.equip === 'bw', dbl: two(e) && modeOf(e) ? 2 : 1 }; };
// Bester Satz eines Trainings im Verhältnis zum Richtwert
function scoreOf({ e, root, body, dbl }, h, kg) {
  const exp = L.expected(STD[root], e.muscle, whoAt(kg)); let best = null;
  for (const s of h.sets) { const one = body ? (kg + (s.w || 0)) * (1 + Math.min(s.r, 20) / 30) : L.e1rm(s.w, s.r) * dbl, v = one / exp; if (v > (best?.v || 0)) best = { v, w: s.w, r: s.r }; }
  return best;
}
function ranks(sessions = S.sessions) {
  const log = bwLog(); if (!log.length) return null;
  const by = {}, seen = new Map();
  for (const id of new Set(sessions.flatMap(s => s.items.map(i => i.ex)))) {
    const q = stdOf(id); if (!q) continue; const { e, root, body, dbl } = q; let best = null;
    for (const h of L.historyOf(sessions, id)) { const b = scoreOf(q, h, bwAt(log, h.ts)); if (b && b.v > (best?.v || 0)) best = { id, ts: h.ts, ...b }; }
    // Eigene Varianten zählen nur, wenn das Original nie trainiert wurde; unglaubwürdig hohe Werte gar nicht
    if (!best || best.v > 2.8) continue;
    const own = id === root, old = seen.get(root); if (old && (old.own || !own && old.v >= best.v)) continue; seen.set(root, { ...best, own, muscle: e.muscle, body, dbl, exp: L.expected(STD[root], e.muscle, whoAt(log.at(-1)[1])) });
  }
  for (const x of seen.values()) (by[x.muscle] ||= []).push(x);
  const mus = {}; for (const m in by) { const v = L.blend(by[m].map(x => x.v)); mus[m] = { v, ...L.tierOf(v), list: by[m].sort((a, b) => b.v - a.v) }; }
  const main = Object.entries(mus).filter(([m]) => m !== 'Unterarme' && m !== 'Sonstige').map(([, x]) => x.v), v = main.length ? main.reduce((a, b) => a + b, 0) / main.length : 0;
  return { mus, all: main.length ? { v, ...L.tierOf(v) } : null };
}
// Gleiche Zahl wie der Balken: wie viel des Abschnitts geschafft ist
const nextTxt = t => t.to ? `${Math.min(99, Math.round(t.part * 100))} % ${tr('des Wegs zu')} ${rankName(t.i + 1)}` : tr('Höchster Rang erreicht');
const pvTabs = () => `<div class="chips" style="padding-bottom:12px">${[['rank', tr('Ränge')], ['ex', tr('Übungen')], ['cardio', 'Cardio']].map(([k, t]) => `<button class="chip" data-a="pv" data-k="${k}" aria-pressed="${ui.pv === k}">${t}</button>`).join('')}</div>`;
function weekSec() {
  const ws = L.weekStart(Date.now()), week = L.muscleSets(S.sessions, exById, ws, Infinity), prev = L.muscleSets(S.sessions, exById, ws - 28 * L.DAY, ws), ms = MUSCLES.filter(m => week[m] || prev[m]), mx = Math.max(12, ...ms.map(m => Math.max(week[m] || 0, (prev[m] || 0) / 4)));
  return ms.length ? `<section class="sec"><h2>${tr('Sätze pro Muskel diese Woche')}</h2><p class="s" style="margin:-4px 0 8px">${tr('Strich: Schnitt der letzten 4 Wochen')}</p>${ms.map(m => `<div class="bar num" title="${tr(m)}: ${fmt(week[m] || 0)} ${tr('Sätze, Schnitt')} ${fmt(Math.round((prev[m] || 0) / 4 * 10) / 10)}"><span>${tr(m)}</span><div><i style="width:${(week[m] || 0) / mx * 100}%"></i>${prev[m] ? `<u style="left:${prev[m] / 4 / mx * 100}%"></u>` : ''}</div><span>${fmt(week[m] || 0)}</span></div>`).join('')}</section>` : '';
}
function vRank() {
  const r = ranks(), a = r?.all, top = `<header class="top in"><h1>${tr('Fortschritt')}</h1>${corner()}</header><div class="in">${pvTabs()}`;
  if (!a) return `<section class="field">${top}<div class="hero">${badge(null)}<h2>${r ? tr('Noch kein Rang') : tr('Welchen Rang hast du?')}</h2><p class="s">${r ? tr('Trainiere ein paar Übungen, dann erscheint hier dein Rang.') : tr('Trag dein Körpergewicht ein, dann rechnet die App ihn aus deinen Trainings aus.')}</p>${r ? '' : `<button class="save" style="margin-top:8px" data-a="body">${tr('Körperdaten eintragen')}</button>`}<button class="chip" style="margin-top:14px" data-a="ladder">${tr('Alle Ränge ansehen')}</button></div></div></section><div class="in">${weekSec()}<div class="end"></div></div>`;
  const card = m => { const x = r.mus[m]; return `<button class="rk" data-a="rank" data-m="${m}" ${x ? '' : 'disabled'}>${badge(x ? x.i : null)}<span class="grow"><b>${tr(m)}</b><small>${x ? rankName(x.i) : tr('Noch kein Rang')}</small>${x ? rankBar(x) : ''}</span></button>`; };
  return `<section class="field">${top}<div class="hero">${badge(a.i, 'big')}<h2>${rankName(a.i)}</h2>${rankBar(a)}<p class="s num">${nextTxt(a)}</p><button class="chip" style="margin-top:14px" data-a="ladder">${tr('Alle Ränge ansehen')}</button></div></div></section>
  <div class="in"><section class="sec"><h2>${tr('Deine Muskeln')}</h2><div class="rks">${MUSCLES.filter(m => m !== 'Sonstige').map(card).join('')}</div></section>
  ${weekSec()}<div class="end"></div></div>`;
}
// Alle Ränge: höchster zuerst, mit dem Gewicht, das sie bei einer eigenen Übung bedeuten
const goalTxt = (x, i) => { const raw = L.TIERS[i] * x.exp / (1 + 8 / 30), need = x.body ? raw - bwNow() : raw / x.dbl, st = eff(exById(x.id)).step || 2.5; return !i ? '' : need <= 0 ? tr('ohne Zusatz') : (x.body ? '+' : '') + fmt(r3(Math.ceil(need / st - 1e-6) * st)); };
function ladder(id) {
  const rk = ranks(), list = Object.values(rk?.mus || {}).flatMap(m => m.list).sort((a, b) => exName(a.id).localeCompare(exName(b.id))), pop = {}; S.sessions.forEach(s => s.items.forEach(i => { pop[i.ex] = (pop[i.ex] || 0) + 1; }));
  const x = list.find(y => y.id === id) || [...list].sort((a, b) => (pop[b.id] || 0) - (pop[a.id] || 0))[0], now = x ? L.tierOf(x.v).i : -1;
  const say = [tr('Der Anfang. Hier startet jeder.'), tr('Solide Basis nach den ersten Monaten.'), tr('Mittelfeld unter erfahrenen Kraftsportlern.'), tr('Stärker als die meisten im Gym.'), tr('Die Spitze. Dafür braucht es meist viele Jahre.')];
  open(tr('Alle Ränge'), `<div class="stack"><p>${tr('Es gibt fünf Ränge mit je drei Stufen: III, II und I. Der höchste ist')} <b>${rankName(14)}</b>.${rk?.all ? ` ${tr('Dein Gesamtrang ist')} <b>${rankName(rk.all.i)}</b>.` : ''}</p>
    ${x ? `<label>${tr('Beispiel für 8 Wiederholungen, kg')}${x.dbl === 2 ? ` ${exById(x.id).equip === 'db' ? tr('je Hantel') : tr('pro Seite')}` : ''}<select id="ld-ex" data-c="ladder">${opts(Object.fromEntries(list.map(y => [y.id, exName(y.id)])), x.id)}</select></label>` : ''}
    <div class="ladder">${[4, 3, 2, 1, 0].map(t => `<div class="ld">${badge(t * 3 + 2)}<div class="grow"><b>${TIER[t][0]}</b><small>${say[t]}</small>${x ? `<div class="steps num">${[0, 1, 2].map(k => { const i = t * 3 + k; return `<span class="${i === now ? 'on' : i < now ? 'did' : ''}"><small>${['III', 'II', 'I'][k]}</small>${i ? goalTxt(x, i) : tr('Start')}</span>`; }).join('')}</div>` : ''}</div></div>`).join('')}</div>
    ${x ? `<p class="s">${tr('Umrandet: dein Bestwert bei dieser Übung.')}</p>` : ''}
    <h3>${tr('So steigst du auf')}</h3><ul class="tips"><li>${tr('Mehr Gewicht oder mehr Wiederholungen als bisher. Dein bester Satz zählt, bis 15 Wiederholungen.')}</li><li>${tr('Pro Muskel zählen deine drei besten Übungen, davon der mittlere Wert.')}</li><li>${tr('Der Gesamtrang ist der Durchschnitt deiner Muskeln, ohne Unterarme.')}</li></ul>
    <p class="s">${tr('Verglichen wird mit Richtwerten für dein Körpergewicht, Geschlecht und Alter. Geräte sind von Gym zu Gym verschieden, nimm den Rang also als Ansporn und nicht als Messung.')}</p>
    <button class="btn" data-a="body">${bwNow() ? tr('Körperdaten ändern') : tr('Körperdaten eintragen')}</button></div>`);
}
function bodySheet() {
  const b = S.body || {}, log = bwLog(), last = log.at(-1), y = new Date().getFullYear();
  open(tr('Körperdaten'), `<div class="stack"><p class="s">${tr('Alles freiwillig. Für die Ränge braucht es nur dein Gewicht.')}</p>
    <label>${tr('Gewicht heute, kg')}<input id="b-kg" inputmode="decimal" value="${last && last[0] === dayId(Date.now()) ? fmt(last[1]) : ''}" placeholder="${last ? fmt(last[1]) : ''}"></label>
    <div class="grid2"><label>${tr('Geschlecht')}<select id="b-sex">${opts({ '': tr('Keine Angabe'), m: tr('Mann'), f: tr('Frau') }, b.sex || '')}</select></label><label>${tr('Geburtsjahr')}<input id="b-born" inputmode="numeric" maxlength="4" value="${b.born || ''}"></label></div>
    <label>${tr('Größe, cm')}<input id="b-cm" inputmode="numeric" maxlength="3" value="${b.cm || ''}"></label>
    <button class="btn main" data-a="bodySave">${tr('Speichern')}</button>
    ${log.length > 1 ? `<h3>${tr('Gewichtsverlauf')}</h3>${bwPlot(log)}` : ''}
    ${log.length ? `<details><summary>${tr('Alle Einträge')}</summary>${log.slice().reverse().map(([k, v]) => `<div class="row num"><span class="grow">${dfmt(new Date(k + 'T12:00'), { day: 'numeric', month: 'short', year: 'numeric' })}</span><b>${kg(v)}</b>${ib('x', 'bwDel', tr('Eintrag löschen'), `data-k="${k}"`)}</div>`).join('')}</details>` : ''}</div>`);
}
function bwPlot(log) {
  const t = log.map(([k]) => +new Date(k + 'T12:00')), v = log.map(x => x[1]), lo = Math.floor(Math.min(...v) - 1), hi = Math.ceil(Math.max(...v) + 1), X = i => 40 + (t[i] - t[0]) / (t.at(-1) - t[0]) * 290, Y = w => 12 + (hi - w) / (hi - lo) * 90, df = x => dfmt(x, { day: 'numeric', month: 'short' });
  return `<div class="plot" style="height:auto"><svg viewBox="0 0 340 130" role="img" aria-label="${tr('Gewichtsverlauf')}">${[lo, hi].map(w => `<path d="M40 ${Y(w)}H340" stroke="var(--line)"/><text x="32" y="${Y(w) + 4}" text-anchor="end">${w}</text>`).join('')}<path d="${v.map((w, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(w).toFixed(1)).join('')}" fill="none" stroke="var(--s1)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1))}" r="4.500" fill="var(--s1)"/><text x="40" y="124">${df(t[0])}</text><text x="330" y="124" text-anchor="end">${df(t.at(-1))}</text></svg></div>`;
}
const durTxt = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
// Was heute besser war als früher; nur Erfreuliches, sonst nichts
function gainOf(id, ts) {
  const e = exById(id), all = L.historyOf(S.sessions, id), h = all.find(x => x.ts === ts), old = all.filter(x => x.ts < ts); if (!h || e?.assist) return null;
  if (!old.length) return { t: tr('Zum ersten Mal trainiert') };
  const top = x => Math.max(0, ...x.sets.map(s => s.w || 0)), val = x => Math.max(0, ...x.sets.map(s => s.w ? L.e1rm(s.w, s.r) : 0)), reps = x => Math.max(0, ...x.sets.filter(s => !s.w).map(s => s.r)), max = f => Math.max(...old.map(f)), last = old.reduce((a, b) => b.ts > a.ts ? b : a);
  if (top(h) > max(top)) return { pr: true, t: `${tr('Neues Höchstgewicht')}: ${kg(top(h))}` };
  if (val(h) > max(val) + .01) return { pr: true, t: tr('Neue Bestleistung') };
  if (!top(h) && !max(top) && reps(h) > max(reps)) return { pr: true, t: `${tr('Neuer Rekord')}: ${reps(h)} ${tr('Wdh.')}` };
  return val(h) > val(last) + .01 || !top(h) && !top(last) && reps(h) > reps(last) ? { t: tr('Stärker als letztes Mal') } : null;
}
// Nach dem Speichern: Gesamtrang mit Aufstieg, Bestleistungen und der heutige Rang je Übung
function reward(x, before) {
  const after = ranks(), log = bwLog(), up = [], sets = x.items.flatMap(i => L.working(i.sets)), vol = sets.reduce((a, s) => a + (s.w || 0) * s.r, 0);
  if (before && after) { if (after.all && before.all && after.all.i > before.all.i) up.push([tr('Gesamt'), after.all.i]); for (const m in after.mus) if (before.mus[m] && after.mus[m].i > before.mus[m].i) up.push([tr(m), after.mus[m].i]); }
  const rows = [...new Set(x.items.map(i => i.ex))].filter(exById).map(id => { const q = log.length && stdOf(id), h = q && L.historyOf(S.sessions, id).find(y => y.ts === x.start), b = h && scoreOf(q, h, bwAt(log, h.ts)); const t = b && b.v <= 2.8 ? L.tierOf(b.v) : null, old = t ? L.historyOf(S.sessions, id).map(y => scoreOf(q, y, bwAt(log, y.ts))?.v || 0).filter(v => v <= 2.8) : []; return { id, g: gainOf(id, x.start), t, top: t ? L.tierOf(Math.max(b.v, ...old)).i : null }; });
  const prs = rows.filter(y => y.g?.pr).length, a = after?.all, party = up.length || prs, big = up[0] ? up[0][1] : a?.i;
  const head = up[0] ? `${up[0][0]}: ${rankName(up[0][1])}` : prs ? pl(prs, tr('neue Bestleistung'), tr('neue Bestleistungen')) : a ? rankName(a.i) : tr('Stark gemacht!');
  open(up.length ? tr('Aufgestiegen!') : tr('Training geschafft!'), `<div class="lvl">${party ? `<span class="burst" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 360 / 14}deg;background:${['#2f7df6', '#ffcf24', '#e5352b', '#2fae62'][i % 4]}"></i>`).join('')}</span>` : ''}${big == null ? '' : badge(big, 'big')}<h2>${head}</h2>${a && !up.length ? `${rankBar(a)}<p class="s num">${nextTxt(a)}</p>` : ''}</div>
    <div class="best ${kcalOf(x) ? 'four' : 'trio'} num"><div><small>${tr('Zeit')}</small><b>${durTxt(x.end - x.start)}</b></div><div><small>${tr('Arbeitssätze')}</small><b>${sets.length}</b></div><div><small>${tr('Volumen')}</small><b>${fmt(Math.round(vol))}</b><small>kg</small></div>${kcalOf(x) ? `<div><small>${tr('Verbrannt')}</small><b>${kcalTxt(x)}</b></div>` : ''}</div>
    ${up.length > 1 ? `<h3 style="padding-top:16px">${tr('Auch aufgestiegen')}</h3><div class="list">${up.slice(1).map(([n, i]) => `<div class="li">${badge(i)}<span class="grow"><b>${n}</b><small>${rankName(i)}</small></span></div>`).join('')}</div>` : ''}
    <h3 style="padding-top:16px">${tr('Deine Übungen heute')}</h3><div class="list">${rows.map(y => `<div class="li">${y.t ? badge(y.t.i) : ''}<span class="grow"><b>${esc(exName(y.id))}</b>${y.t ? `<small>${tr('Heute')} ${rankName(y.t.i)}${y.top > y.t.i ? `, ${tr('Bestwert')} ${rankName(y.top)}` : ''}</small>` : ''}${y.g ? `<small class="${y.g.pr ? 'win' : 'plus'}">${y.g.t}</small>` : ''}${y.t ? rankBar(y.t) : ''}</span></div>`).join('')}</div>
    ${log.length ? '' : `<p class="s" style="padding:12px 0 8px">${tr('Mit deinem Gewicht siehst du hier auch deine Ränge.')}</p><button class="btn wide" data-a="body">${tr('Körperdaten eintragen')}</button>`}
    ${x.items.length ? `<button class="btn wide" style="margin-top:16px" data-a="stretch" data-id="${esc(x.id)}">${tr('Noch dehnen, etwa 4 Minuten')}</button>` : ''}
    <button class="btn main wide" style="margin-top:10px" data-a="close">${tr('Fertig')}</button>`);
}

// Auffälliger Sprung, den man noch nicht bestätigt hat
const openJump = id => L.jumps(S.sessions, id).filter(j => j.ts > (S.exo[id]?.jumpOk || 0)).at(-1);

// ---------- Alte Werte korrigieren: Zeitraum wählen, dann anderes Gerät zuordnen oder umrechnen ----------
let fx = null;
// Gehört das letzte Training dazu, ist es das aktuelle Gerät: dann ziehen die Pläne mit um
const fixPlan = () => { const t = L.historyOf(S.sessions, fx.ex).map(h => h.ts); return fx.pick.length > t.length / 2 && fx.pick.includes(Math.max(...t)) && S.plans.some(p => p.days.some(d => d.items.some(i => i.ex === fx.ex))); };
function fixRange() { if (fx.rng !== 'own') fx.pick = L.historyOf(S.sessions, fx.ex).map(h => h.ts).filter(t => fx.rng === 'all' || (fx.rng === 'neu' ? t >= fx.cut : t < fx.cut)); }
function fixSheet() {
  const h = L.historyOf(S.sessions, fx.ex).reverse(), e = exById(fx.ex), top = x => Math.max(0, ...x.sets.map(s => s.w || 0)), dd = { day: 'numeric', month: 'short', year: '2-digit' };
  const hit = h.filter(x => fx.pick.includes(x.ts)), ref = hit.length ? top(hit.at(-1)) : 0;
  const kin = familyOf(fx.ex).filter(x => x.id !== fx.ex), acts = { ex: tr('War ein anderes Gerät'), half: tr('Halbieren (war für beide Seiten)'), dbl: tr('Verdoppeln (war nur eine Seite)'), lbs: tr('Pfund in kg umrechnen'), own: tr('Selbst umrechnen') };
  const f = fx.f = { half: .5, dbl: 2, lbs: .45359237, own: ref && parse(fx.own) > 0 ? parse(fx.own) / ref : 1 }[fx.act] || 1;
  const y = sheet.scrollTop, z = $('.picks')?.scrollTop || 0;
  open(tr('Alte Werte korrigieren'), `<div class="stack"><h3>${esc(e.name)}</h3><label>${tr('Welche Trainings?')}<select id="fx-rng" data-c="fx" data-k="rng">${opts({ ...(fx.cut ? { old: `${tr('Vor dem')} ${dfmt(fx.cut, dd)}`, neu: `${tr('Ab dem')} ${dfmt(fx.cut, dd)}` } : {}), all: tr('Alle'), own: tr('Einzelne auswählen') }, fx.rng)}</select></label>${fx.rng === 'own' ? `<div class="picks num">${[...h].reverse().map(x => `<label><input type="checkbox" data-c="fx" data-k="pick" value="${x.ts}" ${fx.pick.includes(x.ts) ? 'checked' : ''}><span class="grow"><b>${dfmt(x.ts, dd)}</b><small>${x.sets.map(s => `${fmt(s.w)}×${s.r}`).join(', ')}</small></span></label>`).join('')}</div>` : ''}
    <label>${tr('Was soll passieren?')}<select id="fx-act" data-c="fx" data-k="act">${opts(acts, fx.act)}</select></label>
    ${fx.act === 'ex' ? `<label>${tr('Gerät')}<select id="fx-dst" data-c="fx" data-k="dst">${opts({ new: tr('Neue Variante'), ...Object.fromEntries(kin.map(x => [x.id, x.name])) }, fx.dst)}</select></label>${fx.dst === 'new' ? `<label>${tr('Name')}<input id="fx-name" data-c="fx" data-k="name" value="${esc(fx.name)}"></label>` : ''}` : ''}
    ${fx.act === 'own' ? `<label>${tr('Aus')} ${kg(ref)} ${tr('werden, kg')}<input id="fx-own" data-c="fx" data-k="own" inputmode="decimal" value="${esc(fx.own)}"></label>` : ''}
    ${fx.act === 'ex' && fixPlan() ? `<p class="s">${tr('Auch deine Pläne wechseln zu diesem Gerät.')}</p>` : ''}<p class="note num">${pl(hit.length, tr('Training'), tr('Trainings'))}${fx.act === 'ex' || !hit.length ? '' : `, ${tr('zuletzt')} ${fmt(ref)} → ${kg(scaleW(ref, f))}`}</p>
    <button class="btn main" data-a="fixDo" ${hit.length && (fx.act !== 'own' || f !== 1) ? '' : 'disabled'}>${tr('Übernehmen')}</button></div>`);
  sheet.scrollTop = y; if ($('.picks')) $('.picks').scrollTop = z;
}
const scaleW = (w, f) => { const x = w * f, q = Math.round(x * 4) / 4; return Math.abs(x - q) < .06 ? q : Math.round(x * 100) / 100; };
function vProg() {
  if (ui.pv === 'rank') return vRank(); if (ui.pv === 'cardio') return vCardio();
  const id = progEx();
  if (!id) return `${head(tr('Fortschritt'))}<div class="in">${pvTabs()}<p>${tr('Nach deinem ersten Training siehst du hier deinen Fortschritt.')}</p><div class="row wrap" style="padding-top:16px"></div></div>`;
  const ex = exById(id), noW = ex.assist || ex.equip === 'bw' && !L.historyOf(S.sessions, id).some(h => h.sets.some(s => s.w)), met = noW ? 'reps' : ui.metric, unit = met === 'reps' ? tr('Wdh.') : unitTxt(ex, modeOf(ex));
  const fam = familyOf(id).filter(e => e.id === id || L.historyOf(S.sessions, e.id).length), from = ui.range ? Date.now() - ui.range * L.DAY : 0;
  series = (ui.cmp && fam.length > 1 ? fam : [ex]).slice(0, 3).map((e, i) => ({ e, c: `var(--s${i + 1})`, pts: L.trend(S.sessions, e.id, met).filter(p => p.ts >= from) }));
  const b = L.bests(S.sessions, id), day = { day: 'numeric', month: 'short', year: '2-digit' };
  const hist = L.historyOf(S.sessions, id), jump = openJump(id), others = [...new Set(S.sessions.flatMap(s => s.items.map(i => i.ex)))].filter(x => x !== id && exById(x) && openJump(x));
  return `${head(tr('Fortschritt'))}<div class="in">${pvTabs()}<button class="btn wide row" style="justify-content:space-between" data-a="progPick"><span>${esc(ex.name)}</span>${ic2('down')}</button>
   ${noW ? '' : `<div class="chips" style="padding-top:12px">${Object.entries(METRIC).map(([k, t]) => `<button class="chip" data-a="metric" data-k="${k}" aria-pressed="${met === k}">${t}</button>`).join('')}</div>`}
   <div class="chips">${[[90, tr('3 Monate')], [365, tr('1 Jahr')], [0, tr('Alles')]].map(([k, t]) => `<button class="chip" data-a="range" data-k="${k}" aria-pressed="${ui.range === k}">${t}</button>`).join('')}${fam.length > 1 ? `<button class="chip" data-a="cmp" aria-pressed="${ui.cmp}">${tr('Varianten vergleichen')}</button>` : ''}</div>
   <div class="plot" data-unit="${unit}"><svg id="plot" role="img" aria-label="${tr('Verlauf')} ${esc(METRIC[met])}"></svg></div><p class="tip num" id="tip"></p>
   ${series.length > 1 ? `<p class="leg">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.e.name)}</span>`).join('')}</p>` : ''}
   <div class="best num" style="margin-top:12px">${[[ex.assist ? tr('Meiste Hilfe') : tr('Schwerster Satz'), b.w && b.w.w ? kg(b.w.w) : '–', b.w && b.w.w ? `× ${b.w.r}, ${dfmt(b.w.ts, day)}` : ''], [tr('Bestes 1RM'), b.e && !noW ? kg(r1(b.e.e)) : '–', b.e && !noW ? `${fmt(b.e.w)} × ${b.e.r}, ${dfmt(b.e.ts, day)}` : ''], [tr('Meiste Wdh.'), b.r ? b.r.r : '–', b.r ? `${b.r.w ? kg(b.r.w) + ', ' : ''}${dfmt(b.r.ts, day)}` : '']].map(([t, v, s]) => `<div><small>${t}</small><b>${v}</b><small>${s}</small></div>`).join('')}</div>
   ${jump ? `<div class="note stack" style="margin-top:12px"><p>${tr('Am')} ${dfmt(jump.ts, day)} ${tr('springt das Gewicht von')} ${fmt(jump.a)} ${tr('auf')} ${kg(jump.b)}. ${tr('Anderes Gerät oder anders gezählt?')}</p><div class="row wrap"><button class="btn main" data-a="fix" data-id="${esc(id)}">${tr('Korrigieren')}</button><button class="btn" data-a="jumpOk" data-id="${esc(id)}" data-ts="${jump.ts}">${tr('Passt so')}</button></div></div>` : ''}
   <details><summary>${tr('Alle Werte')}</summary><button class="btn" style="margin-bottom:8px" data-a="fix" data-id="${esc(id)}">${tr('Alte Werte korrigieren')}</button><table class="tb"><tr><th>${tr('Datum')}</th><th>${tr('Sätze')}</th></tr>${hist.slice(0, 200).map(h => `<tr><td>${dfmt(h.ts, day)}</td><td>${h.sets.map(s => `${fmt(s.w)}×${s.r}`).join(', ')}</td></tr>`).join('')}</table></details>
   ${noW ? '' : '<details><summary>' + tr('Was ist das 1RM?') + '</summary><p class="s" style="padding-bottom:12px">' + tr('Das Gewicht, das du voraussichtlich genau einmal schaffst. Die App schätzt es aus deinen Sätzen mit höchstens 15 Wiederholungen.') + '</p></details>'}
   ${others.length ? `<section class="sec"><h2>${tr('Gewichte prüfen')}</h2><p class="s" style="margin:-4px 0 8px">${tr('Hier springt das Gewicht stark.')}</p><div class="list">${others.map(x => `<button class="li" data-a="goProg" data-id="${esc(x)}"><span class="grow"><b>${esc(exName(x))}</b></span>${(j => `<small class="num">${fmt(j.a)} → ${kg(j.b)}</small>`)(openJump(x))}</button>`).join('')}</div></section>` : ''}
   <div class="end"></div></div>`;
}
function drawPlot(hover) {
  const el = $('#plot'); if (!el) return;
  const W = el.clientWidth, H = el.clientHeight, all = series.flatMap(s => s.pts), unit = el.parentNode.dataset.unit, tip = $('#tip');
  if (!W) return; el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!all.length) { el.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">${tr('Keine Werte in diesem Zeitraum')}</text>`; tip.textContent = ''; return; }
  let lo = Math.min(...all.map(p => p.v)), hi = Math.max(...all.map(p => p.v)); const raw = Math.max(hi - lo, hi * .1, 2) / 3, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw);
  lo = Math.max(0, Math.floor(lo / st) * st); hi = Math.ceil(hi / st) * st; if (hi === lo) hi += st;
  const t0 = Math.min(...all.map(p => p.ts)), t1 = Math.max(...all.map(p => p.ts)), gl = 10 + 8 * Math.max(fmt(hi).length, fmt(lo + st).length), gr = 14, gt = 24, gb = 24;
  const X = t => t1 === t0 ? (gl + W - gr) / 2 : gl + (t - t0) / (t1 - t0) * (W - gl - gr), Y = v => gt + (hi - v) / (hi - lo) * (H - gt - gb);
  let o = ''; for (let v = lo; v <= hi + st / 9; v += st) o += `<path d="M${gl} ${Y(v)}H${W}" stroke="var(--line)"/><text x="${gl - 8}" y="${Y(v) + 4.5}" text-anchor="end">${fmt(v)}</text>`;
  const long = t1 - t0 > 300 * L.DAY, df = t => dfmt(t, long ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });
  o += t1 === t0 ? `<text x="${X(t0)}" y="${H - 5}" text-anchor="middle">${df(t0)}</text>` : `<text x="${gl}" y="${H - 5}">${df(t0)}</text><text x="${W - gr}" y="${H - 5}" text-anchor="end">${df(t1)}</text>`;
  for (const s of series) { if (!s.pts.length) continue; const z = s.pts.at(-1);
    o += `<path d="${s.pts.map((p, i) => (i ? 'L' : 'M') + X(p.ts).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(z.ts)}" cy="${Y(z.v)}" r="5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>`; }
  const mark = hover || (series.length === 1 && { s: series[0], p: series[0].pts.at(-1) });
  if (hover) o += `<path d="M${X(hover.p.ts)} ${gt}V${H - gb}" stroke="var(--mute)"/><circle cx="${X(hover.p.ts)}" cy="${Y(hover.p.v)}" r="6" fill="${hover.s.c}" stroke="var(--bg)" stroke-width="2"/>`;
  el.innerHTML = o;
  tip.textContent = mark ? `${dfmt(mark.p.ts, { day: 'numeric', month: 'short', year: 'numeric' })}: ${fmt((ui.pv === 'cardio' ? d1 : r1)(mark.p.v))} ${unit}${series.length > 1 ? `, ${mark.s.e.name}` : ''}` : tr('Tippe auf eine Linie');
  el.onpointermove = el.onpointerdown = e => { const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 1e9;
    for (const s of series) for (const p of s.pts) { const d = Math.abs(X(p.ts) - x) + Math.abs(Y(p.v) - y) * .15; if (d < bd) { bd = d; best = { s, p }; } } if (best) drawPlot(best); };
  el.onpointerleave = () => drawPlot();
}
const rs = new ResizeObserver(() => drawPlot());

// ---------- Profil und Einstellungen ----------
const REST = [45, 60, 75, 90, 120, 150, 180, 240];
function vProfile() {
  const u = Cloud.user(), st = Cloud.state(), last = done()[0];
  const acc = u ? `<div class="acc"><span class="ava">${esc((u.displayName || u.email || '?')[0].toUpperCase())}</span><div class="grow"><b>${esc(u.displayName || u.email)}</b><small id="syn">${st === 'sync' ? tr('Wird abgeglichen') : Store.why() ? tr('Noch nicht abgeglichen, wird wiederholt') : tr('Abgeglichen')}</small></div><button class="btn" data-a="logout">${tr('Abmelden')}</button></div>`
    : Cloud.pending() ? `<p class="note">${st === 'offline' ? tr('Keine Verbindung. Du kannst normal trainieren.') : tr('Dein Konto wird verbunden.')}</p>`
    : Cloud.available() ? `<p style="padding-bottom:12px">${tr('Mit einem Konto hast du deine Trainings auf allen Geräten.')}</p><button class="btn main" data-a="login">${tr('Anmelden oder registrieren')}</button>`
    : `<p class="note">${Store.status()}</p>`;
  // Technisches und Seltenes: eingeklappt, damit es im Alltag nicht stört
  const more = `<details class="sec" ${ui.more ? 'open' : ''}><summary data-a="more">${tr('Details')}</summary><div class="stack">${u ? `<table class="tb num"><tr><th>${tr('Auf diesem Gerät')}</th><td>${pl(done().length, tr('Training'), tr('Trainings'))}</td></tr><tr><th>${tr('Im Konto')}</th><td>${pl(Store.remote(), tr('Training'), tr('Trainings'))}</td></tr>${last ? `<tr><th>${tr('Letztes Training')}</th><td>${dfmt(last.start, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td></tr>` : ''}<tr><th>${tr('Letzter Abgleich')}</th><td>${Store.last()}</td></tr><tr><th>${tr('Konto')}</th><td style="overflow-wrap:anywhere">${esc(u.email || '')}<br>${esc(u.uid.slice(0, 6))}</td></tr>${Store.why() ? `<tr><th>${tr('Fehler')}</th><td style="overflow-wrap:anywhere">${esc(Store.why())}</td></tr>` : ''}<tr><th>${tr('Version')}</th><td>${VERSION}</td></tr></table><div class="row wrap"><button class="btn" data-a="syncNow">${tr('Jetzt abgleichen')}</button><button class="btn bad" data-a="delAcc">${tr('Konto löschen')}</button></div>` : `<p class="s">${tr('Version')} ${VERSION}</p>`}</div></details>`;
  return `<header class="top in"><h1>${tr('Profil')}</h1><button class="btn main" data-a="profileEnd">${tr('Fertig')}</button></header><div class="in">
    <section class="sec" style="padding-top:0"><h2>${tr('Konto')}</h2>${acc}</section>
    ${lookSec()}
    <section class="sec"><h2>${tr('Training')}</h2><div class="stack">
      <div><label style="padding-bottom:6px">${tr('Scheiben in meinem Gym, kg')}</label><div class="row wrap" style="gap:8px">${[25, 20, 15, 10, 5, 2.5, 1.25].map(p => `<button class="chip num" data-a="disc" data-p="${p}" aria-pressed="${S.disc.includes(p)}"><i class="dot" style="background:${PL[p][0]}"></i>${fmt(p)}</button>`).join('')}</div></div>
      <label>${tr('Gewicht bei Geräten mit Scheiben')}<select id="set-side" data-c="set" data-k="sideDef">${opts({ auto: tr('Je nach Übung'), side: tr('Pro Seite'), total: tr('Gesamt') }, S.sideDef)}</select></label>
      <label>${tr('Pause bei neuen Übungen')}<select id="set-rest" data-c="set" data-k="restDef">${opts(Object.fromEntries(REST.map(x => ['s' + x, mmss(x) + ' min'])), 's' + S.restDef)}</select></label>
      <label class="row" style="color:var(--ink);font-size:16px"><input id="snd" data-c="sound" type="checkbox" ${S.sound ? 'checked' : ''} style="width:24px;min-height:24px;margin:0"><span class="grow">${tr('Ton nach der Pause (App offen)')}</span></label>
      <label class="row" style="color:var(--ink);font-size:16px"><input data-c="warmTip" type="checkbox" ${S.warmTip !== false ? 'checked' : ''} style="width:24px;min-height:24px;margin:0"><span class="grow">${tr('Aufwärmen vor dem Training vorschlagen')}</span></label></div></section>
    <section class="sec"><h2>${tr('Körper')}</h2><div class="row"><span class="grow">${bwNow() ? `<b class="num">${kg(bwNow())}</b>` : `<span class="s">${tr('Für deine Ränge im Fortschritt')}</span>`}</span><button class="btn" data-a="body">${bwNow() ? tr('Ändern') : tr('Eintragen')}</button></div></section>
    <section class="sec"><h2>${tr('Sprache')}</h2><div class="grid2"><label>App<select id="set-lang" data-c="lang" data-k="lang">${opts({ de: 'Deutsch', en: 'English' }, LANG)}</select></label><label>${tr('Übungsnamen')}<select id="set-exlang" data-c="lang" data-k="exLang">${opts({ de: 'Deutsch', en: 'English' }, EXLANG)}</select></label></div></section>
    <section class="sec"><h2>${tr('Daten')}</h2><button class="btn" data-a="data">${tr('Import und Backup')}</button></section>
    <section class="sec"><h2>${tr('Neuigkeiten')}</h2><button class="btn" data-a="news">${tr('Was ist neu?')}</button></section>
    ${more}<div class="end"></div></div>`;
}
let authMode = 'in';
function loginSheet(msg = '', mail = $('#a-mail')?.value || '') {
  const up = authMode === 'up';
  open(up ? tr('Konto erstellen') : tr('Anmelden'), `<div class="stack"><button class="btn wide" id="a-g" data-a="google" disabled>${tr('Mit Google fortfahren')}</button><p class="or"><span>${tr('oder mit E-Mail')}</span></p>
    <form data-f="auth" class="stack"><label>${tr('E-Mail')}<input id="a-mail" name="email" type="email" autocomplete="username" required value="${esc(mail)}"></label><label>${tr('Passwort')}<input id="a-pw" name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required></label>
    <p class="err" id="a-err" role="alert">${esc(msg)}</p><button class="btn main" id="a-go">${up ? tr('Konto erstellen') : tr('Anmelden')}</button></form>
    <div class="row wrap"><button class="lnk" data-a="authMode" data-m="${up ? 'in' : 'up'}">${up ? tr('Ich habe schon ein Konto') : tr('Neues Konto erstellen')}</button>${up ? '' : '<button class="lnk" data-a="resetPw">' + tr('Passwort vergessen') + '</button>'}</div>
    ${up ? '<p class="s">' + tr('E-Mail-Adresse, Trainings und freiwillige Körperdaten werden bei Google Firebase gespeichert. Auch der Betreiber der App könnte sie technisch einsehen. Löschen geht jederzeit im Profil.') + '</p>' : ''}</div>`);
  Cloud.load().then(() => { const b = $('#a-g'); if (b) b.disabled = false; }, e => { const x = $('#a-err'); if (x) x.textContent = Cloud.message(e); });
}
async function auth(fn) {
  const err = $('#a-err'), btns = sheet.querySelectorAll('.btn'); if (err) err.textContent = ''; btns.forEach(b => { b.disabled = true; });
  try { await fn(); close(); toast(tr('Angemeldet')); } catch (e) { const x = $('#a-err'); if (x) x.textContent = Cloud.message(e); btns.forEach(b => { b.disabled = false; }); }
}
Cloud.onChange(data => { if (data) S = Store.get(); const a = document.activeElement; if (data || ui.tab === 'profile') { if (!data || !a?.matches?.('input,select,textarea') || sheet.contains(a)) render(true); } });

// ---------- Darstellen ----------
const sheet = $('#sheet'), page = document.scrollingElement; // die Seite selbst scrollt, nicht ein Bereich darin (sonst Unschärfe am iPhone)
const TABS = { train: tr('Training'), ex: tr('Übungen'), plans: tr('Pläne'), prog: tr('Fortschritt') };
// ---------- Bewegung: nur Verschieben und Überblenden, das rechnet die Grafikeinheit und ruckelt nicht ----------
const EASE = 'cubic-bezier(.2,.8,.25,1)';
function enter(els, dx = 0, dy = 8) { if (calm()) return; for (const e of els) e.animate([{ opacity: 0, transform: `translate(${dx}px,${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE }); }
// Größe und Lage ändern sich: alte Lage merken, neu zeichnen, von alt nach neu gleiten lassen
function glide(list, change) {
  const old = list().map(e => e.getBoundingClientRect()); change(); if (calm()) return;
  list().forEach((e, i) => { const a = old[i], b = e.getBoundingClientRect(); if (!a || !b.width || !b.height || !a.width || Math.abs(a.top - b.top) + Math.abs(a.left - b.left) + Math.abs(a.height - b.height) < 1) return; e.style.transformOrigin = '0 0';
    e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${e.matches('.pic') ? a.width / b.width : 1},${e.matches('.pic') ? a.height / b.height : 1})` }, { transform: 'none' }], { duration: 340, easing: EASE }); });
}
let lastTab = null;

// ---------- Leiste unten: Glaslinse liegt auf dem Reiter und folgt dem Daumen ----------
const nav = $('#nav'), tabKeys = Object.keys(TABS), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
nav.innerHTML = `<i class="lens"></i>` + Object.entries(TABS).map(([k, t]) => `<button data-a="tab" data-k="${k}">${ic(k)}${t}</button>`).join('');
function paintNav(t) {
  const now = tabKeys.indexOf(ui.tab === 'cal' ? 'train' : ui.tab), at = t == null ? now : Math.max(0, Math.min(3, Math.round(t))); nav.classList.toggle('none', at < 0);
  if (at >= 0) nav.style.setProperty('--t', t ?? now);
  nav.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === at); b.style.scale = t == null ? '' : 1 + .18 * Math.max(0, 1 - Math.abs(i - t));  if (i === now) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
let swipe = null, noClick = 0;
const under = x => { const b = nav.getBoundingClientRect(); return Math.max(-.3, Math.min(3.3, (x - b.left - 5) / ((b.width - 10) / 4) - .5)); };
// Die Linse liegt genau unter dem Daumen, ohne Einrasten; nur ganz am Anfang gleitet sie kurz zu ihm hin
function follow(now) {
  const w = swipe; if (!w?.on) return; w.t0 ??= now; const k = Math.min(1, (now - w.t0) / 110);
  w.t = k < 1 ? w.from + (under(w.now) - w.from) * (1 - (1 - k) ** 3) : under(w.now); paintNav(w.t); requestAnimationFrame(follow);
}
const grab = () => { const w = swipe; if (!w || w.on) return; w.on = true; w.from = w.t = Math.max(0, +getComputedStyle(nav).getPropertyValue('--t') || 0); nav.classList.add('grab'); try { nav.setPointerCapture(w.id); } catch {} requestAnimationFrame(follow); };
nav.addEventListener('pointerdown', e => { if (e.button || swipe) return; swipe = { id: e.pointerId, x: e.clientX, now: e.clientX, hold: setTimeout(grab, 130) }; });
nav.addEventListener('pointermove', e => { if (swipe?.id !== e.pointerId) return; swipe.now = e.clientX; if (Math.abs(e.clientX - swipe.x) > 4) grab(); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => {
  if (swipe?.id !== e.pointerId) return; const w = swipe; swipe = null; clearTimeout(w.hold); nav.classList.remove('grab'); if (!w.on) return;
  noClick = performance.now() + 80; const k = tabKeys[Math.max(0, Math.min(3, Math.round(under(w.now))))]; if (n === 'pointerup' && k !== ui.tab) A.tab({ k }); else paintNav();
});

// ---------- Zwischen den Trainingstagen wischen ----------
const dayEls = () => [...document.querySelectorAll('.days>[data-day]')], dayNow = () => dayEls().find(x => !x.inert)?.dataset.day;
function setDay(id) {
  ui.day = id; dayEls().forEach(x => { x.inert = x.dataset.day !== id; }); $('.save.stick').dataset.id = id;
  $('#days').querySelectorAll('.chip').forEach(c => { const on = c.dataset.id === id, p = c.parentNode; c.setAttribute('aria-pressed', on); if (on) p.scrollTo({ left: c.offsetLeft - p.offsetLeft - (p.clientWidth - c.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' }); });
}
// Liste gleitet hinaus, die neue herein. dx: wie weit der Finger sie schon gezogen hat
function slideDay(id, dx = 0) {
  const els = dayEls(), a = els.find(x => !x.inert), b = els.find(x => x.dataset.day === id); if (!a || !b) return; els.forEach(x => { x.getAnimations().forEach(n => n.cancel()); x.style.transform = ''; x.classList.remove('peek'); });
  const w = a.offsetWidth + 32, o = { duration: calm() ? 0 : 260, easing: 'cubic-bezier(.2,.8,.3,1)' };
  if (a === b) { if (dx) a.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], o); return; }
  const k = els.indexOf(b) > els.indexOf(a) ? 1 : -1; setDay(id); a.classList.add('peek');
  a.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${-k * w}px)` }], o).onfinish = () => a.classList.remove('peek'); b.animate([{ transform: `translateX(${k * w + dx}px)` }, { transform: 'none' }], o);
}
let pan = null;
document.addEventListener('pointerdown', e => { if (pan) { pan.no = true; return; } if (!e.button && e.target.closest('.days')) pan = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), els: dayEls() }; });
document.addEventListener('pointermove', e => {
  const p = pan; if (!p || p.id !== e.pointerId || p.no || drag) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (!p.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { p.no = true; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return; p.on = true; p.i = p.els.findIndex(x => !x.inert); p.w = p.els[p.i].offsetWidth + 32; p.x0 = Math.sign(dx) * 12; }
  const d = dx - p.x0, k = d < 0 ? 1 : -1, nb = p.els[p.i + k]; p.dx = nb ? d : d * .25;
  p.els.forEach((x, i) => { x.classList.toggle('peek', x === nb); x.style.transform = i === p.i ? `translateX(${p.dx}px)` : x === nb ? `translateX(${k * p.w + p.dx}px)` : ''; });
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => {
  const p = pan; if (p?.id !== e.pointerId) return; pan = null; if (!p.on) return; noClick = performance.now() + 80;
  const k = p.dx < 0 ? 1 : -1, nb = p.els[p.i + k], fast = Math.abs(p.dx) > 24 && performance.now() - p.t < 260, go = n === 'pointerup' && nb && (fast || Math.abs(p.dx) > p.w * .3);
  if (p.els[p.i].isConnected) slideDay((go ? nb : p.els[p.i]).dataset.day, p.dx);
});

// Touchpad: waagrecht scrollen blättert ebenfalls
let wheelT = 0;
document.addEventListener('wheel', e => { if (!e.target.closest('.days') || Math.abs(e.deltaX) < 12 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; const now = performance.now(), fresh = now - wheelT > 180; wheelT = now; if (!fresh) return; const l = dayEls(), n = l[l.findIndex(x => !x.inert) + Math.sign(e.deltaX)]; if (n) slideDay(n.dataset.day); }, { passive: true });

// ---------- Neuigkeiten nach einem Update (news.js) ----------
// Nach z kommt aa, ab, ac. 27.1.2za war ein Ausrutscher und zählt als aa.
const SEEN = 'workout.seen', verNum = v => { const [, y, m, d, l] = /^(\d+)\.(\d+)\.(\d+)([a-z]*)/.exec(v.replace('27.1.2za', '27.1.2aa')) || [0, 0, 0, 0, '']; return ((y * 100 + +m) * 100 + +d) * 1000 + [...l].reduce((x, c) => x * 26 + c.charCodeAt(0) - 96, 0); };
const newsHtml = l => l.map((n, i) => `<div class="news">${l.length > 1 ? `<h3>${i ? '' : tr('Neu') + ', '}${dfmt(new Date(n.d + 'T12:00'), { day: 'numeric', month: 'long' })}</h3>` : ''}<ul>${n[LANG === 'en' ? 'en' : 'de'].map(([t, x]) => `<li><b>${esc(t)}</b>${esc(x)}</li>`).join('')}</ul></div>`).join('');
function showNews() {
  if (S.cur || sheet.open) return; let seen = null; try { seen = localStorage.getItem(SEEN); localStorage.setItem(SEEN, VERSION); } catch { return; }
  if (seen === VERSION || !seen && !S.sessions.length && !S.plans.length) return;
  const l = seen ? NEWS.filter(n => verNum(n.v) > verNum(seen)) : NEWS.slice(0, 1); if (!l.length) return;
  open(tr('Das ist neu'), `${newsHtml(l.slice(0, 4))}<button class="btn main wide" style="margin-top:8px" data-a="close">${tr('Alles klar')}</button>`);
}

// ---------- Sortieren: halten, anheben, ziehen ----------
// Behälter mit data-sort, Kinder mit data-i. Waagrecht bei .chips, sonst senkrecht.
const listOf = c => ({ day: () => plan()?.days.find(x => x.id === c.dataset.day)?.items, plan: () => eP()?.days[c.dataset.d]?.items, days: () => eP()?.days, work: () => S.cur?.items })[c.dataset.sort]();
const idOf = x => x && (x.ex || x.id);
let press = null, drag = null;
function lift() {
  const { el, x, y, id } = press, box = el.parentNode, across = box.classList.contains('chips'), els = [...box.children].filter(c => c.dataset.i), list = listOf(box); press = null; if (els.length < 2 || !list) return;
  const sc = across ? box : page, off = across ? box.scrollLeft : page.scrollTop, pos = els.map(c => { const b = c.getBoundingClientRect(); return across ? { a: b.left + off, z: b.right + off } : { a: b.top + off, z: b.bottom + off }; });
  if (document.activeElement?.matches('input')) document.activeElement.blur();
  const from = els.indexOf(el); drag = { el, els, box, across, sc, pos, from, to: from, id, p0: (across ? x : y) + off, p: across ? x : y, key: idOf(list[el.dataset.i]), gap: pos[1].a - pos[0].z };
  box.classList.add('sorting'); el.classList.add('lift'); document.body.classList.add('dragging'); requestAnimationFrame(autoscroll);
}
function moveDrag() {
  const g = drag, { pos, from } = g, off = g.across ? g.sc.scrollLeft : g.sc.scrollTop, size = pos[from].z - pos[from].a, axis = g.across ? 'X' : 'Y';
  const d = Math.max(pos[0].a - pos[from].a - 14, Math.min(pos.at(-1).z - pos[from].z + 14, g.p + off - g.p0)), mid = (pos[from].a + pos[from].z) / 2 + d; g.to = from;
  pos.forEach((q, i) => { const c = (q.a + q.z) / 2; if (i < from && mid < c + Math.min(size, q.z - q.a) / 2) g.to = Math.min(g.to, i); if (i > from && mid > c - Math.min(size, q.z - q.a) / 2) g.to = i; });
  g.el.style.transform = `translate${axis}(${d}px) scale(${g.across ? 1.1 : 1.035})`;
  g.els.forEach((c, i) => { if (i !== from) c.style.transform = i > from && i <= g.to ? `translate${axis}(${-size - g.gap}px)` : i < from && i >= g.to ? `translate${axis}(${size + g.gap}px)` : ''; });
}
function autoscroll() {
  if (!drag || drag.end) return; const g = drag, b = g.across ? g.box.getBoundingClientRect() : { left: 0, right: innerHeight - $('#foot').offsetHeight }, lo = b.left + (g.across ? 44 : 90) - g.p, hi = g.p - b.right + (g.across ? 44 : 70), v = lo > 0 ? -lo : hi > 0 ? hi : 0;
  if (v) g.sc.scrollBy({ [g.across ? 'left' : 'top']: Math.max(-14, Math.min(14, v / 5)), behavior: 'instant' });
  moveDrag(); requestAnimationFrame(autoscroll);
}
function drop(ok) {
  const g = drag; if (!g || g.end) return; g.end = true; noClick = performance.now() + 80; if (!ok) g.to = g.from;
  const { pos, from, to } = g, d = to > from ? pos[to].z - pos[from].z : pos[to].a - pos[from].a;
  if (to === from) g.els.forEach((c, i) => { if (i !== from) c.style.transform = ''; });
  g.el.classList.add('settle'); g.el.style.transform = `translate${g.across ? 'X' : 'Y'}(${d}px)`;
  setTimeout(() => {
    const list = g.box.isConnected && listOf(g.box), a = +g.els[from].dataset.i, z = +g.els[to].dataset.i; drag = null; document.body.classList.remove('dragging'); g.box.classList.remove('sorting');
    const same = a === z || !list || idOf(list[a]) !== g.key; // inzwischen auf einem anderen Gerät geändert: nichts tun
    if (!same) { const cur = g.box.dataset.sort === 'work' && list[S.cur.i]; list.splice(z, 0, list.splice(a, 1)[0]); if (cur) S.cur.i = list.indexOf(cur); Store.save(); }
    const sl = g.box.scrollLeft; if (!same || g.later) { render(true); if (g.across) { const n = $(`[data-sort=${g.box.dataset.sort}]`); if (n) n.scrollLeft = sl; } }
    else { g.el.classList.remove('lift', 'settle'); g.els.forEach(c => { c.style.transform = ''; }); }
  }, calm() ? 0 : 220);
}
document.addEventListener('pointerdown', e => {
  if (press || drag) { clearTimeout(press?.t); press = null; if (drag) drop(false); return; }
  const el = e.target.closest('[data-sort]>[data-i]'); if (!el || e.button || e.target.closest('input')) return;
  press = { el, x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === 'mouse' }; press.t = setTimeout(lift, 270);
});
document.addEventListener('pointermove', e => {
  if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (press.mouse ? 5 : 9)) { clearTimeout(press.t); if (press.mouse && !(press.el.closest('.days') && Math.abs(e.clientX - press.x) > Math.abs(e.clientY - press.y))) lift(); else press = null; }
  if (drag && !drag.end && drag.id === e.pointerId) { drag.p = drag.across ? e.clientX : e.clientY; moveDrag(); }
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => { if (press?.id === e.pointerId) { clearTimeout(press.t); press = null; } if (drag?.id === e.pointerId) drop(n === 'pointerup'); });
document.addEventListener('touchmove', e => { if (drag || swipe?.on || pan?.on) e.preventDefault(); }, { passive: false });
for (const n of ['contextmenu', 'dragstart']) document.addEventListener(n, e => { if (drag || press || e.target.closest?.('[data-sort]') && !e.target.closest('input')) e.preventDefault(); });
document.addEventListener('click', e => { if (performance.now() < noClick) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drag) drop(false); });

function render(keep) {
  if (drag) { drag.later = true; return; } if (picking) { if (ui.tab === 'profile') { picking.later = true; return; } picking = null; } if (pan?.on) pan = null; // erst loslassen, dann neu zeichnen
  look();
  // Sprache auf einem anderen Gerät geändert: einmal neu laden, aber nie mitten in einer Eingabe
  if (!S.cur && !sheet.open && langs().join() !== [LANG, EXLANG].join()) { location.reload(); return; }
  const m = $('#main'), y = page.scrollTop;
  m.innerHTML = ui.tab === 'train' ? (S.cur ? vWork() : vHome()) : ui.tab === 'ex' ? vEx() : ui.tab === 'plans' ? vPlans() : ui.tab === 'profile' ? vProfile() : ui.tab === 'cal' ? vCal() : vProg();
  document.body.classList.toggle('violet', ui.tab === 'train' || ui.tab === 'prog' && ui.pv === 'rank'); // Farbe des oberen Rands
  page.scrollTop = keep ? y : 0;
  const lv = $('#live'); lv.hidden = !S.cur || ui.tab === 'train'; if (S.cur) lv.innerHTML = `<span class="grow"><small>${tr('Training läuft')}</small><b>${esc(S.cur.name)}</b></span><span>${tr('Zurück zum Training')}</span>`;
  paintNav();
  if (!keep) { const o = ['train', 'ex', 'plans', 'prog', 'profile'], a = o.indexOf(lastTab), b = o.indexOf(ui.tab), k = lastTab && a >= 0 && b >= 0 ? Math.sign(b - a) : 0; if (lastTab) enter([...m.querySelectorAll(':scope .in')].flatMap(x => x.querySelector('.stickrow') ? [...x.children].filter(y => !y.matches('.stickrow')) : [x]), k * 22, k ? 0 : 8); } lastTab = ui.tab;
  if (ui.tab === 'prog') { rs.disconnect(); if ($('#plot')) rs.observe($('#plot')); drawPlot(); }
  const c = $('#exs [aria-current]'); if (c) c.parentNode.scrollLeft = !S.cur?.i && S.cur?.cardio?.some(x => x.first && !x.done) ? 0 : c.offsetLeft - c.parentNode.offsetLeft - 16;
  tick(); wake();
}
function open(title, body) {
  sheet.innerHTML = `<div class="sh"><h2>${esc(title)}</h2>${ib('x', 'close', tr('Schließen'))}</div><div class="sb">${body}</div>`;
  if (!sheet.open) sheet.showModal(); sheet.querySelector('.sb').scrollTop = 0;
}
let sheetH = 0;
const close = () => { if (sheet.open) { sheetH = sheet.offsetHeight; sheet.close(); } };
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
let tt = 0, undoFn = null;
function toast(msg, undo) {
  const t = $('#toast'); undoFn = undo || null; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">' + tr('Rückgängig') + '</button>' : ''}`; t.hidden = false;
  (sheet.open ? sheet : document.body).append(t); clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3200);
}
sheet.addEventListener('close', () => document.body.append($('#toast')));
// Blatt gleitet beim Schließen hinaus: eine Kopie ohne Kennungen übernimmt das, damit sofort weitergearbeitet werden kann
sheet.addEventListener('close', () => {
  if (calm() || sheet.open || !sheet.firstChild) return; const g = document.createElement('div'); g.className = 'ghost'; g.inert = true; g.innerHTML = sheet.innerHTML; g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); const mv = sheet.querySelectorAll('canvas'); g.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(mv[i], 0, 0)); g.querySelectorAll('[data-a],[data-c]').forEach(x => { delete x.dataset.a; delete x.dataset.c; }); sheet.innerHTML = '';
  g.style.height = (sheetH || innerHeight * .6) + 'px'; document.body.append(g); g.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 230, easing: 'cubic-bezier(.4,0,.9,.6)' }).onfinish = () => g.remove();
});
function undoable(msg, fn) { const snap = JSON.stringify(S); fn(); Store.save('all'); render(true); toast(msg, () => { Store.replace(JSON.parse(snap)); S = Store.get(); render(true); }); }

// ---------- Pausentimer ----------
let ac = null;
function beep() {
  if (!ac || !S.sound) return;
  [0, .22, .44].forEach((d, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d; o.frequency.value = i === 2 ? 1320 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2); });
}
document.addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} });
function tick() {
  const el = $('#rest'), R = S.rest, now = Date.now();
  if (S.cur && $('#clock')) { const m = Math.floor((now - S.cur.start) / 6e4); $('#clock').textContent = m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; }
  if (!R || !S.cur) { el.hidden = true; return; }
  const left = Math.ceil((R.until - now) / 1000), over = left <= 0;
  if (over && !R.rang) { R.rang = true; if (left > -3) beep(); Store.save(); }
  if (left < -600) { S.rest = null; Store.save(); el.hidden = true; return; }
  if (el.hidden || el.dataset.o !== String(over)) {
    el.hidden = false; el.dataset.o = over; el.classList.toggle('over', over);
    el.innerHTML = `<div class="fill"></div><div class="row"><strong role="timer"></strong><span class="grow" style="padding-left:8px;font-weight:600">${over ? tr('Pause vorbei') : tr('Pause')}</span>${over ? '' : '<button data-a="restAdj" data-d="-15">−15</button><button data-a="restAdj" data-d="15">+15</button>'}<button data-a="restEnd">${over ? tr('Ausblenden') : tr('Überspringen')}</button></div>`;
  }
  el.querySelector('strong').textContent = over ? '+' + mmss(-left) : mmss(left);
  el.querySelector('.fill').style.width = Math.max(0, Math.min(100, (R.until - now) / R.total / 10)) + '%';
}
setInterval(tick, 250);
let lock = null, asking = false;
async function wake() {
  const want = !!S.cur && document.visibilityState === 'visible';
  if (!want) { lock?.release?.().catch(() => {}); lock = null; return; }
  if (lock || asking || !navigator.wakeLock) return; asking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {} asking = false;
}
document.addEventListener('visibilitychange', () => { wake(); tick(); });

// ---------- Auswahl und Formulare ----------
let pickCb = null, formCb = null;
function setMus(m, cb) {
  const h = $('#body').offsetHeight, rows = () => { const b = $('#body'), l = []; for (let e = b.nextElementSibling; e; e = e.nextElementSibling) l.push(e); return [...b.querySelectorAll('.pic'), ...l]; };
  ui.mus = m; ui.q = ''; $('#q').value = '';
  glide(rows, () => {
    $('#body').outerHTML = bodyPick(cb); $('#exlist').innerHTML = exRows(cb);
    document.querySelectorAll('[data-a=mus]').forEach(c => { const on = c.dataset.m === m; c.setAttribute('aria-pressed', on); if (on) { const p = c.parentNode; p.scrollTo({ left: c.offsetLeft - p.offsetLeft - 16, behavior: calm() ? 'auto' : 'smooth' }); } });
  });
  const b = $('#body'); if (!calm() && h && h !== b.offsetHeight) b.firstChild.animate([{ transform: `scaleY(${h / b.offsetHeight})` }, { transform: 'none' }], { duration: 340, easing: EASE });
  enter([...$('#exlist').children].slice(0, 12), 0, 0);
}
function pick(title, cb, before = '', mus = '') { pickCb = cb; ui.q = ''; ui.mus = mus; ui.kind = ''; ui.all = false; open(title, before + exFilter('picked')); }
function exForm(e, cb) {
  formCb = { e, cb };
  const lib = LIB.has(e.id), bases = allEx().filter(x => !x.base && x.id !== e.id).sort((a, b) => a.name.localeCompare(b.name, 'de')), hasKids = e.id && allEx().some(x => x.base === e.id);
  open(e.id ? tr('Übung bearbeiten') : e.base ? tr('Variante anlegen') : tr('Übung anlegen'), `<div class="stack"><label>${tr('Name')}<input id="f-name" value="${esc(e.name || '')}" placeholder="${lib ? esc(libName(e.id)) : e.base ? esc(exName(e.base)) + tr(', Gerät im Hotel') : tr('z. B. Latzug Maschine Technogym')}" autocomplete="off"></label>
    ${lib ? '' : `${hasKids ? '' : `<label>${tr('Variante von')}<select id="f-base"><option value="">${tr('Eigenständige Übung')}</option>${bases.map(b => `<option value="${esc(b.id)}"${b.id === e.base ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>`}
    <div class="grid2"><label>${tr('Hauptmuskel')}<select id="f-muscle">${opts(Object.fromEntries(MUSCLES.map(m => [m, tr(m)])), e.muscle || 'Brust')}</select></label><label>${tr('Gerät')}<select id="f-equip" data-c="feq">${opts(EQUIP, e.equip || 'mc')}</select></label></div>`}
    <details ${e.id ? 'open' : ''}><summary>${tr('Weitere Einstellungen')}</summary><div class="stack"><div class="grid2" data-eq="mc cb"><label>${tr('Kleinstes Gewicht, kg')}<input id="f-min" inputmode="decimal" value="${fmt(e.min)}"></label><label>${tr('Größtes Gewicht, kg')}<input id="f-max" inputmode="decimal" value="${fmt(e.max)}"></label></div>
    <div class="grid2"><label>${tr('Gewichtsschritt, kg')}<input id="f-step" inputmode="decimal" value="${fmt(e.step ?? 2.5)}"></label><label data-eq="bb pl ot">${tr('Leere Stange, kg')}<input id="f-bar" inputmode="decimal" value="${fmt(e.bar ?? 20)}"></label></div>
    ${lib && (e.equip === 'bb' || e.equip === 'bw') ? '' : `<label>${tr('Importierte Gewichte gelten')}<select id="f-side">${opts({ '': tr('Üblich fürs Gerät'), side: tr('Pro Seite oder je Hantel'), total: tr('Gesamt') }, e.side == null ? (lib && two(e) ? (sideOf(e) ? 'side' : 'total') : '') : e.side ? 'side' : 'total')}</select></label>`}
    <label>${tr('Steigerung')}<select id="f-rule">${opts(RULES, e.rule || 'double')}</select></label></div></details>
    <button class="btn main" data-a="exSave">${tr('Speichern')}</button></div>`);
  eqFields(e.equip || 'mc');
}
const eqFields = q => sheet.querySelectorAll('[data-eq]').forEach(x => { x.hidden = !x.dataset.eq.split(' ').includes(q); });
function swapTo(id) {
  const it = curItem(), n = mkItem(id, it.sch), kept = it.sets.filter(s => s.done);
  if (kept.length) { it.sets = kept; S.cur.items.splice(S.cur.i + 1, 0, n); S.cur.i++; n.from = it.ex; }
  else { n.from = it.from || it.ex; S.cur.items[S.cur.i] = n; }
  S.cur.k = 0; close(); Store.save(); render(true);
}
const setPr = (ex, s) => { if (exById(ex)?.assist) return 0; const b = L.bests(S.sessions, ex), e = L.e1rm(s.w, s.r), old = b.e?.e || 0, today = Math.max(0, ...curItem().sets.filter(x => x.done && x !== s && x.t !== 'w').map(x => L.e1rm(x.w, x.r))); return old && e > old + .01 && e > today + .01 ? e : 0; };
function advance() {
  const c = S.cur; let k = curItem().sets.findIndex(s => !s.done);
  if (k < 0) { const o = c.items.map((_, i) => (c.i + 1 + i) % c.items.length).find(i => !itemDone(c.items[i])); if (o != null) { c.i = o; k = c.items[o].sets.findIndex(s => !s.done); } else k = curItem().sets.length - 1; }
  c.k = k;
}

// ---------- Aktionen ----------
const A = {
  tab(d) { ui.tab = d.k; ui.q = ''; ui.mus = ''; ui.kind = ''; ui.all = false; if (d.k !== 'plans') ui.editPlan = null; render(); },
  profile() { ui.back = ui.tab; ui.tab = 'profile'; render(); }, profileEnd() { ui.tab = TABS[ui.back] ? ui.back : 'train'; render(); },
  disc(d) { const p = +d.p; if (S.disc.includes(p)) { if (S.disc.length > 1) S.disc = S.disc.filter(x => x !== p); } else S.disc = [...S.disc, p].sort((a, b) => b - a); Store.save(); render(true); },
  login() { authMode = 'in'; loginSheet(); }, authMode(d) { authMode = d.m; loginSheet(); }, google() { auth(Cloud.google); },
  async resetPw() {
    const m = $('#a-mail').value.trim(), x = $('#a-err'); if (!m) { x.textContent = tr('Trage zuerst deine E-Mail-Adresse ein.'); return $('#a-mail').focus(); }
    try { await Cloud.reset(m); x.textContent = tr('Wenn es ein Konto mit dieser Adresse gibt, kommt gleich eine E-Mail zum Zurücksetzen.'); } catch (e) { x.textContent = Cloud.message(e); }
  },
  async syncNow() { toast(await Store.sync() ? tr('Abgeglichen') : tr('Der Abgleich klappt gerade nicht.')); if (ui.tab === 'profile') render(true); },
  async logout(d) {
    if (d.force !== '1' && !await Store.flush()) return open(tr('Noch nicht alles gesichert'), '<div class="stack"><p>' + tr('Ein Teil deiner Daten ist noch nicht im Konto und ginge beim Abmelden verloren.') + '</p><button class="btn main" data-a="close">' + tr('Angemeldet bleiben') + '</button><button class="btn bad" data-a="logout" data-force="1">' + tr('Trotzdem abmelden') + '</button></div>');
    if (await Cloud.signOut(d.force === '1')) { S = Store.get(); close(); ui.tab = 'train'; render(); toast(tr('Abgemeldet')); }
  },
  delAcc() { open(tr('Konto löschen'), '<div class="stack"><p>' + tr('Dein Konto und alle Daten darin werden gelöscht. Nur auf diesem Gerät bleiben deine Trainings sicher erhalten.') + '</p><p class="err" id="a-err" role="alert"></p><button class="btn" data-a="close">' + tr('Abbrechen') + '</button><button class="btn bad" data-a="delAccYes">' + tr('Konto endgültig löschen') + '</button></div>'); },
  async delAccYes(d, el) { el.disabled = true; try { await Cloud.remove(); S = Store.get(); close(); render(); toast(tr('Konto gelöscht')); } catch (e) { el.disabled = false; $('#a-err').textContent = Cloud.message(e); } },
  more(d, el) { ui.more = !el.parentNode.open; }, reload() { location.reload(); }, close, undo() { const f = undoFn; $('#toast').hidden = true; f?.(); },
  // Nur umschalten, nicht neu zeichnen: Die Seite bleibt genau stehen
  day(d, el) { if (d.id !== dayNow()) slideDay(d.id); }, cal() { ui.tab = 'cal'; render(); page.scrollTop = page.scrollHeight; }, calEnd() { ui.tab = 'train'; render(); },
  calDay(d) { const l = byDay().get(+d.k) || []; if (l.length) open(dfmt(l[0].start, { weekday: 'long', day: 'numeric', month: 'long' }), `<div class="list">${l.map(trainRow).join('')}</div>`); },
  newPlan() {
    const p = { id: uid(), name: S.plans.length ? `${tr('Plan')} ${S.plans.length + 1}` : tr('Mein Plan'), days: [{ id: uid(), name: tr('Tag 1'), items: [] }] };
    if (!S.plans.length) S.plan = p.id; S.plans.push(p); Store.save(); ui.tab = 'plans'; ui.editPlan = p.id; render();
  },
  start(d) {
    const p = plan(), day = p?.days.find(x => x.id === d.id);
    const cs = (day?.items || []).map((x, i) => ({ k: planCardio(x), mins: x.mins, i })).filter(x => x.k), f0 = (day?.items || []).findIndex(x => exById(x.ex));
    if (cs.length && f0 < 0) { // reiner Cardio-Tag: direkt eintragen
      const go = x => cardioForm(x.k, null, { mins: x.mins, planId: p.id, dayId: day.id }); if (cs.length === 1) return go(cs[0]);
      return open(day.name, `<div class="list">${cs.map(x => `<button class="li" data-a="dayCardio" data-k="${x.k}" data-m="${x.mins}" data-id="${esc(day.id)}">${cPic(x.k, 'th')}<span class="grow"><b>${CARDIO[x.k][0]}</b></span><small class="num">${x.mins} min</small></button>`).join('')}</div>`);
    }
    S.cur = { ...(cs.length ? { cardio: cs.map(x => ({ k: x.k, mins: x.mins, first: x.i < f0 })) } : {}), id: uid(), start: Date.now(), planId: day ? p.id : null, dayId: day?.id || null, name: day?.name || tr('Freies Training'), i: 0, k: 0, items: (day?.items || []).filter(i => exById(i.ex)).map(({ ex, ...sch }) => mkItem(ex, sch)) };
    S.rest = null; ui.day = null; Store.save(); render();
  },
  goEx(d) { const k0 = Math.sign(d.i - S.cur.i); S.cur.i = +d.i; const k = curItem().sets.findIndex(s => !s.done); S.cur.k = k < 0 ? 0 : k; Store.save(); render(true); enter(document.querySelectorAll('.ex,#gear,.step,table.sets'), k0 * 26, 0); },
  goSet(d) { S.cur.k = +d.i; Store.save(); render(true); },
  adj(d) {
    const s = curSet(), ex = eff(exById(curItem().ex), curItem().side), dir = +d.d;
    if (d.f === 'r') s.r = Math.max(1, (s.r || 0) + dir); else if (grid(ex)) s.w = s.w == null ? ex.min : nextW(ex, s.w, dir); else s.w = Math.max(0, Math.round(((s.w ?? (dir > 0 && ex.equip === 'bb' ? (ex.bar ?? 20) - ex.step : 0)) + dir * ex.step) * 100) / 100);
    $('#' + d.f).value = d.f === 'w' ? fmt(s.w) : s.r; live(); Store.save();
  },
  // Gleiche Last, andere Zählweise: 50 pro Seite wird zu 100 gesamt. Die Wahl bleibt für diese Übung gemerkt.
  mode(d) {
    const it = curItem(), m = d.m === 'true', e = exById(it.ex), f = conv(it.side ?? modeOf(e), m); if (f === 1) return;
    it.sets.forEach(s => { s.w = r3(s.w == null ? null : s.w * f); s.p = r3(s.p == null ? null : s.p * f); }); it.side = m;
    S.exo[it.ex] = { ...S.exo[it.ex], mode: m };
    if (!it.sets.some(s => s.done)) it.why = mkItem(it.ex, it.sch).why;
    Store.save(); render(true);
  },
  saveSet() {
    const s = curSet(), it = curItem(), ex = exById(it.ex);
    if (s.done) { advance(); Store.save(); return render(true); }
    if (s.w == null && ex?.equip === 'bw') s.w = 0;
    if (s.w == null) { toast(tr('Trage zuerst das Gewicht ein.')); return $('#w').focus(); }
    if (!(s.r > 0)) { toast(tr('Trage die Wiederholungen ein.')); return $('#r').focus(); }
    const pr = s.t !== 'w' && setPr(it.ex, s);
    s.done = true; s.ts = Date.now();
    if (s.t !== 'w') it.sets.forEach((x, i) => { if (i > S.cur.k && !x.done && x.t !== 'w' && x.p === s.p) x.w = s.w; });
    const rest = s.t === 'w' ? Math.min(60, it.sch.rest) : it.sch.rest; advance();
    S.rest = rest && !S.cur.items.every(itemDone) ? { until: Date.now() + rest * 1000, total: rest } : null; $('#rest').hidden = true;
    Store.save(); render(true); page.scrollTop = 0; if (pr) toast(`${tr('Neue Bestleistung: geschätztes 1RM')} ${kg(r1(pr))}`);
  },
  tick(d) { const s = curItem().sets[+d.i]; if (s.done) { s.done = false; S.cur.k = +d.i; Store.save(); render(true); } else { S.cur.k = +d.i; A.saveSet(); } },
  addSet() { const it = curItem(), l = it.sets.at(-1); it.sets.push({ w: l?.w ?? null, p: l?.p ?? null, r: l?.r ?? it.sch.min, t: 'n', done: false }); S.cur.k = it.sets.length - 1; Store.save(); render(true); },
  goProg(d) { ui.prog = d.id; ui.pv = 'ex'; render(); }, pv(d) { ui.pv = d.k; render(); },
  rank(d) {
    const x = ranks()?.mus[d.m]; if (!x) return;
    open(tr(d.m), `<div class="lvl">${badge(x.i, 'big')}<h2>${rankName(x.i)}</h2>${rankBar(x)}<p class="s num">${nextTxt(x)}</p></div><div class="list">${x.list.map(y => { const t = L.tierOf(y.v), e = exById(y.id), raw = t.to ? t.to * y.exp / (1 + 8 / 30) : 0, need = y.body ? raw - bwNow() : raw / y.dbl, st = eff(e).step || 2.5, goal = Math.ceil(need / st - 1e-6) * st;
      return `<button class="li" data-a="exProg" data-id="${esc(y.id)}">${badge(t.i)}<span class="grow"><b>${esc(e.name)}</b><small class="num">${rankName(t.i)}, ${tr('bisher')} ${y.w ? fmt(y.w) + ' × ' : ''}${y.r}${y.w ? '' : ' ' + tr('Wdh.')}</small>${t.to && need > 0 ? `<small class="num">${tr('Nächster Rang:')} ${y.body ? '+' : ''}${kg(r3(goal))} × 8</small>` : ''}</span></button>`; }).join('')}</div>`);
  },
  news() { open(tr('Neuigkeiten'), newsHtml(NEWS)); },
  look(d) { S[d.k] = d.v; paintLook(); Store.save(); },
  body() { bodySheet(); }, ladder() { ladder(); },
  bodySave() {
    const v = k => $('#b-' + k).value.trim(), w = parse(v('kg')), born = parseInt(v('born')) || null, cm = parseInt(v('cm')) || null, y = new Date().getFullYear();
    if (v('kg') && !(w >= 30 && w <= 300)) { toast(tr('Trage dein Gewicht in kg ein.')); return $('#b-kg').focus(); }
    if (v('born') && !(born >= y - 100 && born <= y - 10)) { toast(tr('Trage das Geburtsjahr vierstellig ein.')); return $('#b-born').focus(); }
    if (v('cm') && !(cm >= 100 && cm <= 250)) { toast(tr('Trage die Größe in cm ein.')); return $('#b-cm').focus(); }
    if (w) S.bw = { ...S.bw, [dayId(Date.now())]: Math.round(w * 10) / 10 }; S.body = { sex: v('sex') || null, born, cm };
    Store.save('all'); close(); render(true); toast(tr('Gespeichert'));
  },
  bwDel(d) { const { [d.k]: _, ...rest } = S.bw; S.bw = rest; Store.save('all'); render(true); bodySheet(); },
  jumpOk(d) { S.exo[d.id] = { ...S.exo[d.id], jumpOk: +d.ts }; Store.save(); render(true); },
  fix(d) {
    const h = L.historyOf(S.sessions, d.id), all = L.jumps(S.sessions, d.id), i = all.findIndex(j => j.ts === openJump(d.id)?.ts), j = all[i];
    fx = { ex: d.id, cut: j?.ts || 0, rng: !j ? 'own' : i > 0 ? 'own' : 'old', pick: j ? h.map(x => x.ts).filter(t => t < j.ts && (i < 1 || t >= all[i - 1].ts)) : [], act: 'ex', dst: ({ 'fly-mc': 'fly-pad', 'fly-pad': 'fly-mc' })[d.id] || 'new', name: `${exName(d.id)} 2`, own: '' }; fixSheet();
  },
  fixDo() {
    const { ex, pick: on, act, dst, name, f } = fx, plan = fixPlan(), e = exById(ex), nm = name.trim(); if (act === 'ex' && dst === 'new' && !nm) return toast(tr('Gib der Übung einen Namen.'));
    close(); undoable(tr('Alte Werte korrigiert'), () => {
      let id = dst; if (act === 'ex' && dst === 'new') { id = 'x' + uid(); S.ex.push({ id, name: nm, base: rootOf(ex), muscle: e.muscle, sec: e.sec || [], equip: e.equip, step: e.step, bar: e.bar, rule: e.rule, ...(e.side != null ? { side: e.side } : {}), ...(e.mode ? { mode: e.mode } : {}) }); }
      S.sessions.forEach(s => { if (!on.includes(s.start) || !s.items.some(i => i.ex === ex)) return; s.ed = true;
        s.items.forEach(i => { if (i.ex !== ex) return; if (act === 'ex') i.ex = id; else i.sets.forEach(x => { if (x.w) x.w = scaleW(x.w, f); }); }); if (act === 'ex') s.items = merge(s.items); });
      if (act === 'ex' && plan) S.plans.forEach(p => p.days.forEach(d => { if (!d.items.some(i => i.ex === id)) d.items.forEach(i => { if (i.ex === ex) i.ex = id; }); }));
    });
  },
  delSet() { const it = curItem(), k = S.cur.k; undoable(tr('Satz entfernt'), () => { it.sets.splice(k, 1); S.cur.k = Math.max(0, Math.min(k, it.sets.length - 1)); }); },
  warm() { const it = curItem(), w = L.warmups(it.sets[0].w, eff(exById(it.ex), it.side)); it.sets.unshift(...w.map(x => ({ ...x, t: 'w', done: false }))); S.cur.k = 0; Store.save(); render(true); },
  addEx() { pick(tr('Übung hinzufügen'), id => { S.cur.items.push(mkItem(id, { sets: 3, min: 8, max: 12, rest: S.restDef })); S.cur.i = S.cur.items.length - 1; S.cur.k = 0; close(); Store.save(); render(); }); },
  swap() {
    const id = curItem().ex, fam = familyOf(id).filter(e => e.id !== id);
    pick(tr('Übung tauschen'), swapTo, `<p class="s" style="padding-bottom:10px">${tr('Anderes Gerät? Lege eine Variante an.')}</p><div class="row wrap" style="padding-bottom:14px"><button class="btn main" data-a="variant" data-id="${esc(id)}" data-cb="picked">${tr('Neue Variante anlegen')}</button>${fam.map(e => `<button class="btn" data-a="picked" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}</div>`, exById(id)?.muscle);
  },
  exMenu() {
    const it = curItem();
    open(exName(it.ex), `<div class="stack">${exById(it.ex) ? figure(exById(it.ex)) : ''}<div class="pi" style="border:0;padding:0"><div class="f num">${[['sets', tr('Sätze')], ['min', tr('Wdh. ab')], ['max', tr('bis')], ['rest', tr('Pause s')]].filter(x => x[0] !== 'sets').map(([k, t]) => `<label>${t}<input id="m-${k}" data-c="sch" data-k="${k}" inputmode="numeric" value="${it.sch[k]}"></label>`).join('')}</div></div>
      <div class="row wrap"><button class="btn" data-a="exEdit" data-id="${esc(it.ex)}">${tr('Schritt und Steigerung')}</button><button class="btn" data-a="exProg" data-id="${esc(it.ex)}">${tr('Fortschritt ansehen')}</button></div><button class="btn bad" data-a="rmEx">${tr('Übung aus diesem Training entfernen')}</button></div>`);
  },
  rmEx() { close(); undoable(tr('Übung entfernt'), () => { S.cur.items.splice(S.cur.i, 1); S.cur.i = Math.max(0, Math.min(S.cur.i, S.cur.items.length - 1)); const k = curItem()?.sets.findIndex(s => !s.done) ?? 0; S.cur.k = Math.max(0, k); }); },
  finish() {
    if (untouched(S.cur)) { ui.day = S.cur.dayId || 'free'; S.cur = null; S.rest = null; Store.save(); return render(); }
    const c = S.cur, sets = c.items.flatMap(i => L.working(i.sets)), openN = c.items.reduce((a, i) => a + i.sets.filter(s => !s.done).length, 0), vol = sets.reduce((a, s) => a + (s.w || 0) * s.r, 0);
    const sw = c.planId && c.items.some(i => i.from && i.sets.some(s => s.done));
    const endAt = Math.max(c.start, ...sets.map(s => s.ts || 0)), burn = L.liftKcal({ start: c.start, end: endAt, items: c.items.map(i => ({ sets: i.sets.filter(s => s.done) })) }, kgAt(c.start));
    open(tr('Training beenden'), `<div class="stack">${sets.length ? `<div class="best four num"><div><small>${tr('Arbeitssätze')}</small><b>${sets.length}</b></div><div><small>${tr('Volumen')}</small><b>${fmt(Math.round(vol))}</b><small>kg</small></div><div><small>${tr('Übungen')}</small><b>${c.items.filter(i => i.sets.some(s => s.done)).length}</b></div><div><small>${tr('Zeit')}</small><b>${durTxt(endAt - c.start)}</b></div>${burn ? `<div><small>${tr('Verbrannt')}</small><b>${tr('ca.')} ${fmt(burn)} kcal</b></div>` : ''}</div>` : '<p>' + tr('Du hast noch keinen Satz abgehakt.') + '</p>'}
      ${openN && sets.length ? `<p class="s">${pl(openN, tr('offener Satz wird'), tr('offene Sätze werden'))} ${tr('nicht gespeichert.')}</p>` : ''}
      ${sw ? `<label class="row" style="color:var(--ink);font-size:16px"><input id="f-sw" type="checkbox" style="width:24px;min-height:24px;margin:0">${tr('Getauschte Übungen auch in den Plan übernehmen')}</label>` : ''}
      ${sets.length ? '<button class="btn main" data-a="saveWork">' + tr('Training speichern') + '</button>' : ''}<button class="btn" data-a="close">${tr('Weiter trainieren')}</button><button class="btn bad" data-a="dropWork">${tr('Training verwerfen')}</button></div>`);
  },
  saveWork() {
    const was = ranks();
    const c = S.cur, take = $('#f-sw')?.checked, last = Math.max(0, ...c.items.flatMap(i => i.sets.map(s => s.done && s.ts || 0)));
    if (take) { const d = S.plans.find(p => p.id === c.planId)?.days.find(x => x.id === c.dayId); c.items.forEach(i => { const t = i.from && i.sets.some(s => s.done) && d?.items.find(x => x.ex === i.from); if (t) t.ex = i.ex; }); }
    const done = { id: c.id, start: c.start, end: last || Date.now(), planId: c.planId, dayId: c.dayId, name: c.name, items: c.items.map(i => ({ ex: i.ex, ...(i.side != null ? { side: i.side } : {}), ...(i.note ? { note: i.note } : {}), sets: i.sets.filter(s => s.done).map(({ w, r, t }) => ({ w: w || 0, r, t })) })).filter(i => i.sets.length) };
    S.sessions.push(done);
    S.cur = null; S.rest = null; close(); Store.save('all'); render(); reward(done, was);
  },
  dropWork() { close(); undoable(tr('Training verworfen'), () => { S.cur = null; S.rest = null; }); },
  restAdj(d) { S.rest.until += d.d * 1000; S.rest.total = Math.max(S.rest.total, (S.rest.until - Date.now()) / 1000); Store.save(); tick(); },
  restEnd() { S.rest = null; Store.save(); tick(); },

  sess(d) {
    const s = S.sessions.find(x => x.id === d.id); if (!s) return;
    const when = dfmt(s.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...(s.day ? {} : { hour: '2-digit', minute: '2-digit' }) });
    if (s.cardio) return open(cName(s), `<div class="chead">${cPic(cType(s))}<div class="grow"><small>${when}</small><b class="num">${cardioTxt(s.cardio)}</b><p class="s num">${cMore(s)}</p></div></div><div class="row" style="padding-top:16px"><button class="btn main" data-a="cardioEdit" data-id="${esc(s.id)}">${tr('Bearbeiten')}</button><button class="btn bad" data-a="sessDel" data-id="${esc(s.id)}">${tr('Eintrag löschen')}</button></div>`);
    open(s.name, `<p class="s" style="padding-bottom:8px">${when}${s.day ? '' : `, ${durTxt(s.end - s.start)}`}${kcalTxt(s) ? `, ${kcalTxt(s)}` : ''}</p>${s.items.map((it, i) => `<div class="row" style="padding-top:12px"><h3 class="grow">${esc(exName(it.ex))}</h3>${ib('swap', 'sessSwap', tr('Andere Übung zuordnen'), `data-id="${esc(s.id)}" data-i="${i}"`)}</div>${two(exById(it.ex)) ? `<div class="chips">${[true, false].map(m => `<button class="chip" data-a="sessMode" data-id="${esc(s.id)}" data-i="${i}" data-m="${m}" aria-pressed="${(it.side ?? sideOf(exById(it.ex))) === m}">${unitTxt(exById(it.ex), m).slice(3)}</button>`).join('')}</div>` : ''}${it.note ? `<p class="s">${esc(it.note)}</p>` : ''}${it.sets.map((x, k) => `<div class="row num" style="padding-top:8px"><span style="width:52px" class="s">${x.t === 'w' ? tr('Aufw.') : (n => LANG === 'en' ? `Set ${n}` : `${n}. Satz`)(it.sets.slice(0, k + 1).filter(y => y.t !== 'w').length)}</span><input aria-label="${tr('Gewicht')}" id="s${i}-${k}w" data-c="sset" data-id="${esc(s.id)}" data-i="${i}" data-k="${k}" data-f="w" inputmode="decimal" value="${fmt(x.w)}"><span>kg ×</span><input aria-label="${tr('Wiederholungen')}" id="s${i}-${k}r" data-c="sset" data-id="${esc(s.id)}" data-i="${i}" data-k="${k}" data-f="r" inputmode="numeric" value="${x.r}"></div>`).join('')}`).join('')}<button class="btn bad" style="margin-top:22px" data-a="sessDel" data-id="${esc(s.id)}">${tr('Training löschen')}</button>`);
  },
  // Im Verlauf bleibt die Zahl stehen, nur ihre Bedeutung ändert sich (zum Korrigieren)
  sessMode(d, el) { const s = S.sessions.find(x => x.id === d.id); s.items[d.i].side = d.m === 'true'; s.ed = true; Store.save('all'); render(true); el.parentNode.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === el)); },
  sessSwap(d) {
    const ex = S.sessions.find(x => x.id === d.id).items[d.i].ex;
    pick(tr('Andere Übung zuordnen'), id => { close(); undoable(tr('Übung neu zugeordnet'), () => { const s = S.sessions.find(x => x.id === d.id); s.items[d.i].ex = id; s.items = merge(s.items); s.ed = true; }); A.sess(d); }, `<p class="s" style="padding-bottom:10px">${tr('Anderes Gerät? Lege eine Variante an.')}</p><div class="row wrap" style="padding-bottom:14px"><button class="btn main" data-a="variant" data-id="${esc(ex)}" data-cb="picked">${tr('Neue Variante anlegen')}</button></div>`);
  },
  exTab(d) { ui.exTab = d.k; render(); },
  moveInfo(d) { const k = d.k; open(mName(k), `<div class="rt"><div class="cbig">${movPic(k)}</div><p><b>${mMus(k).map(tr).join(', ')}</b></p><p class="num rtd">${mDose(k)}</p><p class="s">${mText(k)}</p><button class="btn main wide" data-a="close">${tr('Alles klar')}</button></div>`); },
  warmUp() { routine('w', dayEx()); }, stretch(d) { routine('s', (S.sessions.find(x => x.id === d.id)?.items || S.cur?.items || []).map(i => i.ex)); },
  rtGo(d) { const i = rt.i + +d.d; if (i >= rt.ids.length) { clearInterval(rtT); if (rt.kind === 'w' && S.cur) { S.cur.warm = true; Store.save(); } close(); render(true); return; } rt.i = Math.max(0, i); rt.side = 1; rtShow(); },
  rtSets() { S.cur.i = 0; S.cur.warm = true; clearInterval(rtT); close(); A.warm(); },
  rtTimer() {
    const id = rt.ids[rt.i], b = $('#rt-t'), end = Date.now() + mSec(id) * 1000; clearInterval(rtT); b.disabled = true;
    const step = () => { if (!sheet.open || !b.isConnected) return clearInterval(rtT); const n = Math.ceil((end - Date.now()) / 1000); if (n > 0) { b.textContent = `${n} s`; return; } clearInterval(rtT); beep(); if (MOVES[id][3] === 'je' && rt.side === 1) { rt.side = 2; rtShow(); } else { b.textContent = tr('Geschafft'); } };
    step(); rtT = setInterval(step, 250);
  },
  cardioInfo(d) {
    const k = d.k, l = cLog(k), b = m => Math.max(0, ...l.map(s => CMET[m][2](s.cardio))), day = { day: 'numeric', month: 'short', year: '2-digit' };
    open(CARDIO[k][0], `<div class="cbig">${cPic(k)}</div>${cMus(k) ? `<p style="padding-top:12px"><b>${cMus(k)}</b></p>` : ''}
      ${l.length ? `<div class="best num" style="margin-top:12px"><div><small>${tr('Einheiten')}</small><b>${l.length}</b></div><div><small>${tr('Längste Zeit')}</small><b>${durTxt(b('sec') * 6e4)}</b></div>${b('km') ? `<div><small>${tr('Weiteste Strecke')}</small><b>${fmt(d1(b('km')))} km</b></div>` : ''}</div><p class="s num" style="padding-top:10px">${tr('Letztes Mal')}: ${dfmt(l[0].start, day)}, ${cardioTxt(l[0].cardio)}</p>` : ''}
      <div class="stack" style="padding-top:16px"><button class="btn main" data-a="cardioForm" data-k="${k}">${tr('Eintragen')}</button>${l.length ? `<button class="btn" data-a="cardioProg" data-k="${k}">${tr('Verlauf ansehen')}</button>` : ''}</div>`);
  },
  cardioProg(d) { close(); ui.tab = 'prog'; ui.pv = 'cardio'; ui.ck = d.k; render(); },
  curCardio(d) { const x = S.cur.cardio[d.i2]; if (x.done) return toast(tr('Schon eingetragen')); cardioForm(x.k, null, { mins: x.mins, slot: +d.i2 }); }, dayCardio(d) { cardioForm(d.k, null, { mins: +d.m, planId: plan()?.id, dayId: d.id }); },
  cardio() { cardioPick(); }, cardioForm(d) { cardioForm(d.k); }, cardioEdit(d) { const s = S.sessions.find(x => x.id === d.id); if (s) cardioForm(cType(s), s); },
  ck(d) { ui.ck = d.k; render(true); }, cm(d) { ui.cm = d.k; render(true); },
  cardioSave() {
    const c = cRead(), old = S.sessions.find(s => s.id === cEdit.id), t = $('#c-sec').value.trim(); if (!c.sec || c.sec > 86400) { toast(tr('Trage die Zeit in Minuten ein, zum Beispiel 32 oder 32:30.')); return $('#c-sec').focus(); }
    if (c.km > 1000) { toast(tr('Trage die Distanz in km ein.')); return $('#c-km').focus(); }
    const d = $('#c-date').value || dayId(Date.now()), now = Date.now(), today = d === dayId(now), same = old && dayId(old.start) === d, start = same ? old.start : today ? now - c.sec * 1000 : +new Date(d + 'T12:00'), name = cEdit.k === 'other' ? $('#c-name').value.trim() || tr('Cardio') : CARDIO[cEdit.k][0];
    const before = cLog(cEdit.k).filter(s => s !== old), top = f => Math.max(0, ...before.map(s => f(s.cardio))), rec = before.length && !old ? c.km && c.km > top(x => x.km || 0) ? `${tr('Neuer Rekord')}: ${fmt(c.km)} km` : c.sec > top(x => x.sec) ? `${tr('Neuer Rekord')}: ${durTxt(c.sec * 1000)}` : '' : '';
    const s = { ...(old || { id: uid() }), ...(cEdit.dayId ? { planId: cEdit.planId, dayId: cEdit.dayId } : {}), start, end: start + c.sec * 1000, ...(same ? { day: old.day } : { day: !today }), name, items: [], cardio: c }; if (old) s.ed = true;
    const slot = cEdit.slot; if (cEdit.dayId) ui.day = null; close(); undoable(rec || tr('Gespeichert'), () => { if (slot != null && S.cur?.cardio?.[slot]) S.cur.cardio[slot].done = true; S.sessions = S.sessions.filter(x => x !== old && x.id !== s.id).concat(s); });
  },
  sessDel(d) { close(); undoable(tr('Training gelöscht'), () => { S.sessions = S.sessions.filter(s => s.id !== d.id); }); },

  mus(d) { setMus(d.m, d.cb); },
  // Nochmal antippen hebt den Filter wieder auf
  kind(d) { ui.kind = ui.kind === d.k ? '' : d.k; ui.q = ''; $('#q').value = ''; $('#kinds').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.k === ui.kind)); $('#exlist').innerHTML = exRows(d.cb); },
  tapBody(d, el, e) {
    if (!e.clientX) return; const b = el.firstChild.getBoundingClientRect(), g = IMAGES.hit[d.v], c = g[Math.floor((e.clientY - b.top) / b.height * g.length)]?.[Math.floor((e.clientX - b.left) / b.width * g[0].length)];
    const m = c && c !== '.' ? MUSCLES['abcdefghijk'.indexOf(c)] : ''; setMus(m === ui.mus ? '' : m, d.cb);
  },
  allEx(d) { ui.all = true; $('#exlist').innerHTML = exRows(d.cb); },
  picked(d) { pickCb?.(d.id); },
  exInfo(d) {
    const e = exById(d.id), h = L.historyOf(S.sessions, e.id)[0];
    open(e.name, `<div class="stack">${figure(e)}<p><b>${tr(e.muscle)}</b>${e.sec?.length ? `${tr(', auch')} ${e.sec.map(x => tr(x)).join(', ')}` : ''}<br>${EQUIP[e.equip]}</p>${h ? `<p class="s num">${tr('Zuletzt')} ${h.sets.map(s => `${fmt(s.w)} × ${s.r}`).join(', ')}</p>` : ''}
      <button class="btn main" data-a="variant" data-id="${esc(e.base || e.id)}">${tr('Variante anlegen')}</button><button class="btn" data-a="exEdit" data-id="${esc(e.id)}">${tr('Bearbeiten')}</button>${h ? `<button class="btn" data-a="exProg" data-id="${esc(e.id)}">${tr('Fortschritt ansehen')}</button>` : ''}${LIB.has(e.id) ? '' : `<button class="btn bad" data-a="exDel" data-id="${esc(e.id)}">${tr('Übung löschen')}</button>`}</div>`);
  },
  exProg(d) { close(); ui.prog = d.id; ui.pv = 'ex'; ui.tab = 'prog'; render(); },
  exEdit(d) { exForm(exById(d.id), () => { close(); if (S.cur && ui.tab === 'train') { const it = curItem(); if (it && !it.sets.some(s => s.done)) { const n = mkItem(it.ex, it.sch); Object.assign(it, { sets: n.sets, why: n.why, move: n.move }); S.cur.k = 0; Store.save(); } } render(true); }); },
  exDel(d) {
    const used = S.sessions.some(s => s.items.some(i => i.ex === d.id));
    if (used) return toast(tr('Die Übung kommt in Trainings vor und bleibt deshalb erhalten.'));
    close(); undoable(tr('Übung gelöscht'), () => { S.ex = S.ex.filter(e => e.id !== d.id); S.ex.forEach(e => { if (e.base === d.id) delete e.base; }); S.plans.forEach(p => p.days.forEach(y => { y.items = y.items.filter(i => i.ex !== d.id); })); if (S.cur) { S.cur.items = S.cur.items.filter(i => i.ex !== d.id); S.cur.i = S.cur.k = 0; } });
  },
  newEx(d) { const cb = d.cb === 'picked' ? pickCb : null; exForm({ name: d.name }, id => cb ? cb(id) : (close(), render(true), toast(tr('Übung angelegt')))); },
  variant(d) { const b = exById(rootOf(d.id)), cb = d.cb === 'picked' ? pickCb : null; exForm({ base: b.id, muscle: b.muscle, sec: b.sec, equip: b.equip, step: b.step, bar: b.bar, side: b.side, rule: b.rule }, id => cb ? cb(id) : (close(), render(true), toast(tr('Variante angelegt')))); },
  exSave() {
    const { e, cb } = formCb, v = k => $('#f-' + k)?.value, step = parse(v('step')), bar = parse(v('bar')), min = parse(v('min')), max = parse(v('max')), set = { min: min >= 0 && max > min ? min : null, max: min >= 0 && max > min ? max : null, step: step > 0 ? step : 2.5, bar: bar >= 0 ? bar : 20, rule: v('rule'), ...(v('side') ? { side: v('side') === 'side' } : {}) };
    if (v('side') && set.side !== sideOf(e) && S.exo[e.id]) delete S.exo[e.id].mode;
    if ((min ?? max) != null && !(max > min)) { toast(tr('Das größte Gewicht muss über dem kleinsten liegen.')); return $('#f-max').focus(); }
    if (LIB.has(e.id)) { const nm = v('name').trim(); S.exo[e.id] = { ...S.exo[e.id], ...set }; if (nm && nm !== libName(e.id)) S.exo[e.id].name = nm; else delete S.exo[e.id].name; Store.save(); return cb(e.id); }
    const name = v('name').trim(); if (!name) { toast(tr('Gib der Übung einen Namen.')); return $('#f-name').focus(); }
    const x = { id: e.id || 'x' + uid(), name, muscle: v('muscle'), sec: e.sec || [], equip: v('equip'), ...(e.en ? { en: e.en } : {}), ...set }, base = v('base'); if (base) x.base = base;
    const i = S.ex.findIndex(y => y.id === x.id); if (i < 0) S.ex.push(x); else S.ex[i] = x; Store.save(); cb(x.id);
  },

  usePlan(d) { S.plan = d.id; ui.day = null; Store.save(); render(true); }, editPlan(d) { ui.tab = 'plans'; ui.editPlan = d.id || null; render(); },
  planDel() { const id = ui.editPlan; ui.editPlan = null; undoable(tr('Plan gelöscht'), () => { S.plans = S.plans.filter(p => p.id !== id); if (S.plan === id) S.plan = S.plans[0]?.id || null; }); },
  planCopy() { const p = JSON.parse(JSON.stringify(eP())); p.id = uid(); p.name += ' ' + tr('Kopie'); p.days.forEach(d => { d.id = uid(); }); S.plans.push(p); ui.editPlan = p.id; Store.save(); render(); toast(tr('Plan kopiert')); },
  dayAdd() { eP().days.push({ id: uid(), name: `${tr('Tag')} ${eP().days.length + 1}`, items: [] }); Store.save(); render(true); },
  dayDel(d) { undoable(tr('Tag gelöscht'), () => eP().days.splice(d.d, 1)); }, dayUp(d) { up(eP().days, +d.d); },
  goDay(d) { $('#day' + d.i).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); },
  pUp(d) { up(eP().days[d.d].items, +d.i); }, pDel(d) { undoable(tr('Übung entfernt'), () => eP().days[d.d].items.splice(d.i, 1)); },
  pCardio(d) { open(tr('Cardio im Plan'), cTiles('pCardioSet', `data-d="${d.d}" ${d.i != null ? `data-i="${d.i}"` : ''}`)); },
  pCardioSet(d) { const l = eP().days[d.d].items, ex = 'cardio:' + d.k; if (d.i != null) l[d.i].ex = ex; else l.push({ ex, mins: Math.round((cLog(d.k)[0]?.cardio.sec || 1200) / 60) || 20 }); close(); Store.save(); render(true); },
  pAdd(d) { pick(tr('Übung hinzufügen'), id => { eP().days[d.d].items.push({ ex: id, sets: 3, min: 8, max: 12, rest: S.restDef }); close(); Store.save(); render(true); }); },
  pSwap(d) { pick(tr('Übung ersetzen'), id => { eP().days[d.d].items[d.i].ex = id; close(); Store.save(); render(true); }, '', exById(eP().days[d.d].items[d.i].ex)?.muscle); },

  progPick() { pick(tr('Übung auswählen'), id => { ui.prog = id; close(); render(); }); }, metric(d) { ui.metric = d.k; render(true); }, range(d) { ui.range = +d.k; render(true); }, cmp() { ui.cmp = !ui.cmp; render(true); },

  data() {
    open(tr('Import und Backup'), `<div class="stack"><h3>${tr('Importieren')}</h3><p class="s">${tr('Datei aus Caliber, Hevy oder Strong, oder ein Backup')}</p><input id="file" type="file" data-c="file" accept=".csv,.json,text/csv,application/json" aria-label="${tr('Datei auswählen')}"><div id="imp"><details><summary>${tr('Wo finde ich die Datei?')}</summary><p class="s">${tr('Caliber schickt sie dir per E-Mail. In Hevy: Profile, Settings, Export &amp; Import Data.')}</p></details></div>
      <h3>${tr('Backup')}</h3><div class="row wrap"><button class="btn main" data-a="backup">${tr('Backup speichern')}</button><button class="btn" data-a="copy">${tr('Backup kopieren')}</button></div></div>`);
  },
  async backup() {
    const data = bk(), filename = `workout-backup-${new Intl.DateTimeFormat('sv').format(new Date())}.json`;
    if (window.claude?.use) { try { const dl = await claude.use('downloads'); if (dl) { await dl.save({ filename, data }); return; } } catch { return; } return toast(tr('Speichern geht hier nicht. Nutze „Backup kopieren“.')); }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  },
  async copy() { try { await navigator.clipboard.writeText(bk()); toast(tr('Backup kopiert')); } catch { toast(tr('Kopieren wurde vom Browser abgelehnt.')); } },
  restore() { const j = imp.json; close(); const snap = JSON.stringify(S); Store.replace(j); S = Store.get(); render(); toast(tr('Backup geladen'), () => { Store.replace(JSON.parse(snap)); S = Store.get(); render(); }); },
  doImport() {
    const b = imp.built, map = {}; let neu = 0; close();
    if (imp.cardio) { undoable(tr('Import fertig'), () => { const ids = new Set(b.sessions.map(s => s.id)); S.sessions = S.sessions.filter(s => !ids.has(s.id)).concat(b.sessions); }); return toast(`${pl(b.sessions.length, tr('Einheit'), tr('Einheiten'))} ${tr('importiert')}`, undoFn); }
    undoable(tr('Import fertig'), () => {
      for (const name of b.names.keys()) { const v = imp.map[name]; if (v) map[name] = v; else { const m = /^(.+) \(([^()]+)\)$/.exec(name), o = m && exById(imp.key.get(L.nameKey(m[1]))), g = guessEq(name), x = { id: 'x' + L.hash(name) + uid().slice(-3), name: o ? `${o.name}, ${m[2]}` : name, en: [name], muscle: o?.muscle || 'Sonstige', sec: o?.sec || [], equip: o && g === 'ot' ? o.equip : g, step: o?.step || 2.5, bar: g === 'pl' ? 0 : 20, rule: 'double', ...(o ? { base: o.base || o.id } : {}) }; S.ex.push(x); map[name] = x.id; neu++; } }
      const keep = new Set(S.sessions.filter(s => s.ed).map(s => s.id)), ids = new Set(b.sessions.map(s => s.id)); const old = new Map(S.sessions.map(s => [s.id, s])); S.sessions = S.sessions.filter(s => keep.has(s.id) || !ids.has(s.id)).concat(b.sessions.filter(s => !keep.has(s.id)).map(s => ({ ...s, ...(old.get(s.id)?.planId ? { planId: old.get(s.id).planId, dayId: old.get(s.id).dayId } : {}), items: merge(s.items.map(i => ({ ex: map[i.name], sets: i.sets }))) })));
    });
    toast(`${pl(b.sessions.length, tr('Training'), tr('Trainings'))} ${tr('importiert')}${neu ? `, ${pl(neu, tr('Übung'), tr('Übungen'))} ${tr('neu angelegt')}` : ''}`, undoFn);
    const days = L.derivePlan(S.sessions, exById), ex = samePlan(days);
    if (days.length > 1) open(tr('Plan aus deinen Trainings'), `<div class="stack"><p>${ex ? `„${esc(ex.name)}${tr('“ auf den Stand deiner letzten Trainings bringen? Eigene Änderungen am Plan werden ersetzt.')}` : tr('Aus deinen letzten Trainings wird dein Plan.')}</p><div class="list">${days.map(d => `<div class="li"><span class="grow"><b>${esc(d.name)}</b><small>${pl(d.items.length, tr('Übung'), tr('Übungen'))}</small></span></div>`).join('')}</div><button class="btn main" data-a="fromLog">${ex ? tr('Plan aktualisieren') : tr('Plan erstellen')}</button><button class="btn" data-a="close">${ex ? tr('Plan unverändert lassen') : tr('Ohne Plan weiter')}</button></div>`);
  },
  fromLog() {
    const days = L.derivePlan(S.sessions, exById); if (!days.length) return toast(tr('Dafür braucht es mindestens zwei Trainings mit demselben Namen.'));
    const ex = samePlan(days);
    if (ex) { close(); ui.tab = 'train'; ui.day = null; return undoable(tr('Plan aktualisiert'), () => { ex.days.forEach(d => { d.items = days.find(x => x.name === d.name).items; }); S.plan = ex.id; }); }
    const p = { id: uid(), name: tr('Mein Plan'), days: days.map(({ name, items }) => ({ id: uid(), name, items })) }; close();
    S.plans.push(p); S.plan = p.id; ui.day = null; S.sessions.forEach(s => { const d = !s.demo && p.days.find(x => x.name === s.name); if (d) { s.planId = p.id; s.dayId = d.id; } });
    Store.save('all'); ui.editPlan = null; ui.tab = 'train'; render(); toast(tr('Plan erstellt'));
  },
  demoOff() { undoable(tr('Beispieldaten entfernt'), () => { S.sessions = S.sessions.filter(s => !s.demo); S.ex = S.ex.filter(e => !e.demo || S.sessions.some(s => s.items.some(i => i.ex === e.id))); }); }
};
const samePlan = days => S.plans.find(p => p.days.length === days.length && p.days.every(d => days.some(x => x.name === d.name)));
const eP = () => S.plans.find(p => p.id === ui.editPlan);
const up = (a, i) => { if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; Store.save(); render(true); } };
const bk = () => JSON.stringify({ app: 'workout', ...S, cur: null, rest: null });
const merge = items => items.reduce((a, i) => { const x = a.find(y => y.ex === i.ex); if (!x) { a.push(i); return a; } const e = exById(i.ex), f = two(e) ? conv(i.side ?? sideOf(e), x.side ?? sideOf(e)) : 1; x.sets.push(...i.sets.map(s => f === 1 ? s : { ...s, w: r3(s.w * f) })); return a; }, []);
const guessEq = n => /barbell|langhantel/i.test(n) ? 'bb' : /dumbbell|kurzhantel/i.test(n) ? 'db' : /cable|kabel/i.test(n) ? 'cb' : /machine|maschine|smith/i.test(n) ? 'mc' : /plate.loaded|sled/i.test(n) ? 'pl' : 'ot';
function live() { const s = curSet(); $('[data-a=finish]').textContent = untouched(S.cur) ? tr('Zurück') : tr('Beenden'); $('#gear').innerHTML = gear(exById(curItem().ex), s.w, curItem().side); const b = document.querySelectorAll('.sets .pick.open, .sets .pick.yes')[S.cur.k]; if (b) b.textContent = `${s.w == null ? '–' : fmt(s.w)} × ${s.r ?? '–'}`; }

// ---------- Import ----------
let imp = {};
function readFile(txt) {
  const box = $('#imp');
  if (/^\s*\{/.test(txt)) { try { const j = JSON.parse(txt); if (j.app !== 'workout' || !Array.isArray(j.sessions) || !Array.isArray(j.plans)) throw 0; imp = { json: j }; box.innerHTML = `<div class="note stack"><p>${tr('Backup mit')} ${pl(j.sessions.length, tr('Training'), tr('Trainings'))}${tr('. Es ersetzt alles in der App.')}</p><button class="btn main" data-a="restore">${tr('Backup laden')}</button></div>`; } catch { box.innerHTML = '<p class="note">' + tr('Diese Datei ist kein Backup dieser App.') + '</p>'; } return; }
  const [h, ...rows] = L.parseCSV(txt); if (!rows.length) { box.innerHTML = '<p class="note">' + tr('Die Datei enthält keine Zeilen.') + '</p>'; return; }
  const cols = L.guessCols(h); const cardio = cols.ex < 0 && cols.r < 0 && (cols.dist >= 0 || cols.sec >= 0);
  imp = { h, rows, cols, cardio, unit: cardio ? (/km/i.test(h[cols.dist] || '') ? 'km' : 'mi') : L.guessUnit(rows, cols, h), map: {} }; cardio ? cardioView() : impView();
}
function cardioView() {
  const b = imp.built = L.buildCardio(imp.rows, imp.cols, imp.unit);
  $('#imp').innerHTML = `<div class="stack"><p class="note"><b>${pl(b.sessions.length, tr('Ausdauereinheit'), tr('Ausdauereinheiten'))}</b><br>${tr('Stimmen die Distanzen? Sonst ändere die Einheit.')}</p><div class="list">${b.sessions.slice(-5).reverse().map(s => `<div class="li"><span class="grow"><b>${esc(s.name)}</b><small>${dfmt(s.start, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span><small class="num">${cardioTxt(s.cardio)}</small></div>`).join('')}</div>
    <label>${tr('Einheit in der Datei')}<select id="c-unit" data-c="unit">${opts({ mi: tr('Meilen'), km: tr('Kilometer') }, imp.unit)}</select></label>${b.sessions.length ? `<button class="btn main" data-a="doImport">${pl(b.sessions.length, tr('Einheit'), tr('Einheiten'))} ${tr('importieren')}</button>` : ''}</div>`;
}
function impView() {
  const { h, rows, cols, unit } = imp, ok = cols.date >= 0 && cols.ex >= 0 && cols.r >= 0, b = imp.built = ok ? L.buildImport(rows, cols, unit) : null;
  const key = new Map(allEx().flatMap(e => [e.name, e.de || e.name, ...(e.en || [])].map(n => [L.nameKey(n), e.id])));
  imp.key = key;
  if (b) for (const n of b.names.keys()) if (!(n in imp.map)) imp.map[n] = key.get(L.nameKey(n)) || '';
  const sel = (k, t) => `<label>${t}<select id="c-${k}" data-c="col" data-k="${k}"><option value="-1">${tr('Nicht vorhanden')}</option>${h.map((x, i) => `<option value="${i}"${cols[k] === i ? ' selected' : ''}>${esc(x || tr('Spalte') + ' ' + (i + 1))}</option>`).join('')}</select></label>`;
  const names = b ? [...b.names].sort((x, y) => !!imp.map[x[0]] - !!imp.map[y[0]] || y[1] - x[1]) : [], un = names.filter(([n]) => !imp.map[n]).length, all = allEx().sort((x, y) => x.name.localeCompare(y.name, 'de'));
  $('#imp').innerHTML = `<div class="stack"><p class="note">${b?.sessions.length ? `<b>${pl(b.sessions.length, tr('Training'), tr('Trainings'))}</b>, ${dfmt(b.sessions[0].start, { month: 'short', year: 'numeric' })} ${tr('bis')} ${dfmt(b.sessions.at(-1).start, { month: 'short', year: 'numeric' })}${b.skipped ? `<br>${pl(b.skipped, tr('Zeile'), tr('Zeilen'))} ${tr('ohne Wiederholungen oder Datum')} ${b.skipped === 1 ? tr('bleibt') : tr('bleiben')} ${tr('weg')}` : ''}${unit === 'lbs' ? '<br>' + tr('Pfund werden in kg umgerechnet') + '' : ''}` : tr('Ordne unten die Spalten zu.')}</p>
    ${b?.sessions.length ? `<button class="btn main" data-a="doImport">${pl(b.sessions.length, tr('Training'), tr('Trainings'))} ${tr('importieren')}</button>` : ''}
    <details ${ok && b.sessions.length ? '' : 'open'}><summary>${tr('Spalten und Einheit')}</summary><div class="grid2">${sel('date', tr('Datum'))}${sel('title', tr('Training'))}${sel('ex', tr('Übung'))}${sel('w', tr('Gewicht'))}${sel('r', tr('Wiederholungen'))}${sel('t', tr('Satztyp'))}<label>${tr('Einheit')}<select id="c-unit" data-c="unit">${opts({ kg: 'kg', lbs: 'lbs' }, unit)}</select></label></div></details>
    ${names.length ? `<details><summary>${tr('Übungen zuordnen')}${un ? ` (${un} ${LANG === "en" ? "new" : "neu"})` : ''}</summary><div class="stack">${names.map(([n, c], i) => `<label>${esc(n)}, ${pl(c, tr('Satz'), tr('Sätze'))}<select id="n-${i}" data-c="imap" data-n="${esc(n)}"><option value="">${tr('Neu anlegen')}</option>${all.map(e => `<option value="${esc(e.id)}"${imp.map[n] === e.id ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>`).join('')}</div></details>` : ''}</div>`;
}

// ---------- Eingaben ----------
let lookT = 0;
const C = {
  w(el, e) { curSet().w = parse(el.value); if (curSet().w < 0) curSet().w = 0; live(); if (e.type === 'change') { el.value = fmt(curSet().w); Store.save(); } },
  r(el, e) { const v = Math.round(parse(el.value) || 0); curSet().r = v > 0 ? Math.min(v, 999) : null; live(); if (e.type === 'change') Store.save(); },
  note(el) { curItem().note = el.value; Store.save(); }, sch(el, e) { if (e.type === 'change') num(curItem().sch, el); },
  fx(el, e) { const k = el.dataset.k; if (k === 'name' || k === 'own') { fx[k] = el.value; if (k === 'own' && e.type === 'change') fixSheet(); return; } if (e.type !== 'change') return; if (k === 'pick') { const t = +el.value; fx.pick = el.checked ? [...fx.pick, t] : fx.pick.filter(x => x !== t); return fixSheet(); } fx[k] = el.value; if (k === 'rng') fixRange(); fixSheet(); },
  ladder(el, e) { if (e.type !== 'change') return; const b = sheet.querySelector('.sb'), y = b.scrollTop; ladder(el.value); sheet.querySelector('.sb').scrollTop = y; },
  // Farbe höchstens alle 120 ms anwenden: jede Änderung färbt alle Bilder neu
  cLive() { cLive(); },
  colour(el) { S[el.dataset.k] = el.value.toLowerCase(); picking ||= { el }; picking.t ||= setTimeout(() => { if (picking) picking.t = 0; paintLook(); }, 120); clearTimeout(lookT); lookT = setTimeout(() => Store.save(), 900); },
  feq(el) { eqFields(el.value); },
  q(el, e) { if (e.type === 'input') { ui.q = el.value; $('#body').hidden = !!ui.q.trim(); $('#exlist').innerHTML = exRows(el.dataset.cb); } },
  pname(el) { eP().name = el.value; Store.save(); }, dname(el) { eP().days[el.dataset.d].name = el.value; Store.save(); },
  pmin(el, e) { if (e.type !== 'change') return; const it = eP().days[el.dataset.d].items[el.dataset.i], v = Math.round(parse(el.value) || 0); if (v >= 1 && v <= 600) { it.mins = v; Store.save(); } el.value = it.mins; },
  pnum(el, e) { if (e.type === 'change') { const it = eP().days[el.dataset.d].items[el.dataset.i]; num(it, el); ['min', 'max'].forEach(k => { $(`#p${el.dataset.d}-${el.dataset.i}-${k}`).value = it[k]; }); } },
  sset(el, e) { if (e.type !== 'change') return; const d = el.dataset, s = S.sessions.find(x => x.id === d.id).items[d.i].sets[d.k], v = parse(el.value); if (v != null && (d.f === 'w' ? v >= 0 : v >= 1)) { s[d.f] = d.f === 'r' ? Math.round(v) : v; S.sessions.find(x => x.id === d.id).ed = true; Store.save('all'); render(true); } el.value = fmt(s[d.f]); },
  async lang(el, e) { if (e.type !== 'change') return; S[el.dataset.k] = el.value; if (el.dataset.k === 'lang' && !S.exLang) S.exLang = EXLANG; Store.save(); try { sessionStorage.setItem('workout.tab', 'profile'); } catch {} await Promise.race([Store.flush(), new Promise(f => setTimeout(f, 2500))]); location.reload(); },
  warmTip(el) { S.warmTip = el.checked; Store.save(); },
  sound(el) { S.sound = el.checked; Store.save(); }, set(el, e) { if (e.type === 'change') { S[el.dataset.k] = el.dataset.k === 'restDef' ? +el.value.slice(1) : el.value; Store.save(); } }, file(el, e) { if (e.type === 'change' && el.files[0]) el.files[0].text().then(readFile, () => toast(tr('Die Datei lässt sich nicht lesen.'))); },
  col(el, e) { if (e.type === 'change') { imp.cols[el.dataset.k] = +el.value; impView(); } }, unit(el, e) { if (e.type === 'change') { imp.unit = el.value; imp.cardio ? cardioView() : impView(); } }, imap(el) { imp.map[el.dataset.n] = el.value; }
};
function num(o, el) { const k = el.dataset.k, v = Math.round(parse(el.value) ?? -1); if (v >= (k === 'rest' ? 0 : 1) && v <= (k === 'sets' ? 20 : 900)) { o[k] = v; if (k === 'min' && o.max < v) o.max = v; if (k === 'max' && o.min > v) o.min = v; Store.save(); } el.value = o[k]; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset, b, e); });
for (const t of ['input', 'change']) document.addEventListener(t, e => { const k = e.target.dataset?.c; if (k) C[k]?.(e.target, e); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.f === 'auth') { const m = $('#a-mail').value.trim(), p = $('#a-pw').value; auth(() => authMode === 'up' ? Cloud.signUp(m, p) : Cloud.signIn(m, p)); } });
document.addEventListener('focusin', e => { if (e.target.matches('.step input, .pi input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])') && !e.target.form) e.target.blur(); });

// ---------- Start ----------
look();
// Über den Rand gezogen: oben die Farbe des Kopfbereichs, unten die der Leiste
addEventListener('scroll', () => document.body.classList.toggle('low', page.scrollTop > (page.scrollHeight - innerHeight) / 2), { passive: true });
new ResizeObserver(() => document.documentElement.style.setProperty('--foot', $('#foot').offsetHeight + 'px')).observe($('#foot'));
// Am Home-Bildschirm des iPhones: iOS legt einen Weichzeichner über den oberen Rand (siehe style.css, .ios)
if (navigator.standalone) document.documentElement.classList.add('ios');
document.addEventListener('touchstart', () => {}, { passive: true }); // damit :active auf iOS wirkt
$('#upd span').textContent = tr('Neue Version ist da.'); $('#upd button').textContent = tr('Jetzt laden');
window.claude?.hot?.snapshot?.(() => ({ tab: ui.tab, editPlan: ui.editPlan, prog: ui.prog }));
try { if (sessionStorage.getItem('workout.tab')) { ui.tab = 'profile'; sessionStorage.removeItem('workout.tab'); } } catch {}
const go = d => { if (d && TABS[d.tab]) Object.assign(ui, d); render(true); };
const empty = !S.plans.length && !S.sessions.length && !S.synced;
if (empty && window.claude?.use) { const t = setTimeout(go, 6000); Store.connect(w => { if (w !== 'status') { S = Store.get(); render(true); } }).finally(() => { clearTimeout(t); go(); }); }
else { if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data); Store.connect(w => { if (w !== 'status') { S = Store.get(); render(true); } }); }

Cloud.start();
try { if (!localStorage.getItem(SEEN) && !S.sessions.length && !S.plans.length && !S.synced) localStorage.setItem(SEEN, VERSION); } catch {}
setTimeout(showNews, 900);

// Als installierte Web-App (GitHub Pages): offline verfügbar machen
if (!window.claude?.use && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">');
  // Neue Version: wird im Hintergrund geladen, danach erscheint der Hinweis. Laufende Trainings bleiben gespeichert.
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { $('#upd').hidden = false; } had = true; });
  navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }), () => {});
  navigator.storage?.persist?.().catch(() => {});
}
}

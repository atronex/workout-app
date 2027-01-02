'use strict'; // wichtig: sonst überschreiben Funktionen wie open() die des Browsers (window.open)
/* Oberfläche. Jeder Bereich ist eine Funktion, die HTML liefert;
   Klicks laufen über data-a (Aktion), Eingaben über data-c (Änderung). */
{
const L = Logic, $ = s => document.querySelector(s);
let S = Store.load();
const ui = { tab: 'train', day: null, q: '', mus: '', prog: null, metric: 'e1rm', range: 365, cmp: false, editPlan: null };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('de-AT', { maximumFractionDigits: 1 });
const fmt = x => x == null ? '' : nf.format(x), kg = x => fmt(x) + '\u00a0kg', r1 = x => Math.round(x * 2) / 2;
const parse = v => { const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(x) ? null : x; };
const dfmt = (ts, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('de-AT', o).format(ts);
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// ---------- Daten ----------
const LIB = new Map(LIBRARY.map(e => [e.id, e]));
const exById = id => { const e = S.ex.find(x => x.id === id) || LIB.get(id); return e && { ...e, ...(S.exo[id] || {}) }; };
// Zählweise bei zwei Seiten: sideOf = so gelten Werte ohne Angabe (z. B. aus dem Import), modeOf = so trägt man gerade ein.
// Jede in der App gespeicherte Übung merkt sich ihre Zählweise (item.side), deshalb bleibt der Verlauf beim Umschalten richtig.
const two = e => !!e && (e.equip === 'pl' || e.equip === 'db' || e.side === true), sideOf = e => e.side ?? e.equip === 'db', modeOf = e => e.mode ?? (e.equip === 'pl' && S.sideDef !== 'auto' ? S.sideDef === 'side' : sideOf(e));
const unitTxt = (e, side) => !two(e) ? 'kg' : e.equip === 'db' ? (side ? 'kg je Hantel' : 'kg für beide') : side ? 'kg pro Seite' : 'kg gesamt';
const conv = (from, to) => from === to ? 1 : to ? 0.5 : 2, r3 = x => x == null ? x : Math.round(x * 1000) / 1000;
const eff = (e, m = modeOf(e)) => two(e) ? { ...e, step: e.step * conv(sideOf(e), m) } : e; // Gewichtsschritt in der Zählweise
L.factor = (id, it) => { const e = exById(id); return two(e) ? conv(it.side ?? sideOf(e), modeOf(e)) : 1; };
const allEx = () => [...S.ex, ...LIBRARY].map(e => exById(e.id));
const exName = id => exById(id)?.name || 'Gelöschte Übung';
const plan = () => S.plans.find(p => p.id === S.plan) || S.plans[0];
const done = () => S.sessions.filter(s => s.end).sort((a, b) => b.start - a.start);
const rootOf = id => exById(id)?.base || id;
const familyOf = id => { const r = rootOf(id); return allEx().filter(e => e.id === r || e.base === r).sort((a, b) => (b.id === r) - (a.id === r)); };
function nextDay() {
  const p = plan(); if (!p?.days.length) return null;
  if (ui.day) { const d = p.days.find(x => x.id === ui.day); if (d) return d; }
  const last = done().find(s => s.planId === p.id && p.days.some(d => d.id === s.dayId));
  return p.days[last ? (p.days.findIndex(d => d.id === last.dayId) + 1) % p.days.length : 0];
}
const schemeTxt = s => `${s.sets} × ${s.min === s.max ? s.min : s.min + '–' + s.max}`;
function mkItem(ex, sch) {
  const e = eff(exById(ex)), g = L.suggest(e, sch, L.historyOf(S.sessions, ex));
  return { ex, ...(two(e) ? { side: modeOf(e) } : {}), sch: { ...sch }, why: g.why, move: g.move, note: '', sets: g.sets.map(s => ({ ...s, p: s.w, t: 'n', done: false })) };
}

// ---------- Gerät zeichnen ----------
const PL = { 25: ['#e5382f', 16, 124], 20: ['#3b7cf0', 15, 124], 15: ['#ffcf24', 13, 112], 10: ['#2fae6b', 12, 98], 5: ['#fff', 9, 74], 2.5: ['#e5382f', 7, 56], 1.25: ['#cdbfd3', 6, 44] };
function gear(ex, w, side = ex && modeOf(ex)) {
  const st = '#cdbfd3', svg = (b, t) => `<svg class="gear" viewBox="0 0 360 130" aria-hidden="true">${b}</svg><p class="load num">${t}</p>`;
  if (!ex) return '';
  if (ex.equip === 'bb' || ex.equip === 'pl' || ex.equip === 'ot') {
    const bar = ex.equip === 'ot' ? 0 : ex.bar ?? 20, p = L.plates((two(ex) && side ? (w || 0) * 2 : w) ?? bar, bar, S.disc), tot = p.out.reduce((a, x) => a + PL[x][1] + 2, 0), k = Math.min(1, 92 / (tot || 1));
    let x = 250, b = `<rect x="6" y="61" width="348" height="8" rx="3" fill="${st}"/><rect x="118" y="62.5" width="124" height="5" fill="#a893b1"/><rect x="242" y="54" width="7" height="22" rx="2" fill="${st}"/><rect x="111" y="54" width="7" height="22" rx="2" fill="${st}"/>`;
    for (const q of p.out) { const [c, pw, h] = PL[q], W = pw * k; for (const X of [x, 360 - x - W]) b += `<rect x="${X}" y="${65 - h / 2}" width="${W}" height="${h}" rx="3" fill="${c}"/><rect x="${X + W * .62}" y="${65 - h / 2 + 3}" width="${W * .2}" height="${h - 6}" fill="#0003"/>`; x += W + 2 * k; }
    return svg(b, ex.equip === 'ot' || (!bar && !w) ? '' : w == null ? `Stange ${kg(bar)}` : p.rest < 0 ? `Leichter als die Stange (${kg(bar)})` : p.out.length ? `Pro Seite ${p.out.map(fmt).join(' + ')}${p.rest ? `, ${kg(p.rest)} nicht ladbar` : ''}` : `Nur die Stange, ${kg(bar)}`);
  }
  if (ex.equip === 'mc' || ex.equip === 'cb') {
    const n = 12, max = Math.max(100, (w || 0) * 1.25), on = w ? Math.max(1, Math.round(w / max * n)) : 0;
    let b = `<rect x="176" y="0" width="8" height="12" fill="${st}"/>`;
    for (let i = 0; i < n; i++) b += `<rect x="110" y="${12 + i * 9.8}" width="140" height="7.8" rx="2" fill="${i < on ? '#fff' : '#5f3a6a'}"/>`;
    if (on) b += `<rect x="238" y="${13.5 + (on - 1) * 9.8}" width="44" height="5" rx="2.5" fill="#ffcf24"/><circle cx="284" cy="${16 + (on - 1) * 9.8}" r="7" fill="#ffcf24"/>`;
    return svg(b, w == null ? '' : `Schritte von ${kg(ex.step)}`);
  }
  if (ex.equip === 'bw') {
    let b = `<rect x="40" y="4" width="280" height="8" rx="3" fill="${st}"/>`;
    for (const x of [120, 240]) b += `<path d="M${x} 12V70" stroke="#a893b1" stroke-width="6"/><circle cx="${x}" cy="92" r="23" fill="none" stroke="#fff" stroke-width="8"/>`;
    if (w) { const c = [...S.disc].sort((a, b) => b - a).find(p => w >= p) || 1.25, R = PL[c][2] * .36; b += `<path d="M180 12V${86 - R}" stroke="${st}" stroke-width="3" stroke-dasharray="6 3"/><circle cx="180" cy="86" r="${R}" fill="${PL[c][0]}"/><circle cx="180" cy="86" r="5" fill="#32143f"/>`; }
    return svg(b, w ? `Körpergewicht plus ${kg(w)}` : 'Nur Körpergewicht');
  }
  if (ex.equip === 'db' && !side && w) w /= 2;
  const h = 34 + Math.min(56, (w || 0) * 1.3), one = (x, y) => `<rect x="${x + 30}" y="${y - 6}" width="70" height="12" fill="#a893b1"/>` + [x, x + 92].map(X => `<rect x="${X}" y="${y - h / 2}" width="38" height="${h}" rx="7" fill="${st}"/><rect x="${X + 24}" y="${y - h / 2 + 4}" width="8" height="${h - 8}" fill="#0002"/>`).join('');
  return svg(one(32, 65) + one(198, 65), !w ? '' : side ? `Zusammen ${kg(w * 2)}` : `Je Hantel ${kg(w)}`);
}

// ---------- Bilder ----------
// Übungen mit eigenem Bild zeigen das Gerät, alle anderen die Figur mit markierten Muskeln.
const HAS = new Set(IMAGES.ex), MAPS = new Set(IMAGES.maps), LOW = new Set(['Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden']), BACK = new Set(['Rücken', 'Trizeps', 'Beinbeuger', 'Gesäß', 'Waden']);
const mapKey = (m, sec = []) => { const k = 'm' + [m, ...[...sec].sort((a, b) => MUSCLES.indexOf(a) - MUSCLES.indexOf(b))].map(x => MUSCLES.indexOf(x)).join('-'); return MAPS.has(k) ? k : MAPS.has('m' + MUSCLES.indexOf(m)) ? 'm' + MUSCLES.indexOf(m) : 'm'; };
const picOf = e => HAS.has(e.id) ? e.id : e.base && !LIB.has(e.id) && HAS.has(e.base) && exById(e.base)?.equip === e.equip ? e.base : null;
const thumb = e => picOf(e) ? `<img class="th" src="img/${picOf(e)}.webp" alt="" loading="lazy" width="64" height="64">`
  : `<img class="th ${LOW.has(e.muscle) ? 'lo' : 'hi'}" src="img/${mapKey(e.muscle, e.sec)}-${BACK.has(e.muscle) ? 'b' : 'f'}.webp" alt="" loading="lazy" width="64" height="64">`;
const figure = e => `<div class="fig">${picOf(e) ? `<img src="img/${picOf(e)}.webp" alt="Darstellung ${esc(e.name)}">` : ''}<div class="maps"><img src="img/${mapKey(e.muscle, e.sec)}-f.webp" alt="Muskeln von vorne"><img src="img/${mapKey(e.muscle, e.sec)}-b.webp" alt="Muskeln von hinten"></div></div>`;
// Figur zum Antippen: zeigt vorne und hinten, IMAGES.hit ordnet jede Stelle einem Muskel zu
const bodyPick = cb => `<div class="body ${ui.mus ? 'set' : ''}" id="body">${['f', 'b'].map(v => `<button data-a="tapBody" data-v="${v}" data-cb="${cb}" aria-label="Muskel auf der Figur wählen, ${v === 'f' ? 'Vorderseite' : 'Rückseite'}"><img src="img/${ui.mus ? mapKey(ui.mus) : 'm'}-${v}.webp" alt=""></button>`).join('')}</div>`;

// ---------- Bausteine ----------
const I = {
  train: '<path d="M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11"/>', ex: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  plans: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', prog: '<path d="M3 20h18M5 15l5-5 4 3 6-8"/>',
  data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', right: '<path d="M9 5l7 7-7 7"/>'
};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const ib = (k, a, label, d = '') => `<button class="ico" data-a="${a}" ${d} aria-label="${label}">${ic(k)}</button>`;
const opts = (o, sel) => (Array.isArray(o) ? o.map(x => [x, x]) : Object.entries(o)).map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
const corner = () => `<div class="corner"><button class="ico me" data-a="profile" aria-label="Profil und Einstellungen">${Cloud.user() ? `<b>${esc((Cloud.user().displayName || Cloud.user().email || '?')[0].toUpperCase())}</b>` : ic('user')}</button><small class="num">v${VERSION}</small></div>`;
const head = t => `<header class="top in"><h1>${t}</h1>${corner()}</header>`;

// ---------- Training: Start ----------
function vHome() {
  const p = plan(), d = nextDay(), log = done(), demo = S.sessions.some(s => s.demo);
  if (!p) return `<section class="field"><header class="top in"><h1>Womit willst du trainieren?</h1>${corner()}</header>
    <div class="in">${gear(LIB.get('bench'), 102.5).replace(/<p class="load.*$/, '')}<p style="padding-block:10px 22px">Nimm eine Vorlage als Ausgangspunkt. Jede Übung, Satzzahl und Pause kannst du danach ändern.</p></div></section>
    <div class="in"><div class="list" style="border:0">${TEMPLATES.map((t, i) => `<button class="li" data-a="tpl" data-i="${i}"><span class="grow"><b>${t.name}</b><small>${t.info}</small></span>${ic2('right')}</button>`).join('')}
    <button class="li" data-a="tpl" data-i="-1"><span class="grow"><b>Eigener Plan</b><small>Leer beginnen und alles selbst zusammenstellen</small></span>${ic2('right')}</button></div>
    <div class="sec row wrap"><button class="btn" data-a="data">Caliber oder Hevy importieren</button><button class="btn" data-a="demo">Mit Beispieldaten ausprobieren</button></div></div>`;
  const items = d ? d.items.filter(i => exById(i.ex)).map(i => ({ i, e: exById(i.ex), g: L.suggest(eff(exById(i.ex)), i, L.historyOf(S.sessions, i.ex)) })) : [];
  const first = items[0], topW = g => Math.max(0, ...g.sets.map(s => s.w || 0)) || null;
  return `<section class="field"><header class="top in"><div><h1>${d ? esc(d.name) : esc(p.name)}</h1><p class="s" style="margin-top:6px">${d ? `Als Nächstes in „${esc(p.name)}“` : 'Dieser Plan hat noch keine Tage.'}</p></div>${corner()}</header>
    <div class="in">${first ? gear(first.e, topW(first.g)).replace(/<p class="load.*$/, '') : ''}
    ${d ? `<ul class="todo num">${items.map(({ i, e, g }) => `<li><span>${esc(e.name)}</span><span class="${g.move === 'up' ? 'up' : ''}">${schemeTxt(i)}${topW(g) ? `, ${kg(topW(g))}` : ''}${g.move === 'up' ? ' ↑' : ''}</span></li>`).join('') || '<li><span>Noch keine Übungen an diesem Tag.</span></li>'}</ul>
    <button class="save" data-a="start" data-id="${d.id}">Training starten</button>` : `<button class="save" data-a="editPlan" data-id="${p.id}">Plan bearbeiten</button>`}</div></section>
  <div class="in">${demo ? `<p class="note" style="margin-top:16px">Du siehst Beispieldaten. <button class="lnk" data-a="demoOff">Beispieldaten entfernen</button></p>` : ''}
  <section class="sec"><h2>Anderer Tag</h2><div class="chips">${p.days.map(x => `<button class="chip" data-a="day" data-id="${x.id}" aria-pressed="${x === d}">${esc(x.name)}</button>`).join('')}<button class="chip" data-a="start" data-id="">Freies Training</button></div></section>
  <section class="sec"><h2>Letzte Trainings</h2>${log.length ? `<div class="list">${log.slice(0, ui.allLog ? 400 : 8).map(s => `<button class="li" data-a="sess" data-id="${esc(s.id)}"><span class="grow"><b>${esc(s.name)}</b><small>${dfmt(s.start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small></span><small class="num">${s.cardio ? cardioTxt(s.cardio) : pl(s.items.reduce((a, i) => a + L.working(i.sets).length, 0), 'Satz', 'Sätze')}</small></button>`).join('')}</div>${log.length > 8 && !ui.allLog ? `<button class="lnk" data-a="allLog">Alle ${log.length} anzeigen</button>` : ''}` : '<p class="s">Nach dem ersten Training erscheint es hier.</p>'}</section><div class="end"></div></div>`;
}
const cardioTxt = c => [c.km && `${nf1.format(c.km)} km`, c.sec && (c.sec < 3600 ? `${Math.round(c.sec / 60)} min` : `${Math.floor(c.sec / 3600)} h ${Math.round(c.sec % 3600 / 60)} min`)].filter(Boolean).join(', ');
const ic2 = k => `<span class="ico" style="width:24px">${ic(k)}</span>`;

// ---------- Training: läuft ----------
const curItem = () => S.cur?.items[S.cur.i], curSet = () => curItem()?.sets[S.cur.k];
const itemDone = it => it.sets.length > 0 && it.sets.every(s => s.done);
function vWork() {
  const c = S.cur, it = curItem(), all = c.items.length && c.items.every(itemDone);
  const top = `<div class="row" style="padding-top:calc(8px + env(safe-area-inset-top,0px))"><span class="grow"><b>${esc(c.name)}</b> <span class="s num" id="clock"></span></span><button class="btn" style="background:#46234f;color:#fff" data-a="finish">Beenden</button></div>
    <div class="chips" id="exs">${c.items.map((x, i) => `<button class="chip ${itemDone(x) ? 'done' : ''}" data-a="goEx" data-i="${i}" ${i === c.i ? 'aria-current="true"' : ''}>${esc(exName(x.ex))}</button>`).join('')}<button class="chip" data-a="addEx">+ Übung</button></div>`;
  if (!it) return `<section class="field"><div class="in">${top}<h1 style="padding-block:40px 20px">Füge deine erste Übung hinzu</h1><button class="save" data-a="addEx">Übung auswählen</button></div></section>`;
  const ex = exById(it.ex) || { name: 'Gelöschte Übung', equip: 'ot', step: 2.5 }, s = curSet(), prev = L.historyOf(S.sessions, it.ex)[0], n = it.sets.filter((x, i) => x.t !== 'w' && i <= c.k).length;
  let wi = 0;
  return `<section class="field"><div class="in">${top}
    <div class="ex"><h1 style="flex:1">${esc(ex.name)}</h1>${ib('swap', 'swap', 'Übung tauschen')}${ib('more', 'exMenu', 'Mehr zu dieser Übung')}</div>
    <div id="gear">${gear(ex, s?.w, it.side)}</div>
    ${s ? `<div class="step ${(s.w ?? 0) >= 100 && s.w % 1 ? 'long' : ''}"><div><button data-a="adj" data-f="w" data-d="-1" aria-label="Weniger Gewicht">−</button><input id="w" data-c="w" inputmode="decimal" autocomplete="off" value="${fmt(s.w)}" placeholder="–"><button data-a="adj" data-f="w" data-d="1" aria-label="Mehr Gewicht">+</button>${two(ex) ? `<div class="mode" role="group" aria-label="Gewicht gilt">${[[true, ex.equip === 'db' ? 'je Hantel' : 'pro Seite'], [false, ex.equip === 'db' ? 'beide' : 'gesamt']].map(([m, t]) => `<button data-a="mode" data-m="${m}" aria-pressed="${(it.side ?? modeOf(ex)) === m}">${t}</button>`).join('')}</div>` : `<label for="w">${ex.equip === 'bw' ? 'kg extra' : 'kg'}</label>`}</div>
    <div><button data-a="adj" data-f="r" data-d="-1" aria-label="Weniger Wiederholungen">−</button><input id="r" data-c="r" inputmode="numeric" autocomplete="off" value="${s.r ?? ''}"><button data-a="adj" data-f="r" data-d="1" aria-label="Mehr Wiederholungen">+</button><label for="r">Wdh., Ziel ${it.sch.min === it.sch.max ? it.sch.min : it.sch.min + '–' + it.sch.max}</label></div></div>
    <button class="save" ${s.done && !all ? 'style="background:#fff"' : ''} data-a="${all ? 'finish' : 'saveSet'}">${all ? 'Training abschließen' : s.done ? 'Weiter zum nächsten Satz' : s.t === 'w' ? 'Aufwärmsatz abhaken' : `Satz ${n} abhaken`}</button>
    <p class="why">${esc(it.why)}</p>` : ''}</div></section>
  <div class="in"><table class="sets"><thead><tr><th>Satz</th><th>Letztes Mal</th><th>Heute</th><th></th></tr></thead><tbody>${it.sets.map((x, i) => {
    const p = x.t === 'w' ? null : prev?.sets[wi]; if (x.t !== 'w') wi++;
    return `<tr class="${i === c.k ? 'now' : ''}"><td><button class="pick" data-a="goSet" data-i="${i}">${x.t === 'w' ? 'Aufw.' : wi}</button></td><td class="s">${p ? `${fmt(p.w)} × ${p.r}` : '–'}</td><td><button class="pick ${x.done ? 'yes' : 'open'}" data-a="goSet" data-i="${i}">${x.w == null ? '–' : fmt(x.w)} × ${x.r}</button></td><td><button class="tick" data-a="tick" data-i="${i}" aria-pressed="${x.done}" aria-label="Satz ${i + 1} erledigt"><i>✓</i></button></td></tr>`; }).join('')}</tbody></table>
    <div class="row wrap" style="padding-block:12px"><button class="btn" data-a="addSet">+ Satz</button>${it.sets.length > 1 ? '<button class="btn" data-a="delSet">Satz entfernen</button>' : ''}${!it.sets.some(x => x.t === 'w' || x.done) && ex.equip !== 'bw' && it.sets[0]?.w && !L.isRamp(it.sets) ? '<button class="btn" data-a="warm">Aufwärmsätze einfügen</button>' : ''}</div>
    <label>Notiz<input id="note" data-c="note" value="${esc(it.note)}" placeholder="z. B. Sitzhöhe 4, Griff eng" autocomplete="off"></label>${lastNote(it)}<div class="end"></div></div>`;
}
function lastNote(it) {
  for (const s of done()) { const x = s.items.find(i => i.ex === it.ex && i.note); if (x) return `<p class="s" style="padding-top:8px">Notiz vom ${dfmt(s.start, { day: 'numeric', month: 'short' })}: ${esc(x.note)}</p>`; }
  return '';
}

// ---------- Übungen ----------
function exRows(cb) {
  const q = L.norm(ui.q), mine = new Set([...S.plans.flatMap(p => p.days.flatMap(d => d.items.map(i => i.ex))), ...(S.cur?.items.map(i => i.ex) || [])]);
  const match = e => (q ? true : !ui.mus || e.muscle === ui.mus) && (!q || L.norm(e.name + ' ' + EQUIP[e.equip] + ' ' + (e.en || []).join(' ')).includes(q));
  const hit = e => match(e) && (q || ui.all || CORE.has(e.id) || mine.has(e.id) || !LIB.has(e.id));
  const all = allEx(), more = q || ui.all ? 0 : all.filter(e => match(e) && !hit(e)).length, rows = [], seen = new Set();
  const row = (e, sub) => { seen.add(e.id); rows.push(`<button class="li ${sub ? 'sub' : ''}" data-a="${cb}" data-id="${esc(e.id)}">${thumb(e)}<span class="grow"><b>${esc(e.name)}</b><small>${esc(e.muscle)}, ${EQUIP[e.equip]}${sub ? `, Variante von ${esc(exName(e.base))}` : ''}</small></span></button>`); };
  all.filter(e => !e.base || !exById(e.base)).sort((a, b) => a.name.localeCompare(b.name, 'de')).forEach(e => { const h = hit(e); if (h) row(e); all.filter(v => v.base === e.id && hit(v)).forEach(v => row(v, h)); });
  return (rows.join('') || '<p class="s" style="padding-block:16px">Keine Übung gefunden.</p>') + (ui.q.trim() ? `<button class="li" data-a="newEx" data-name="${esc(ui.q.trim())}" data-cb="${cb}"><span class="grow"><b>„${esc(ui.q.trim())}“ neu anlegen</b></span></button>` : '') + (more ? `<button class="li" data-a="allEx" data-cb="${cb}"><span class="grow"><b>${more} weitere anzeigen</b><small>Seltenere Übungen${ui.mus ? ` für ${esc(ui.mus)}` : ''}</small></span></button>` : '');
}
const exFilter = cb => `<input id="q" data-c="q" data-cb="${cb}" type="search" value="${esc(ui.q)}" placeholder="Übung suchen" aria-label="Übung suchen" autocomplete="off">${bodyPick(cb)}<div class="chips" style="padding-block:10px">${['', ...MUSCLES].map(m => `<button class="chip" data-a="mus" data-m="${m}" data-cb="${cb}" aria-pressed="${ui.mus === m}">${m || 'Alle'}</button>`).join('')}</div><div class="list" id="exlist">${exRows(cb)}</div>`;
const vEx = () => `${head('Übungen')}<div class="in"><button class="btn main wide" style="margin-bottom:12px" data-a="newEx" data-name="">Neue Übung anlegen</button>${exFilter('exInfo')}<div class="end"></div></div>`;

// ---------- Pläne ----------
function vPlans() {
  const p = S.plans.find(x => x.id === ui.editPlan);
  if (!p) return `${head('Pläne')}<div class="in">${S.plans.length ? `<div class="list">${S.plans.map(x => `<div class="li"><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.days.map(d => d.name).join(', ') || 'Noch keine Tage')}</small></span>${x === plan() ? '<small>Aktiv</small>' : `<button class="btn" data-a="usePlan" data-id="${x.id}">Aktivieren</button>`}<button class="btn" data-a="editPlan" data-id="${x.id}">Bearbeiten</button></div>`).join('')}</div>` : ''}
    <section class="sec"><h2>Neuer Plan</h2><div class="list">${L.derivePlan(S.sessions, exById).length > 1 ? '<button class="li" data-a="fromLog"><span class="grow"><b>Aus meinen letzten Trainings</b><small>Übernimmt wiederkehrende Tage mit Übungen und Sätzen</small></span></button>' : ''}${TEMPLATES.map((t, i) => `<button class="li" data-a="tpl" data-i="${i}"><span class="grow"><b>${t.name}</b><small>${t.info}</small></span></button>`).join('')}<button class="li" data-a="tpl" data-i="-1"><span class="grow"><b>Leerer Plan</b></span></button></div></section></div>`;
  return `<header class="top in"><h1>Plan bearbeiten</h1><button class="btn main" data-a="editPlan" data-id="">Fertig</button></header><div class="in"><label>Name des Plans<input id="pn" data-c="pname" value="${esc(p.name)}"></label>
  ${p.days.map((d, di) => `<section class="sec"><div class="row"><input id="dn${di}" aria-label="Name des Tages" data-c="dname" data-d="${di}" value="${esc(d.name)}" style="font-weight:700;font-size:18px">${ib('up', 'dayUp', 'Tag nach oben', `data-d="${di}"`)}${ib('x', 'dayDel', 'Tag löschen', `data-d="${di}"`)}</div>
    ${d.items.map((it, i) => `<div class="pi"><div class="row">${exById(it.ex) ? thumb(exById(it.ex)) : ''}<b class="grow">${esc(exName(it.ex))}</b>${ib('swap', 'pSwap', 'Übung ersetzen', `data-d="${di}" data-i="${i}"`)}${ib('up', 'pUp', 'Nach oben', `data-d="${di}" data-i="${i}"`)}${ib('x', 'pDel', 'Übung entfernen', `data-d="${di}" data-i="${i}"`)}</div>
      <div class="f num">${[['sets', 'Sätze'], ['min', 'Wdh. ab'], ['max', 'bis'], ['rest', 'Pause s']].map(([k, t]) => `<label>${t}<input id="p${di}-${i}-${k}" data-c="pnum" data-d="${di}" data-i="${i}" data-k="${k}" inputmode="numeric" value="${it[k]}"></label>`).join('')}</div></div>`).join('')}
    <button class="btn" style="margin-top:12px" data-a="pAdd" data-d="${di}">+ Übung</button></section>`).join('')}
  <div class="sec row wrap"><button class="btn main" data-a="dayAdd">+ Trainingstag</button><button class="btn" data-a="planCopy">Plan kopieren</button><button class="btn bad" data-a="planDel">Plan löschen</button></div><div class="end"></div></div>`;
}

// ---------- Fortschritt ----------
const METRIC = { e1rm: 'Geschätztes 1RM', top: 'Schwerster Satz', vol: 'Volumen', reps: 'Meiste Wiederholungen' };
function progEx() {
  if (ui.prog && exById(ui.prog)) return ui.prog;
  const n = {}; S.sessions.forEach(s => s.items.forEach(i => { n[i.ex] = (n[i.ex] || 0) + 1; }));
  return Object.entries(n).filter(([k]) => exById(k)).sort((a, b) => b[1] - a[1])[0]?.[0];
}
let series = [];
function vProg() {
  const id = progEx();
  if (!id) return `${head('Fortschritt')}<div class="in"><p>Sobald du trainiert oder alte Daten importiert hast, siehst du hier deine Entwicklung je Übung und die Sätze pro Muskel.</p><div class="row wrap" style="padding-top:16px"><button class="btn main" data-a="data">Daten importieren</button><button class="btn" data-a="demo">Beispieldaten laden</button></div></div>`;
  const ex = exById(id), noW = ex.assist || ex.equip === 'bw' && !L.historyOf(S.sessions, id).some(h => h.sets.some(s => s.w)), met = noW ? 'reps' : ui.metric, unit = met === 'reps' ? 'Wdh.' : unitTxt(ex, modeOf(ex));
  const fam = familyOf(id).filter(e => e.id === id || L.historyOf(S.sessions, e.id).length), from = ui.range ? Date.now() - ui.range * L.DAY : 0;
  series = (ui.cmp && fam.length > 1 ? fam : [ex]).slice(0, 3).map((e, i) => ({ e, c: `var(--s${i + 1})`, pts: L.trend(S.sessions, e.id, met).filter(p => p.ts >= from) }));
  const b = L.bests(S.sessions, id), ws = L.weekStart(Date.now()), week = L.muscleSets(S.sessions, exById, ws, Infinity), prev = L.muscleSets(S.sessions, exById, ws - 28 * L.DAY, ws);
  const ms = MUSCLES.filter(m => week[m] || prev[m]), mx = Math.max(12, ...ms.map(m => Math.max(week[m] || 0, (prev[m] || 0) / 4))), day = { day: 'numeric', month: 'short', year: '2-digit' };
  const hist = L.historyOf(S.sessions, id);
  return `${head('Fortschritt')}<div class="in"><button class="btn wide row" style="justify-content:space-between" data-a="progPick"><span>${esc(ex.name)}</span>${ic2('down')}</button>
   ${noW ? '' : `<div class="chips" style="padding-top:12px">${Object.entries(METRIC).map(([k, t]) => `<button class="chip" data-a="metric" data-k="${k}" aria-pressed="${met === k}">${t}</button>`).join('')}</div>`}
   <div class="chips">${[[90, '3 Monate'], [365, '1 Jahr'], [0, 'Alles']].map(([k, t]) => `<button class="chip" data-a="range" data-k="${k}" aria-pressed="${ui.range === k}">${t}</button>`).join('')}${fam.length > 1 ? `<button class="chip" data-a="cmp" aria-pressed="${ui.cmp}">Varianten vergleichen</button>` : ''}</div>
   <div class="plot" data-unit="${unit}"><svg id="plot" role="img" aria-label="Verlauf ${esc(METRIC[met])}"></svg></div><p class="tip num" id="tip"></p>
   ${series.length > 1 ? `<p class="leg">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.e.name)}</span>`).join('')}</p>` : ''}
   <div class="best num" style="margin-top:12px">${[[ex.assist ? 'Meiste Hilfe' : 'Schwerster Satz', b.w && b.w.w ? kg(b.w.w) : '–', b.w && b.w.w ? `× ${b.w.r}, ${dfmt(b.w.ts, day)}` : ''], ['Bestes 1RM', b.e && !noW ? kg(r1(b.e.e)) : '–', b.e && !noW ? `${fmt(b.e.w)} × ${b.e.r}, ${dfmt(b.e.ts, day)}` : ''], ['Meiste Wdh.', b.r ? b.r.r : '–', b.r ? `${b.r.w ? kg(b.r.w) + ', ' : ''}${dfmt(b.r.ts, day)}` : '']].map(([t, v, s]) => `<div><small>${t}</small><b>${v}</b><small>${s}</small></div>`).join('')}</div>
   <details><summary>Alle Einheiten als Tabelle</summary><table class="tb"><tr><th>Datum</th><th>Sätze</th></tr>${hist.slice(0, 200).map(h => `<tr><td>${dfmt(h.ts, day)}</td><td>${h.sets.map(s => `${fmt(s.w)}×${s.r}`).join(', ')}</td></tr>`).join('')}</table></details>
   <p class="s"><b>1RM</b> ist das Gewicht, das du voraussichtlich genau einmal schaffst. Die App berechnet es selbst aus Gewicht und Wiederholungen jedes Satzes (Epley-Formel), auch bei neuen Übungen ohne Import. Sätze über 15 Wiederholungen zählen dafür nicht.</p>
   <section class="sec"><h2>Sätze pro Muskel diese Woche</h2><p class="s" style="margin:-4px 0 8px">Der Strich zeigt den Wochenschnitt der vier Wochen davor. Hilfsmuskeln zählen halb.</p>${ms.map(m => `<div class="bar num" title="${m}: ${fmt(week[m] || 0)} Sätze, Schnitt ${fmt(Math.round((prev[m] || 0) / 4 * 10) / 10)}"><span>${m}</span><div><i style="width:${(week[m] || 0) / mx * 100}%"></i>${prev[m] ? `<u style="left:${prev[m] / 4 / mx * 100}%"></u>` : ''}</div><span>${fmt(week[m] || 0)}</span></div>`).join('')}</section><div class="end"></div></div>`;
}
function drawPlot(hover) {
  const el = $('#plot'); if (!el) return;
  const W = el.clientWidth, H = el.clientHeight, all = series.flatMap(s => s.pts), unit = el.parentNode.dataset.unit, tip = $('#tip');
  if (!W) return; el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!all.length) { el.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Keine Werte in diesem Zeitraum</text>`; tip.textContent = ''; return; }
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
  tip.textContent = mark ? `${dfmt(mark.p.ts, { day: 'numeric', month: 'short', year: 'numeric' })}: ${fmt(r1(mark.p.v))} ${unit}${series.length > 1 ? `, ${mark.s.e.name}` : ''}` : 'Tippe auf die Linie, um einzelne Werte zu sehen.';
  el.onpointermove = el.onpointerdown = e => { const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 1e9;
    for (const s of series) for (const p of s.pts) { const d = Math.abs(X(p.ts) - x) + Math.abs(Y(p.v) - y) * .15; if (d < bd) { bd = d; best = { s, p }; } } if (best) drawPlot(best); };
  el.onpointerleave = () => drawPlot();
}
const rs = new ResizeObserver(() => drawPlot());

// ---------- Profil und Einstellungen ----------
const REST = [45, 60, 75, 90, 120, 150, 180, 240];
function vProfile() {
  const u = Cloud.user(), st = Cloud.state();
  const acc = u ? `<div class="acc"><span class="ava">${esc((u.displayName || u.email || '?')[0].toUpperCase())}</span><div class="grow"><b>${esc(u.displayName || u.email)}</b>${u.displayName ? `<small>${esc(u.email)}</small>` : ''}<small id="syn">${st === 'sync' ? 'Wird abgeglichen.' : Store.status()}</small></div></div><div class="row wrap"><button class="btn" data-a="syncNow">Jetzt abgleichen</button><button class="btn" data-a="logout">Abmelden</button></div>`
    : Cloud.pending() ? `<p class="note">${st === 'offline' ? 'Gerade keine Verbindung zu deinem Konto. Du kannst normal trainieren, der Abgleich folgt.' : 'Dein Konto wird verbunden.'}</p>`
    : Cloud.available() ? `<p>Mit einem Konto sind Pläne und Trainings auf jedem Gerät gleich, und nichts geht verloren.</p><div class="row wrap" style="padding-top:12px"><button class="btn main" data-a="login">Anmelden oder registrieren</button></div>`
    : `<p class="note">${Store.status()}</p>`;
  return `<header class="top in"><h1>Profil</h1><button class="btn main" data-a="profileEnd">Fertig</button></header><div class="in">
    <section class="sec" style="padding-top:0"><h2>${u ? 'Konto' : 'Speicherung'}</h2>${acc}</section>
    <section class="sec"><h2>Training</h2><div class="stack">
      <div><b>Scheiben in meinem Gym</b><p class="s" style="padding-bottom:8px">Damit rechnet die App aus, was pro Seite drauf muss.</p><div class="row wrap" style="gap:8px">${[25, 20, 15, 10, 5, 2.5, 1.25].map(p => `<button class="chip num" data-a="disc" data-p="${p}" aria-pressed="${S.disc.includes(p)}"><i class="dot" style="background:${PL[p][0]}"></i>${fmt(p)}</button>`).join('')}</div></div>
      <label>Geräte mit Scheiben eintragen<select id="set-side" data-c="set" data-k="sideDef">${opts({ auto: 'Je nach Übung', side: 'Immer pro Seite', total: 'Immer gesamt' }, S.sideDef)}</select></label>
      <label>Pause für neu hinzugefügte Übungen<select id="set-rest" data-c="set" data-k="restDef">${opts(Object.fromEntries(REST.map(x => ['s' + x, mmss(x) + ' min'])), 's' + S.restDef)}</select></label>
      <label class="row" style="color:var(--ink);font-size:16px"><input id="snd" data-c="sound" type="checkbox" ${S.sound ? 'checked' : ''} style="width:24px;min-height:24px;margin:0">Ton am Ende der Pause</label><p class="s" style="margin-top:-8px">Der Ton spielt nur, solange die App offen ist.</p></div></section>
    ${u ? `<section class="sec"><h2>Abgleich prüfen</h2><p class="s">Auf diesem Gerät: ${pl(done().length, 'Training', 'Trainings')}${done().length ? `, das letzte vom ${new Date(Math.max(...done().map(s => s.start))).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}.<br>Im Konto: ${pl(Store.remote(), 'Training', 'Trainings')}.<br>Konto-Kennung: ${esc(u.uid.slice(0, 6))}${Store.why() ? `<br>Fehler: ${esc(Store.why())}` : ''}</p></section>` : ''}
    <section class="sec"><h2>Daten</h2><p class="s" style="padding-bottom:10px">${pl(done().length, 'Training', 'Trainings')}, ${pl(S.plans.length, 'Plan', 'Pläne')}, ${pl(S.ex.length, 'eigene Übung', 'eigene Übungen')}.</p><div class="row wrap"><button class="btn" data-a="data">Import und Backup</button></div></section>
    ${u ? '<section class="sec"><button class="btn bad" data-a="delAcc">Konto löschen</button></section>' : ''}
    <p class="s" style="padding-top:24px">Version ${VERSION} (Jahr, Monat, Tag, Buchstabe ab dem zweiten Update des Tages)</p><div class="end"></div></div>`;
}
let authMode = 'in';
function loginSheet(msg = '', mail = $('#a-mail')?.value || '') {
  const up = authMode === 'up';
  open(up ? 'Konto erstellen' : 'Anmelden', `<div class="stack"><button class="btn wide" id="a-g" data-a="google" disabled>Mit Google fortfahren</button><p class="or"><span>oder mit E-Mail</span></p>
    <form data-f="auth" class="stack"><label>E-Mail<input id="a-mail" name="email" type="email" autocomplete="username" required value="${esc(mail)}"></label><label>Passwort<input id="a-pw" name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required></label>
    <p class="err" id="a-err" role="alert">${esc(msg)}</p><button class="btn main" id="a-go">${up ? 'Konto erstellen' : 'Anmelden'}</button></form>
    <div class="row wrap"><button class="lnk" data-a="authMode" data-m="${up ? 'in' : 'up'}">${up ? 'Ich habe schon ein Konto' : 'Neues Konto erstellen'}</button>${up ? '' : '<button class="lnk" data-a="resetPw">Passwort vergessen</button>'}</div>
    ${up ? '<p class="s">Gespeichert werden deine E-Mail-Adresse und deine Trainingsdaten in Firebase, einem Dienst von Google. In der App siehst nur du sie, der Betreiber könnte sie technisch einsehen. Du kannst das Konto jederzeit im Profil löschen.</p>' : ''}</div>`);
  Cloud.load().then(() => { const b = $('#a-g'); if (b) b.disabled = false; }, e => { const x = $('#a-err'); if (x) x.textContent = Cloud.message(e); });
}
async function auth(fn) {
  const err = $('#a-err'), btns = sheet.querySelectorAll('.btn'); if (err) err.textContent = ''; btns.forEach(b => { b.disabled = true; });
  try { await fn(); close(); toast('Angemeldet. Deine Daten werden abgeglichen.'); } catch (e) { const x = $('#a-err'); if (x) x.textContent = Cloud.message(e); btns.forEach(b => { b.disabled = false; }); }
}
Cloud.onChange(data => { if (data) S = Store.get(); const a = document.activeElement; if (data || ui.tab === 'profile') { if (!data || !a?.matches?.('input,select,textarea') || sheet.contains(a)) render(true); } });

// ---------- Darstellen ----------
const TABS = { train: 'Training', ex: 'Übungen', plans: 'Pläne', prog: 'Fortschritt' };
function render(keep) {
  const m = $('#main'), y = m.scrollTop;
  m.innerHTML = ui.tab === 'train' ? (S.cur ? vWork() : vHome()) : ui.tab === 'ex' ? vEx() : ui.tab === 'plans' ? vPlans() : ui.tab === 'profile' ? vProfile() : vProg();
  m.scrollTop = keep ? y : 0;
  $('#nav').innerHTML = Object.entries(TABS).map(([k, t]) => `<button data-a="tab" data-k="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(k)}${t}</button>`).join('');
  if (ui.tab === 'prog') { rs.disconnect(); if ($('#plot')) rs.observe($('#plot')); drawPlot(); }
  const c = $('#exs [aria-current]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 16;
  tick(); wake();
}
const sheet = $('#sheet');
function open(title, body) {
  sheet.innerHTML = `<div class="sh"><h2>${esc(title)}</h2>${ib('x', 'close', 'Schließen')}</div><div class="sb">${body}</div>`;
  if (!sheet.open) sheet.showModal(); sheet.querySelector('.sb').scrollTop = 0;
}
const close = () => sheet.open && sheet.close();
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
let tt = 0, undoFn = null;
function toast(msg, undo) {
  const t = $('#toast'); undoFn = undo || null; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Rückgängig</button>' : ''}`; t.hidden = false;
  (sheet.open ? sheet : document.body).append(t); clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3200);
}
sheet.addEventListener('close', () => document.body.append($('#toast')));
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
    el.innerHTML = `<div class="fill"></div><div class="row"><strong role="timer"></strong><span class="grow" style="padding-left:8px;font-weight:600">${over ? 'Pause vorbei' : 'Pause'}</span>${over ? '' : '<button data-a="restAdj" data-d="-15">−15</button><button data-a="restAdj" data-d="15">+15</button>'}<button data-a="restEnd">${over ? 'Ausblenden' : 'Überspringen'}</button></div>`;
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
  ui.mus = m; ui.q = ''; $('#q').value = ''; $('#body').outerHTML = bodyPick(cb);
  document.querySelectorAll('[data-a=mus]').forEach(c => { const on = c.dataset.m === m; c.setAttribute('aria-pressed', on); if (on) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 16; });
  $('#exlist').innerHTML = exRows(cb);
}
function pick(title, cb, before = '', mus = '') { pickCb = cb; ui.q = ''; ui.mus = mus; ui.all = false; open(title, before + exFilter('picked')); }
function exForm(e, cb) {
  formCb = { e, cb };
  const lib = LIB.has(e.id), bases = allEx().filter(x => !x.base && x.id !== e.id).sort((a, b) => a.name.localeCompare(b.name, 'de')), hasKids = e.id && allEx().some(x => x.base === e.id);
  open(e.id ? 'Übung bearbeiten' : e.base ? 'Variante anlegen' : 'Übung anlegen', `<div class="stack">${lib ? `<h3>${esc(e.name)}</h3>` : `<label>Name<input id="f-name" value="${esc(e.name || '')}" placeholder="${e.base ? esc(exName(e.base)) + ', Gerät im Hotel' : 'z. B. Latzug Maschine Technogym'}" autocomplete="off"></label>
    ${hasKids ? '' : `<label>Variante von<select id="f-base"><option value="">Eigenständige Übung</option>${bases.map(b => `<option value="${esc(b.id)}"${b.id === e.base ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>`}
    <div class="grid2"><label>Hauptmuskel<select id="f-muscle">${opts(MUSCLES, e.muscle || 'Brust')}</select></label><label>Gerät<select id="f-equip">${opts(EQUIP, e.equip || 'mc')}</select></label></div>`}
    <div class="grid2"><label>Kleinster Gewichtsschritt, kg<input id="f-step" inputmode="decimal" value="${fmt(e.step ?? 2.5)}"></label><label>Stangengewicht, kg<input id="f-bar" inputmode="decimal" value="${fmt(e.bar ?? 20)}"></label></div>
    ${lib && (e.equip === 'bb' || e.equip === 'bw') ? '' : `<label>Importierte Gewichte gelten<select id="f-side">${opts({ '': 'Üblich fürs Gerät', side: 'Pro Seite oder je Hantel', total: 'Gesamt' }, e.side == null ? (lib && two(e) ? (sideOf(e) ? 'side' : 'total') : '') : e.side ? 'side' : 'total')}</select></label>`}
    <label>Steigerung<select id="f-rule">${opts(RULES, e.rule || 'double')}</select></label>
    <p class="s">Jede Übung und jede Variante hat ihre eigene Historie. So bleiben Werte von verschiedenen Geräten getrennt.</p>
    <button class="btn main" data-a="exSave">${e.id ? 'Änderungen speichern' : 'Übung anlegen'}</button></div>`);
}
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
  tab(d) { ui.tab = d.k; ui.q = ''; ui.mus = ''; ui.all = false; if (d.k !== 'plans') ui.editPlan = null; render(); },
  profile() { ui.back = ui.tab; ui.tab = 'profile'; render(); }, profileEnd() { ui.tab = TABS[ui.back] ? ui.back : 'train'; render(); },
  disc(d) { const p = +d.p; if (S.disc.includes(p)) { if (S.disc.length > 1) S.disc = S.disc.filter(x => x !== p); } else S.disc = [...S.disc, p].sort((a, b) => b - a); Store.save(); render(true); },
  login() { authMode = 'in'; loginSheet(); }, authMode(d) { authMode = d.m; loginSheet(); }, google() { auth(Cloud.google); },
  async resetPw() {
    const m = $('#a-mail').value.trim(), x = $('#a-err'); if (!m) { x.textContent = 'Trage zuerst deine E-Mail-Adresse ein.'; return $('#a-mail').focus(); }
    try { await Cloud.reset(m); x.textContent = 'Wenn es ein Konto mit dieser Adresse gibt, kommt gleich eine E-Mail zum Zurücksetzen.'; } catch (e) { x.textContent = Cloud.message(e); }
  },
  async syncNow() { toast(await Store.sync() ? 'Abgeglichen' : 'Der Abgleich klappt gerade nicht.'); if (ui.tab === 'profile') render(true); },
  async logout(d) {
    if (d.force !== '1' && !await Store.flush()) return open('Noch nicht alles gesichert', '<div class="stack"><p>Ein Teil deiner Daten ist noch nicht im Konto, wahrscheinlich fehlt die Verbindung. Beim Abmelden würde er verloren gehen.</p><button class="btn main" data-a="close">Angemeldet bleiben</button><button class="btn bad" data-a="logout" data-force="1">Trotzdem abmelden</button></div>');
    if (await Cloud.signOut(d.force === '1')) { S = Store.get(); close(); ui.tab = 'train'; render(); toast('Abgemeldet. Deine Daten liegen in deinem Konto.'); }
  },
  delAcc() { open('Konto löschen', '<div class="stack"><p>Dein Konto und alle Daten darin werden gelöscht. Auf diesem Gerät bleiben deine Trainings erhalten, auf anderen Geräten nicht unbedingt. Sichere am besten vorher ein Backup.</p><p class="err" id="a-err" role="alert"></p><button class="btn" data-a="close">Abbrechen</button><button class="btn bad" data-a="delAccYes">Konto endgültig löschen</button></div>'); },
  async delAccYes(d, el) { el.disabled = true; try { await Cloud.remove(); S = Store.get(); close(); render(); toast('Konto gelöscht'); } catch (e) { el.disabled = false; $('#a-err').textContent = Cloud.message(e); } },
  reload() { location.reload(); }, close, undo() { const f = undoFn; $('#toast').hidden = true; f?.(); },
  day(d) { ui.day = d.id; render(true); }, allLog() { ui.allLog = true; render(true); },
  tpl(d) {
    const t = TEMPLATES[+d.i], p = t ? { id: uid(), name: t.name, days: t.days.map(([name, ...x]) => ({ id: uid(), name, items: x.map(([ex, sets, min, max, rest]) => ({ ex, sets, min, max, rest })) })) } : { id: uid(), name: 'Mein Plan', days: [{ id: uid(), name: 'Tag 1', items: [] }] };
    const first = !S.plans.length; S.plans.push(p); if (first) S.plan = p.id; Store.save();
    if (!t || ui.tab === 'plans') { ui.tab = 'plans'; ui.editPlan = p.id; } render();
  },
  start(d) {
    const p = plan(), day = p?.days.find(x => x.id === d.id);
    S.cur = { id: uid(), start: Date.now(), planId: day ? p.id : null, dayId: day?.id || null, name: day?.name || 'Freies Training', i: 0, k: 0, items: (day?.items || []).filter(i => exById(i.ex)).map(({ ex, ...sch }) => mkItem(ex, sch)) };
    S.rest = null; ui.day = null; Store.save(); render();
  },
  goEx(d) { S.cur.i = +d.i; const k = curItem().sets.findIndex(s => !s.done); S.cur.k = k < 0 ? 0 : k; Store.save(); render(true); },
  goSet(d) { S.cur.k = +d.i; Store.save(); render(true); },
  adj(d) {
    const s = curSet(), ex = eff(exById(curItem().ex), curItem().side), dir = +d.d;
    if (d.f === 'r') s.r = Math.max(1, (s.r || 0) + dir); else s.w = Math.max(0, Math.round(((s.w ?? (dir > 0 && ex.equip === 'bb' ? (ex.bar ?? 20) - ex.step : 0)) + dir * ex.step) * 100) / 100);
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
    if (s.w == null) { toast('Trage zuerst das Gewicht ein.'); return $('#w').focus(); }
    if (!(s.r > 0)) { toast('Trage die Wiederholungen ein.'); return $('#r').focus(); }
    const pr = s.t !== 'w' && setPr(it.ex, s);
    s.done = true; s.ts = Date.now();
    if (s.t !== 'w') it.sets.forEach((x, i) => { if (i > S.cur.k && !x.done && x.t !== 'w' && x.p === s.p) x.w = s.w; });
    const rest = s.t === 'w' ? Math.min(60, it.sch.rest) : it.sch.rest; advance();
    S.rest = rest && !S.cur.items.every(itemDone) ? { until: Date.now() + rest * 1000, total: rest } : null; $('#rest').hidden = true;
    Store.save(); render(true); $('#main').scrollTop = 0; if (pr) toast(`Neue Bestleistung: geschätztes 1RM ${kg(r1(pr))}`);
  },
  tick(d) { const s = curItem().sets[+d.i]; if (s.done) { s.done = false; S.cur.k = +d.i; Store.save(); render(true); } else { S.cur.k = +d.i; A.saveSet(); } },
  addSet() { const it = curItem(), l = it.sets.at(-1); it.sets.push({ w: l?.w ?? null, p: l?.p ?? null, r: l?.r ?? it.sch.min, t: 'n', done: false }); S.cur.k = it.sets.length - 1; Store.save(); render(true); },
  delSet() { const it = curItem(), k = S.cur.k; undoable('Satz entfernt', () => { it.sets.splice(k, 1); S.cur.k = Math.max(0, Math.min(k, it.sets.length - 1)); }); },
  warm() { const it = curItem(), w = L.warmups(it.sets[0].w, eff(exById(it.ex), it.side)); it.sets.unshift(...w.map(x => ({ ...x, t: 'w', done: false }))); S.cur.k = 0; Store.save(); render(true); },
  addEx() { pick('Übung hinzufügen', id => { S.cur.items.push(mkItem(id, { sets: 3, min: 8, max: 12, rest: S.restDef })); S.cur.i = S.cur.items.length - 1; S.cur.k = 0; close(); Store.save(); render(); }); },
  swap() {
    const id = curItem().ex, fam = familyOf(id).filter(e => e.id !== id);
    pick('Übung tauschen', swapTo, `<p class="s" style="padding-bottom:10px">Gerät besetzt oder anders? Lege eine Variante an, dann bleibt die Historie von ${esc(exName(id))} sauber.</p><div class="row wrap" style="padding-bottom:14px"><button class="btn main" data-a="variant" data-id="${esc(id)}" data-cb="picked">Neue Variante anlegen</button>${fam.map(e => `<button class="btn" data-a="picked" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}</div>`, exById(id)?.muscle);
  },
  exMenu() {
    const it = curItem();
    open(exName(it.ex), `<div class="stack">${exById(it.ex) ? figure(exById(it.ex)) : ''}<div class="pi" style="border:0;padding:0"><div class="f num">${[['sets', 'Sätze'], ['min', 'Wdh. ab'], ['max', 'bis'], ['rest', 'Pause s']].filter(x => x[0] !== 'sets').map(([k, t]) => `<label>${t}<input id="m-${k}" data-c="sch" data-k="${k}" inputmode="numeric" value="${it.sch[k]}"></label>`).join('')}</div></div>
      <div class="row wrap"><button class="btn" data-a="exEdit" data-id="${esc(it.ex)}">Schritt und Steigerung</button><button class="btn" data-a="exProg" data-id="${esc(it.ex)}">Fortschritt ansehen</button></div><button class="btn bad" data-a="rmEx">Übung aus diesem Training entfernen</button></div>`);
  },
  rmEx() { close(); undoable('Übung entfernt', () => { S.cur.items.splice(S.cur.i, 1); S.cur.i = Math.max(0, Math.min(S.cur.i, S.cur.items.length - 1)); const k = curItem()?.sets.findIndex(s => !s.done) ?? 0; S.cur.k = Math.max(0, k); }); },
  finish() {
    const c = S.cur, sets = c.items.flatMap(i => L.working(i.sets)), openN = c.items.reduce((a, i) => a + i.sets.filter(s => !s.done).length, 0), vol = sets.reduce((a, s) => a + (s.w || 0) * s.r, 0);
    const sw = c.planId && c.items.some(i => i.from && i.sets.some(s => s.done));
    open('Training beenden', `<div class="stack">${sets.length ? `<div class="best num"><div><small>Arbeitssätze</small><b>${sets.length}</b></div><div><small>Volumen</small><b>${fmt(Math.round(vol))}</b><small>kg</small></div><div><small>Übungen</small><b>${c.items.filter(i => i.sets.some(s => s.done)).length}</b></div></div>` : '<p>Du hast noch keinen Satz abgehakt.</p>'}
      ${openN && sets.length ? `<p class="s">${pl(openN, 'offener Satz wird', 'offene Sätze werden')} nicht gespeichert.</p>` : ''}
      ${sw ? `<label class="row" style="color:var(--ink);font-size:16px"><input id="f-sw" type="checkbox" style="width:24px;min-height:24px;margin:0">Getauschte Übungen auch in den Plan übernehmen</label>` : ''}
      ${sets.length ? '<button class="btn main" data-a="saveWork">Training speichern</button>' : ''}<button class="btn" data-a="close">Weiter trainieren</button><button class="btn bad" data-a="dropWork">Training verwerfen</button></div>`);
  },
  saveWork() {
    const c = S.cur, take = $('#f-sw')?.checked, last = Math.max(0, ...c.items.flatMap(i => i.sets.map(s => s.done && s.ts || 0)));
    if (take) { const d = S.plans.find(p => p.id === c.planId)?.days.find(x => x.id === c.dayId); c.items.forEach(i => { const t = i.from && i.sets.some(s => s.done) && d?.items.find(x => x.ex === i.from); if (t) t.ex = i.ex; }); }
    S.sessions.push({ id: c.id, start: c.start, end: last || Date.now(), planId: c.planId, dayId: c.dayId, name: c.name, items: c.items.map(i => ({ ex: i.ex, ...(i.side != null ? { side: i.side } : {}), ...(i.note ? { note: i.note } : {}), sets: i.sets.filter(s => s.done).map(({ w, r, t }) => ({ w: w || 0, r, t })) })).filter(i => i.sets.length) });
    S.cur = null; S.rest = null; close(); Store.save('all'); render(); toast('Training gespeichert');
  },
  dropWork() { close(); undoable('Training verworfen', () => { S.cur = null; S.rest = null; }); },
  restAdj(d) { S.rest.until += d.d * 1000; S.rest.total = Math.max(S.rest.total, (S.rest.until - Date.now()) / 1000); Store.save(); tick(); },
  restEnd() { S.rest = null; Store.save(); tick(); },

  sess(d) {
    const s = S.sessions.find(x => x.id === d.id); if (!s) return;
    const when = dfmt(s.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...(s.day ? {} : { hour: '2-digit', minute: '2-digit' }) });
    if (s.cardio) return open(s.name, `<p>${when}</p><p style="padding-block:8px 18px">${cardioTxt(s.cardio)}${s.cardio.kcal ? `, ${fmt(s.cardio.kcal)} kcal` : ''}</p><button class="btn bad" data-a="sessDel" data-id="${esc(s.id)}">Eintrag löschen</button>`);
    open(s.name, `<p class="s" style="padding-bottom:8px">${when}${s.day ? '' : `, ${Math.max(1, Math.round((s.end - s.start) / 6e4))} min`}. Werte lassen sich direkt korrigieren.</p>${s.items.map((it, i) => `<div class="row" style="padding-top:12px"><h3 class="grow">${esc(exName(it.ex))}</h3>${ib('swap', 'sessSwap', 'Andere Übung zuordnen', `data-id="${esc(s.id)}" data-i="${i}"`)}</div>${two(exById(it.ex)) ? `<div class="chips">${[true, false].map(m => `<button class="chip" data-a="sessMode" data-id="${esc(s.id)}" data-i="${i}" data-m="${m}" aria-pressed="${(it.side ?? sideOf(exById(it.ex))) === m}">${unitTxt(exById(it.ex), m).slice(3)}</button>`).join('')}</div>` : ''}${it.note ? `<p class="s">${esc(it.note)}</p>` : ''}${it.sets.map((x, k) => `<div class="row num" style="padding-top:8px"><span style="width:52px" class="s">${x.t === 'w' ? 'Aufw.' : 'Satz'}</span><input aria-label="Gewicht" id="s${i}-${k}w" data-c="sset" data-id="${esc(s.id)}" data-i="${i}" data-k="${k}" data-f="w" inputmode="decimal" value="${fmt(x.w)}"><span>kg ×</span><input aria-label="Wiederholungen" id="s${i}-${k}r" data-c="sset" data-id="${esc(s.id)}" data-i="${i}" data-k="${k}" data-f="r" inputmode="numeric" value="${x.r}"></div>`).join('')}`).join('')}<button class="btn bad" style="margin-top:22px" data-a="sessDel" data-id="${esc(s.id)}">Training löschen</button>`);
  },
  // Im Verlauf bleibt die Zahl stehen, nur ihre Bedeutung ändert sich (zum Korrigieren)
  sessMode(d, el) { const s = S.sessions.find(x => x.id === d.id); s.items[d.i].side = d.m === 'true'; s.ed = true; Store.save('all'); render(true); el.parentNode.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === el)); },
  sessSwap(d) {
    const ex = S.sessions.find(x => x.id === d.id).items[d.i].ex;
    pick('Andere Übung zuordnen', id => { close(); undoable('Übung neu zugeordnet', () => { const s = S.sessions.find(x => x.id === d.id); s.items[d.i].ex = id; s.items = merge(s.items); s.ed = true; }); A.sess(d); }, `<p class="s" style="padding-bottom:10px">War es ein anderes Gerät? Dann ordne diese Sätze einer Variante zu, damit der Verlauf stimmt.</p><div class="row wrap" style="padding-bottom:14px"><button class="btn main" data-a="variant" data-id="${esc(ex)}" data-cb="picked">Neue Variante anlegen</button></div>`);
  },
  sessDel(d) { close(); undoable('Training gelöscht', () => { S.sessions = S.sessions.filter(s => s.id !== d.id); }); },

  mus(d) { setMus(d.m, d.cb); },
  tapBody(d, el, e) {
    if (!e.clientX) return; const b = el.firstChild.getBoundingClientRect(), g = IMAGES.hit[d.v], c = g[Math.floor((e.clientY - b.top) / b.height * g.length)]?.[Math.floor((e.clientX - b.left) / b.width * g[0].length)];
    const m = c && c !== '.' ? MUSCLES['abcdefghijk'.indexOf(c)] : ''; setMus(m === ui.mus ? '' : m, d.cb);
  },
  allEx(d) { ui.all = true; $('#exlist').innerHTML = exRows(d.cb); },
  picked(d) { pickCb?.(d.id); },
  exInfo(d) {
    const e = exById(d.id), h = L.historyOf(S.sessions, e.id)[0], kids = allEx().filter(x => x.base === e.id);
    open(e.name, `<div class="stack">${figure(e)}<p>${esc(e.muscle)}${e.sec?.length ? `, hilft auch: ${esc(e.sec.join(', '))}` : ''}. ${EQUIP[e.equip]}, Schritt ${kg(e.step)}.<br>${h ? `Zuletzt am ${dfmt(h.ts)}: ${h.sets.map(s => `${fmt(s.w)} × ${s.r}`).join(', ')}` : 'Noch nicht trainiert.'}</p>${kids.length ? `<p class="s">Varianten: ${esc(kids.map(k => k.name).join(', '))}</p>` : ''}
      <button class="btn main" data-a="variant" data-id="${esc(e.base || e.id)}">Variante anlegen</button><button class="btn" data-a="exEdit" data-id="${esc(e.id)}">Bearbeiten</button>${h ? `<button class="btn" data-a="exProg" data-id="${esc(e.id)}">Fortschritt ansehen</button>` : ''}${LIB.has(e.id) ? '' : `<button class="btn bad" data-a="exDel" data-id="${esc(e.id)}">Übung löschen</button>`}</div>`);
  },
  exProg(d) { close(); ui.prog = d.id; ui.tab = 'prog'; render(); },
  exEdit(d) { exForm(exById(d.id), () => { close(); if (S.cur && ui.tab === 'train') { const it = curItem(); if (it && !it.sets.some(s => s.done)) { const n = mkItem(it.ex, it.sch); Object.assign(it, { sets: n.sets, why: n.why, move: n.move }); S.cur.k = 0; Store.save(); } } render(true); }); },
  exDel(d) {
    const used = S.sessions.some(s => s.items.some(i => i.ex === d.id));
    if (used) return toast('Die Übung kommt in Trainings vor und bleibt deshalb erhalten.');
    close(); undoable('Übung gelöscht', () => { S.ex = S.ex.filter(e => e.id !== d.id); S.ex.forEach(e => { if (e.base === d.id) delete e.base; }); S.plans.forEach(p => p.days.forEach(y => { y.items = y.items.filter(i => i.ex !== d.id); })); if (S.cur) { S.cur.items = S.cur.items.filter(i => i.ex !== d.id); S.cur.i = S.cur.k = 0; } });
  },
  newEx(d) { const cb = d.cb === 'picked' ? pickCb : null; exForm({ name: d.name }, id => cb ? cb(id) : (close(), render(true), toast('Übung angelegt'))); },
  variant(d) { const b = exById(rootOf(d.id)), cb = d.cb === 'picked' ? pickCb : null; exForm({ base: b.id, muscle: b.muscle, sec: b.sec, equip: b.equip, step: b.step, bar: b.bar, side: b.side, rule: b.rule }, id => cb ? cb(id) : (close(), render(true), toast('Variante angelegt'))); },
  exSave() {
    const { e, cb } = formCb, v = k => $('#f-' + k)?.value, step = parse(v('step')), bar = parse(v('bar')), set = { step: step > 0 ? step : 2.5, bar: bar >= 0 ? bar : 20, rule: v('rule'), ...(v('side') ? { side: v('side') === 'side' } : {}) };
    if (v('side') && set.side !== sideOf(e) && S.exo[e.id]) delete S.exo[e.id].mode;
    if (LIB.has(e.id)) { S.exo[e.id] = { ...S.exo[e.id], ...set }; Store.save(); return cb(e.id); }
    const name = v('name').trim(); if (!name) { toast('Gib der Übung einen Namen.'); return $('#f-name').focus(); }
    const x = { id: e.id || 'x' + uid(), name, muscle: v('muscle'), sec: e.sec || [], equip: v('equip'), ...(e.en ? { en: e.en } : {}), ...set }, base = v('base'); if (base) x.base = base;
    const i = S.ex.findIndex(y => y.id === x.id); if (i < 0) S.ex.push(x); else S.ex[i] = x; Store.save(); cb(x.id);
  },

  usePlan(d) { S.plan = d.id; ui.day = null; Store.save(); render(true); }, editPlan(d) { ui.tab = 'plans'; ui.editPlan = d.id || null; render(); },
  planDel() { const id = ui.editPlan; ui.editPlan = null; undoable('Plan gelöscht', () => { S.plans = S.plans.filter(p => p.id !== id); if (S.plan === id) S.plan = S.plans[0]?.id || null; }); },
  planCopy() { const p = JSON.parse(JSON.stringify(eP())); p.id = uid(); p.name += ' Kopie'; p.days.forEach(d => { d.id = uid(); }); S.plans.push(p); ui.editPlan = p.id; Store.save(); render(); toast('Plan kopiert'); },
  dayAdd() { eP().days.push({ id: uid(), name: `Tag ${eP().days.length + 1}`, items: [] }); Store.save(); render(true); },
  dayDel(d) { undoable('Tag gelöscht', () => eP().days.splice(d.d, 1)); }, dayUp(d) { up(eP().days, +d.d); },
  pUp(d) { up(eP().days[d.d].items, +d.i); }, pDel(d) { undoable('Übung entfernt', () => eP().days[d.d].items.splice(d.i, 1)); },
  pAdd(d) { pick('Übung hinzufügen', id => { eP().days[d.d].items.push({ ex: id, sets: 3, min: 8, max: 12, rest: S.restDef }); close(); Store.save(); render(true); }); },
  pSwap(d) { pick('Übung ersetzen', id => { eP().days[d.d].items[d.i].ex = id; close(); Store.save(); render(true); }, '', exById(eP().days[d.d].items[d.i].ex)?.muscle); },

  progPick() { pick('Übung auswählen', id => { ui.prog = id; close(); render(); }); }, metric(d) { ui.metric = d.k; render(true); }, range(d) { ui.range = +d.k; render(true); }, cmp() { ui.cmp = !ui.cmp; render(true); },

  data() {
    open('Import und Backup', `<div class="stack"><h3>Importieren</h3><p class="s">CSV aus Hevy, Caliber oder Strong, oder ein Backup dieser App. Caliber schickt dir den Export per E-Mail. In Hevy liegt er unter Profile, Settings, Export &amp; Import Data.</p><input id="file" type="file" data-c="file" accept=".csv,.json,text/csv,application/json" aria-label="Datei auswählen"><div id="imp"></div>
      <h3>Backup</h3><p class="s">${pl(done().length, 'Training', 'Trainings')}, ${pl(S.plans.length, 'Plan', 'Pläne')}, ${pl(S.ex.length, 'eigene Übung', 'eigene Übungen')}.</p><div class="row wrap"><button class="btn main" data-a="backup">Backup speichern</button><button class="btn" data-a="copy">Backup kopieren</button></div></div>`);
  },
  async backup() {
    const data = bk(), filename = `workout-backup-${new Intl.DateTimeFormat('sv').format(new Date())}.json`;
    if (window.claude?.use) { try { const dl = await claude.use('downloads'); if (dl) { await dl.save({ filename, data }); return; } } catch { return; } return toast('Speichern geht hier nicht. Nutze „Backup kopieren“.'); }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  },
  async copy() { try { await navigator.clipboard.writeText(bk()); toast('Backup kopiert'); } catch { toast('Kopieren wurde vom Browser abgelehnt.'); } },
  restore() { const j = imp.json; close(); const snap = JSON.stringify(S); Store.replace(j); S = Store.get(); render(); toast('Backup geladen', () => { Store.replace(JSON.parse(snap)); S = Store.get(); render(); }); },
  doImport() {
    const b = imp.built, map = {}; let neu = 0; close();
    if (imp.cardio) { undoable('Import fertig', () => { const ids = new Set(b.sessions.map(s => s.id)); S.sessions = S.sessions.filter(s => !ids.has(s.id)).concat(b.sessions); }); return toast(`${pl(b.sessions.length, 'Einheit', 'Einheiten')} importiert`, undoFn); }
    undoable('Import fertig', () => {
      for (const name of b.names.keys()) { const v = imp.map[name]; if (v) map[name] = v; else { const m = /^(.+) \(([^()]+)\)$/.exec(name), o = m && exById(imp.key.get(L.nameKey(m[1]))), g = guessEq(name), x = { id: 'x' + L.hash(name) + uid().slice(-3), name: o ? `${o.name}, ${m[2]}` : name, en: [name], muscle: o?.muscle || 'Sonstige', sec: o?.sec || [], equip: o && g === 'ot' ? o.equip : g, step: o?.step || 2.5, bar: g === 'pl' ? 0 : 20, rule: 'double', ...(o ? { base: o.base || o.id } : {}) }; S.ex.push(x); map[name] = x.id; neu++; } }
      const keep = new Set(S.sessions.filter(s => s.ed).map(s => s.id)), ids = new Set(b.sessions.map(s => s.id)); const old = new Map(S.sessions.map(s => [s.id, s])); S.sessions = S.sessions.filter(s => keep.has(s.id) || !ids.has(s.id)).concat(b.sessions.filter(s => !keep.has(s.id)).map(s => ({ ...s, ...(old.get(s.id)?.planId ? { planId: old.get(s.id).planId, dayId: old.get(s.id).dayId } : {}), items: merge(s.items.map(i => ({ ex: map[i.name], sets: i.sets }))) })));
    });
    toast(`${pl(b.sessions.length, 'Training', 'Trainings')} importiert${neu ? `, ${pl(neu, 'Übung', 'Übungen')} neu angelegt` : ''}`, undoFn);
    const days = L.derivePlan(S.sessions, exById), ex = samePlan(days);
    if (days.length > 1) open('Plan aus deinen Trainings', `<div class="stack"><p>${ex ? `Dein Plan „${esc(ex.name)}“ hat dieselben Tage. Du kannst ihn auf diesen Stand bringen, eigene Änderungen daran werden dabei ersetzt. ` : ''}In den letzten Wochen wiederholen sich ${days.length} Trainingstage. Daraus entsteht ein Plan mit den Übungen und Satzzahlen vom jeweils letzten Mal. Alles bleibt änderbar.</p><div class="list">${days.map(d => `<div class="li"><span class="grow"><b>${esc(d.name)}</b><small>${esc(d.items.map(i => exName(i.ex)).join(', '))}</small></span></div>`).join('')}</div><button class="btn main" data-a="fromLog">${ex ? 'Plan aktualisieren' : 'Plan erstellen'}</button><button class="btn" data-a="close">${ex ? 'Plan unverändert lassen' : 'Ohne Plan weiter'}</button></div>`);
  },
  fromLog() {
    const days = L.derivePlan(S.sessions, exById); if (!days.length) return toast('Dafür braucht es mindestens zwei Trainings mit demselben Namen.');
    const ex = samePlan(days);
    if (ex) { close(); ui.tab = 'train'; ui.day = null; return undoable('Plan aktualisiert', () => { ex.days.forEach(d => { d.items = days.find(x => x.name === d.name).items; }); S.plan = ex.id; }); }
    const p = { id: uid(), name: 'Mein Plan', days: days.map(({ name, items }) => ({ id: uid(), name, items })) }; close();
    S.plans.push(p); S.plan = p.id; ui.day = null; S.sessions.forEach(s => { const d = !s.demo && p.days.find(x => x.name === s.name); if (d) { s.planId = p.id; s.dayId = d.id; } });
    Store.save('all'); ui.editPlan = null; ui.tab = 'train'; render(); toast('Plan erstellt');
  },
  demo() { makeDemo(); ui.tab = 'train'; render(); }, demoOff() { undoable('Beispieldaten entfernt', () => { S.sessions = S.sessions.filter(s => !s.demo); S.ex = S.ex.filter(e => !e.demo || S.sessions.some(s => s.items.some(i => i.ex === e.id))); }); }
};
const samePlan = days => S.plans.find(p => p.days.length === days.length && p.days.every(d => days.some(x => x.name === d.name)));
const eP = () => S.plans.find(p => p.id === ui.editPlan);
const up = (a, i) => { if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; Store.save(); render(true); } };
const bk = () => JSON.stringify({ app: 'workout', ...S, cur: null, rest: null });
const merge = items => items.reduce((a, i) => { const x = a.find(y => y.ex === i.ex); if (!x) { a.push(i); return a; } const e = exById(i.ex), f = two(e) ? conv(i.side ?? sideOf(e), x.side ?? sideOf(e)) : 1; x.sets.push(...i.sets.map(s => f === 1 ? s : { ...s, w: r3(s.w * f) })); return a; }, []);
const guessEq = n => /barbell|langhantel/i.test(n) ? 'bb' : /dumbbell|kurzhantel/i.test(n) ? 'db' : /cable|kabel/i.test(n) ? 'cb' : /machine|maschine|smith/i.test(n) ? 'mc' : /plate.loaded|sled/i.test(n) ? 'pl' : 'ot';
function live() { const s = curSet(); $('#gear').innerHTML = gear(exById(curItem().ex), s.w, curItem().side); const b = document.querySelectorAll('.sets .pick.open, .sets .pick.yes')[S.cur.k]; if (b) b.textContent = `${s.w == null ? '–' : fmt(s.w)} × ${s.r ?? '–'}`; }

// ---------- Import ----------
let imp = {};
function readFile(txt) {
  const box = $('#imp');
  if (/^\s*\{/.test(txt)) { try { const j = JSON.parse(txt); if (j.app !== 'workout' || !Array.isArray(j.sessions) || !Array.isArray(j.plans)) throw 0; imp = { json: j }; box.innerHTML = `<div class="note stack"><p>Backup mit ${pl(j.sessions.length, 'Training', 'Trainings')}. Es ersetzt alles, was jetzt in der App ist.</p><button class="btn main" data-a="restore">Backup laden</button></div>`; } catch { box.innerHTML = '<p class="note">Diese Datei ist kein Backup dieser App.</p>'; } return; }
  const [h, ...rows] = L.parseCSV(txt); if (!rows.length) { box.innerHTML = '<p class="note">Die Datei enthält keine Zeilen.</p>'; return; }
  const cols = L.guessCols(h); const cardio = cols.ex < 0 && cols.r < 0 && (cols.dist >= 0 || cols.sec >= 0);
  imp = { h, rows, cols, cardio, unit: cardio ? (/km/i.test(h[cols.dist] || '') ? 'km' : 'mi') : L.guessUnit(rows, cols, h), map: {} }; cardio ? cardioView() : impView();
}
function cardioView() {
  const b = imp.built = L.buildCardio(imp.rows, imp.cols, imp.unit);
  $('#imp').innerHTML = `<div class="stack"><p class="note"><b>${pl(b.sessions.length, 'Ausdauereinheit', 'Ausdauereinheiten')}</b> gefunden. Prüfe, ob die Distanzen stimmen, und ändere sonst die Einheit.</p><div class="list">${b.sessions.slice(-5).reverse().map(s => `<div class="li"><span class="grow"><b>${esc(s.name)}</b><small>${dfmt(s.start, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span><small class="num">${cardioTxt(s.cardio)}</small></div>`).join('')}</div>
    <label>Einheit in der Datei (die App zeigt immer km)<select id="c-unit" data-c="unit">${opts({ mi: 'Meilen', km: 'Kilometer' }, imp.unit)}</select></label>${b.sessions.length ? `<button class="btn main" data-a="doImport">${pl(b.sessions.length, 'Einheit', 'Einheiten')} importieren</button>` : ''}</div>`;
}
function impView() {
  const { h, rows, cols, unit } = imp, ok = cols.date >= 0 && cols.ex >= 0 && cols.r >= 0, b = imp.built = ok ? L.buildImport(rows, cols, unit) : null;
  const key = new Map(allEx().flatMap(e => [e.name, ...(e.en || [])].map(n => [L.nameKey(n), e.id])));
  imp.key = key;
  if (b) for (const n of b.names.keys()) if (!(n in imp.map)) imp.map[n] = key.get(L.nameKey(n)) || '';
  const sel = (k, t) => `<label>${t}<select id="c-${k}" data-c="col" data-k="${k}"><option value="-1">Nicht vorhanden</option>${h.map((x, i) => `<option value="${i}"${cols[k] === i ? ' selected' : ''}>${esc(x || 'Spalte ' + (i + 1))}</option>`).join('')}</select></label>`;
  const names = b ? [...b.names].sort((x, y) => !!imp.map[x[0]] - !!imp.map[y[0]] || y[1] - x[1]) : [], un = names.filter(([n]) => !imp.map[n]).length, all = allEx().sort((x, y) => x.name.localeCompare(y.name, 'de'));
  $('#imp').innerHTML = `<div class="stack"><p class="note">${b?.sessions.length ? `<b>${pl(b.sessions.length, 'Training', 'Trainings')}</b> mit ${pl(b.nsets, 'Satz', 'Sätzen')}, ${dfmt(b.sessions[0].start, { day: 'numeric', month: 'long', year: 'numeric' })} bis ${dfmt(b.sessions.at(-1).start, { day: 'numeric', month: 'long', year: 'numeric' })}.${b.skipped ? ` ${pl(b.skipped, 'Zeile', 'Zeilen')} ohne Wiederholungen oder Datum bleiben weg, z. B. Cardio.` : ''}${unit === 'lbs' ? ' Die Gewichte sind in Pfund und werden in kg umgerechnet.' : ''}` : 'Ordne unten die Spalten zu, dann erscheint hier die Vorschau.'}</p>
    ${b?.sessions.length ? `<button class="btn main" data-a="doImport">${pl(b.sessions.length, 'Training', 'Trainings')} importieren</button>` : ''}
    <details ${ok && b.sessions.length ? '' : 'open'}><summary>Spalten und Einheit</summary><div class="grid2">${sel('date', 'Datum')}${sel('title', 'Training')}${sel('ex', 'Übung')}${sel('w', 'Gewicht')}${sel('r', 'Wiederholungen')}${sel('t', 'Satztyp')}<label>Einheit<select id="c-unit" data-c="unit">${opts({ kg: 'kg', lbs: 'lbs' }, unit)}</select></label></div></details>
    ${names.length ? `<details ${un ? 'open' : ''}><summary>Übungen zuordnen${un ? `, ${un} ohne Treffer` : ''}</summary><div class="stack">${names.map(([n, c], i) => `<label>${esc(n)}, ${pl(c, 'Satz', 'Sätze')}<select id="n-${i}" data-c="imap" data-n="${esc(n)}"><option value="">Neu anlegen</option>${all.map(e => `<option value="${esc(e.id)}"${imp.map[n] === e.id ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>`).join('')}</div></details>` : ''}</div>`;
}

// ---------- Eingaben ----------
const C = {
  w(el, e) { curSet().w = parse(el.value); if (curSet().w < 0) curSet().w = 0; live(); if (e.type === 'change') { el.value = fmt(curSet().w); Store.save(); } },
  r(el, e) { const v = Math.round(parse(el.value) || 0); curSet().r = v > 0 ? Math.min(v, 999) : null; live(); if (e.type === 'change') Store.save(); },
  note(el) { curItem().note = el.value; Store.save(); }, sch(el, e) { if (e.type === 'change') num(curItem().sch, el); },
  q(el, e) { if (e.type === 'input') { ui.q = el.value; $('#body').hidden = !!ui.q.trim(); $('#exlist').innerHTML = exRows(el.dataset.cb); } },
  pname(el) { eP().name = el.value; Store.save(); }, dname(el) { eP().days[el.dataset.d].name = el.value; Store.save(); },
  pnum(el, e) { if (e.type === 'change') { const it = eP().days[el.dataset.d].items[el.dataset.i]; num(it, el); ['min', 'max'].forEach(k => { $(`#p${el.dataset.d}-${el.dataset.i}-${k}`).value = it[k]; }); } },
  sset(el, e) { if (e.type !== 'change') return; const d = el.dataset, s = S.sessions.find(x => x.id === d.id).items[d.i].sets[d.k], v = parse(el.value); if (v != null && (d.f === 'w' ? v >= 0 : v >= 1)) { s[d.f] = d.f === 'r' ? Math.round(v) : v; S.sessions.find(x => x.id === d.id).ed = true; Store.save('all'); render(true); } el.value = fmt(s[d.f]); },
  sound(el) { S.sound = el.checked; Store.save(); }, set(el, e) { if (e.type === 'change') { S[el.dataset.k] = el.dataset.k === 'restDef' ? +el.value.slice(1) : el.value; Store.save(); } }, file(el, e) { if (e.type === 'change' && el.files[0]) el.files[0].text().then(readFile, () => toast('Die Datei lässt sich nicht lesen.')); },
  col(el, e) { if (e.type === 'change') { imp.cols[el.dataset.k] = +el.value; impView(); } }, unit(el, e) { if (e.type === 'change') { imp.unit = el.value; imp.cardio ? cardioView() : impView(); } }, imap(el) { imp.map[el.dataset.n] = el.value; }
};
function num(o, el) { const k = el.dataset.k, v = Math.round(parse(el.value) ?? -1); if (v >= (k === 'rest' ? 0 : 1) && v <= (k === 'sets' ? 20 : 900)) { o[k] = v; if (k === 'min' && o.max < v) o.max = v; if (k === 'max' && o.min > v) o.min = v; Store.save(); } el.value = o[k]; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset, b, e); });
for (const t of ['input', 'change']) document.addEventListener(t, e => { const k = e.target.dataset?.c; if (k) C[k]?.(e.target, e); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.f === 'auth') { const m = $('#a-mail').value.trim(), p = $('#a-pw').value; auth(() => authMode === 'up' ? Cloud.signUp(m, p) : Cloud.signIn(m, p)); } });
document.addEventListener('focusin', e => { if (e.target.matches('.step input, .pi input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])') && !e.target.form) e.target.blur(); });

// ---------- Beispieldaten ----------
function makeDemo() {
  if (!S.plans.length) A.tpl({ i: 0 });
  const p = plan(), base = { bench: 72.5, 'ohp-db': 20, 'press-inc-mc': 50, 'lateral-db': 8, 'tri-rope': 20, 'row-bb': 60, lat: 55, 'row-cb': 50, facepull: 17.5, 'curl-db': 12, squat: 90, rdl: 80, legpress: 140, 'legcurl-sit': 40, 'calf-stand': 60 };
  const vid = 'xdemo-lat'; if (!S.ex.some(e => e.id === vid)) S.ex.push({ id: vid, name: 'Latzug, Gerät im Hotel', base: 'lat', muscle: 'Rücken', sec: ['Bizeps'], equip: 'mc', step: 5, bar: 20, rule: 'double', demo: true });
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = [], t0 = new Date(); t0.setHours(18, 10, 0, 0);
  const off = []; for (let d = 98; d >= 1; d--) if ([1, 3, 5].includes(new Date(t0 - d * L.DAY).getDay())) off.push(d);
  off.forEach((d, n) => {
    const day = p.days[n % p.days.length], start = t0 - d * L.DAY;
    out.push({ id: 'demo' + n, demo: true, start, end: start + (58 + rnd() * 20) * 6e4, planId: p.id, dayId: day.id, name: day.name, items: day.items.map(it => {
      const ex = it.ex === 'lat' && n % 12 === 4 ? vid : it.ex, e = exById(ex), h = L.historyOf(out, ex), g = L.suggest(e, it, h);
      return { ex, sets: g.sets.map((s, i) => ({ w: s.w ?? base[it.ex] ?? 20, r: Math.max(it.min - 1, Math.min(it.max, s.r + (rnd() < .3 ? 1 : rnd() < .25 ? -1 : 0) - (i === 2 && rnd() < .3 ? 1 : 0))), t: 'n' })) }; }) });
  });
  S.sessions = S.sessions.filter(s => !s.demo).concat(out); Store.save('all');
}

// ---------- Start ----------
window.claude?.hot?.snapshot?.(() => ({ tab: ui.tab, editPlan: ui.editPlan, prog: ui.prog }));
const go = d => { if (d && TABS[d.tab]) Object.assign(ui, d); render(true); };
const empty = !S.plans.length && !S.sessions.length && !S.synced;
if (empty && window.claude?.use) { const t = setTimeout(go, 6000); Store.connect(w => { if (w !== 'status') { S = Store.get(); render(true); } }).finally(() => { clearTimeout(t); go(); }); }
else { if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data); Store.connect(w => { if (w !== 'status') { S = Store.get(); render(true); } }); }

Cloud.start();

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

/* Gap by origin: how long research took to become real-world change, by where the work came from (university,
   industry or government), decade by decade. One line per origin through the median gap of the milestones that landed
   in each decade. Uses only the extension interface (SGX). Select a point to list its milestones. */
const ORIGINS = [['academic', 'University', 'xgo-a'], ['industry', 'Industry', 'xgo-i'], ['government', 'Government', 'xgo-g']];
const MIN_N = 3;        // a decade needs at least this many landed milestones from an origin to get a point
const SINCE = 2000;     // the split used by the insight and the summary tiles
const gapOf = it => it.changeYear - it.researchYear;
const landed = items => items.filter(it => it.kind === 'landed' && typeof it.researchYear === 'number' && typeof it.changeYear === 'number'
  && isFinite(it.researchYear) && isFinite(it.changeYear) && it.changeYear >= it.researchYear);
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = v => v == null ? 'none' : (Math.round(v * 10) / 10).toString();
const yrs = v => v == null ? 'no data' : `${fmt(v)} year${v === 1 ? '' : 's'}`;
const decOf = y => Math.floor(y / 10) * 10;
const nameOf = k => (ORIGINS.find(o => o[0] === k) || [k, k])[1];
let hide = {};          // origins switched off with the key buttons
let tblOpen = false;    // whether "See as a table" is open; kept across redraws so a button in it does not close it

/* per origin: {decade: [milestones]} */
const byDecade = items => {
  const out = {}; ORIGINS.forEach(([k]) => { out[k] = {}; });
  landed(items).forEach(it => { const o = out[it.origin]; if (!o) return; const d = decOf(it.changeYear); (o[d] = o[d] || []).push(it); });
  return out;
};
const split = (items, k) => { const l = landed(items).filter(it => it.origin === k);
  const a = l.filter(it => it.changeYear < SINCE).map(gapOf), b = l.filter(it => it.changeYear >= SINCE).map(gapOf);
  return {before: median(a), nBefore: a.length, after: median(b), nAfter: b.length}; };

function render({width, fontSize, items, esc}) {
  const fs = fontSize, narrow = width < 640, data = byDecade(items);
  const key = '<div class="xgo-key" role="group" aria-label="Show or hide an origin">' + ORIGINS.map(([k, n, c]) =>
    `<button class="mini" data-xact="toggle" data-xval="${k}" aria-pressed="${!hide[k]}"><span class="xgo-sw ${c}" aria-hidden="true"></span>${n}</button>`).join('')
    + `<span class="xgo-note">Median years from research to real-world change, by decade it landed</span></div>`;
  const tiles = '<div class="xgo-tiles">' + ORIGINS.map(([k, n, c]) => { const s = split(items, k);
    return `<button class="xgo-tile" data-xact="origin" data-xval="${k}" aria-label="${n}: median ${yrs(s.before)} before ${SINCE}, ${yrs(s.after)} since. Select for a summary.">`
      + `<span class="xgo-tn"><span class="xgo-sw ${c}" aria-hidden="true"></span>${n}</span>`
      + `<span class="xgo-tv">${fmt(s.before)} → ${fmt(s.after)} yrs</span><span class="xgo-ts">before ${SINCE} (${s.nBefore}) → since (${s.nAfter})</span></button>`; }).join('') + '</div>';
  let h = `<div class="xgo" style="font-size:${fs}px">` + key + tiles;
  const pts = [];
  ORIGINS.forEach(([k, n, c]) => { if (hide[k]) return; Object.entries(data[k]).forEach(([d, list]) => { if (list.length >= MIN_N) pts.push({k, n, c, d: +d, list, m: median(list.map(gapOf))}); }); });
  if (!pts.length) return h + `<p class="note-s">Too few landed milestones in your view: a decade needs at least ${MIN_N} from an origin. Try widening the filters.</p></div>`;
  const left = Math.round(fs * 3), right = Math.round(fs * (narrow ? 1.2 : 6.5)), top = Math.round(fs * 1.9), axisH = Math.round(fs * 2.2);
  const W = width - 8, plotW = Math.max(120, W - left - right), plotH = Math.max(fs * 10, Math.min(fs * 22, Math.round(plotW * (narrow ? .7 : .42)))), H = top + plotH + axisH;
  const d0 = Math.min(...pts.map(p => p.d)), d1 = Math.max(...pts.map(p => p.d)), span = Math.max(10, d1 - d0);
  const yMax = Math.max(5, Math.ceil(Math.max(...pts.map(p => p.m)) / 5) * 5);
  const X = d => left + ((d - d0) / span) * plotW, Y = v => top + plotH - (v / yMax) * plotH;
  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="font-size:${fs}px" role="img" aria-label="Median years from research to real-world change by decade landed, for university, industry and government research">`;
  const ys = [5, 10, 20].find(s => (s / yMax) * plotH >= fs * 2) || 20;
  for (let v = 0; v <= yMax; v += ys) svg += `<line x1="${left}" y1="${Y(v)}" x2="${left + plotW}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"></line><text x="${left - 6}" y="${Y(v) + fs * .3}" text-anchor="end" fill="var(--muted)" font-size="${fs * .85}">${v}</text>`;
  const xs = [10, 20, 30, 50].find(s => (s / span) * plotW >= fs * 3.6) || 50;
  for (let d = d0; d <= d1; d += xs) svg += `<text x="${X(d)}" y="${H - fs * .6}" text-anchor="middle" fill="var(--muted)" font-size="${fs * .85}">${d}s</text>`;
  svg += `<text x="${left - 6}" y="${top - fs * .9}" text-anchor="end" fill="var(--muted)" font-size="${fs * .8}">yrs</text>`;
  ORIGINS.forEach(([k, n, c]) => {
    const mine = pts.filter(p => p.k === k).sort((a, b) => a.d - b.d); if (!mine.length) return;
    let path = ''; mine.forEach((p, i) => { const joined = i && p.d - mine[i - 1].d === 10; path += `${joined ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(p.m).toFixed(1)}`; });
    svg += `<path class="xgo-line ${c}" d="${path}"></path>`;
    const last = mine[mine.length - 1];
    if (!narrow) svg += `<text x="${X(last.d) + fs * .7}" y="${Y(last.m) + fs * .3}" fill="var(--text)" font-size="${fs * .85}">${n}</text>`;
  });
  pts.forEach(p => {
    const tip = `${p.n}, ${p.d}s: median ${yrs(p.m)} from research to change, ${p.list.length} landed milestones.`;
    svg += `<g class="xgo-pt ${p.c}" data-xact="point" data-xval="${p.k}|${p.d}" aria-label="${esc(tip)} Select to list them."><title>${esc(tip)}</title>`
      + `<circle cx="${X(p.d)}" cy="${Y(p.m)}" r="${Math.max(9, fs * .9)}" fill="transparent"></circle>`
      + `<circle class="xgo-dot" cx="${X(p.d)}" cy="${Y(p.m)}" r="${Math.max(3, Math.min(fs * .55, 2 + Math.sqrt(p.list.length) * .7))}"></circle></g>`;
  });
  svg += '</svg>';
  /* the same figures as a table of buttons, for the keyboard and screen readers */
  const shown = ORIGINS.filter(o => !hide[o[0]]), decs = [...new Set(pts.map(p => p.d))].sort((a, b) => b - a);
  const table = `<details class="xgo-tbl"${tblOpen ? ' open' : ''}><summary data-xact="table" data-xval="">See as a table</summary>` + '<table><thead><tr><th scope="col">Decade landed</th>'
    + shown.map(([, n]) => `<th scope="col">${n}</th>`).join('') + '</tr></thead><tbody>'
    + decs.map(d => `<tr><th scope="row">${d}s</th>` + shown.map(([k, n]) => { const p = pts.find(q => q.k === k && q.d === d);
      return p ? `<td><button class="mini" data-xact="point" data-xval="${k}|${d}" aria-label="${n}, ${d}s: median ${yrs(p.m)}, ${p.list.length} milestones. List them.">${fmt(p.m)} <span class="xgo-r">(${p.list.length})</span></button></td>` : '<td class="xgo-r">–</td>'; }).join('') + '</tr>').join('')
    + '</tbody></table><p class="xgo-r">Median years, with the number of milestones in brackets. A dash: fewer than ' + MIN_N + '.</p></details>';
  return h + svg + table + `<p class="xgo-foot">Each point is the median gap of one origin's milestones that became real-world change in that decade; bigger points have more milestones. A decade needs at least ${MIN_N}; a break in a line means a decade with fewer. Only landed milestones count. Origin is where the research behind each milestone came from, as the data records it.</p></div>`;
}

const storyList = (list, esc) => '<ul class="xgo-list">' + [...list].sort((a, b) => gapOf(a) - gapOf(b) || String(a.title).localeCompare(String(b.title)))
  .map(it => `<li><span class="xgo-y">${gapOf(it)} yr${gapOf(it) === 1 ? '' : 's'}</span><button class="mini" data-xact="story" data-xval="${esc(it.id)}" aria-label="${esc(it.title)}: research ${it.researchYear}, change ${it.changeYear}. Open its story.">${esc(it.title)} <span class="xgo-r">${it.researchYear}→${it.changeYear}</span></button></li>`).join('') + '</ul>';

function onAction(action, value, api) {
  if (action === 'story') { api.openStory(value); return; }
  if (action === 'table') { tblOpen = !tblOpen; return; }   // the details element opens itself; remember it for the next redraw
  if (action === 'toggle') { if (ORIGINS.some(o => o[0] === value)) { hide[value] = !hide[value]; if (ORIGINS.every(o => hide[o[0]])) hide = {}; } api.panel('Gap by origin', '<p class="note-s">Use the buttons to show or hide an origin. Select a point to list its milestones.</p>'); return; }
  const items = api.items();
  if (action === 'origin') {
    const list = landed(items).filter(it => it.origin === value); if (!ORIGINS.some(o => o[0] === value)) return;
    const s = split(items, value), quick = [...list].sort((a, b) => gapOf(a) - gapOf(b)).filter(it => it.changeYear >= SINCE).slice(0, 5);
    api.panel(nameOf(value), `<p><b>Landed:</b> ${list.length}, median gap ${yrs(median(list.map(gapOf)))}</p>`
      + `<p><b>Before ${SINCE}:</b> ${s.nBefore}, median ${yrs(s.before)}</p><p><b>Since ${SINCE}:</b> ${s.nAfter}, median ${yrs(s.after)}</p>`
      + (quick.length ? `<h4 class="xgo-h">Quickest since ${SINCE}</h4>` + storyList(quick, api.esc) : '')
      + '<p class="note-s">In this data, so far. Select a point on the chart to list a decade.</p>');
    return;
  }
  if (action !== 'point') return;
  const [k, d] = String(value).split('|'), dec = +d; if (!ORIGINS.some(o => o[0] === k) || !isFinite(dec)) return;
  const list = landed(items).filter(it => it.origin === k && decOf(it.changeYear) === dec), g = list.map(gapOf);
  api.panel(`${nameOf(k)}, ${dec}s`, `<p><b>${list.length}</b> landed, median gap ${yrs(median(g))}${g.length ? `, from ${Math.min(...g)} to ${Math.max(...g)}` : ''}.</p>`
    + storyList(list, api.esc) + '<p class="note-s">Shortest gap first. Years are from the data, which is AI-compiled and may contain errors.</p>');
}

SGX.registerChart({
  id: 'origin',
  name: 'Gap by origin',
  note: 'Median years from research to real-world change by decade landed, for university, industry and government research. Select a point to list its milestones.',
  render,
  onAction,
  insight: {
    say: 'In this data, university research that landed since {since} took a median {uni} years to become real-world change, against {uniBefore} before. Industry took {ind}, against {indBefore}; government took {gov}, against {govBefore}. That is {uniN}, {indN} and {govN} milestones since {since}, so far.',
    facts: api => {
      const it = api.items(), a = split(it, 'academic'), i = split(it, 'industry'), g = split(it, 'government');
      return {since: SINCE, uni: fmt(a.after), uniBefore: fmt(a.before), ind: fmt(i.after), indBefore: fmt(i.before), gov: fmt(g.after), govBefore: fmt(g.before), uniN: a.nAfter, indN: i.nAfter, govN: g.nAfter};
    }
  }
});

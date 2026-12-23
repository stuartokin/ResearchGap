/* Security timeline: when security milestones arrived, set beside each field's technology milestones on one time axis.
   One row per field, with the security field on top; bars count milestones in each period (solid: landed, pale: outlook).
   Uses only the extension interface (SGX). Select a bar to compare a period's technology and security milestones. */
const SEC = 'cyber';
const yearOf = it => (typeof it.changeYear === 'number' && isFinite(it.changeYear) ? Math.round(it.changeYear) : null);
const timed = items => items.filter(it => yearOf(it) != null && (it.kind === 'landed' || it.kind === 'outlook'));
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
let view = 'timeline';   // 'timeline' or 'half'
let tblOpen = false;      // whether "See as a table" is open; kept across redraws
const tblWrap = (inner, note) => `<details class="xst-tbl"${tblOpen ? ' open' : ''}><summary data-xact="table" data-xval="">See as a table</summary><div class="xst-scroll">${inner}</div><p class="xst-r">${note}</p></details>`;
const signed = d => d === 0 ? 'same year' : `${Math.abs(d)} yr${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'later' : 'earlier'}`;
const landedYears = list => list.filter(it => it.kind === 'landed').map(yearOf);
/* one row per field with landed milestones: first year, the year by which half had landed, and the last */
const halfRows = items => {
  const rows = rowsOf(items), sMid = median(landedYears(rows[0].list));
  const out = rows.slice(1).map(r => { const ys = landedYears(r.list); return ys.length ? {k: r.k, name: r.name, n: ys.length, first: Math.min(...ys), mid: median(ys), last: Math.max(...ys)} : null; })
    .filter(Boolean).sort((a, b) => a.mid - b.mid || String(a.name).localeCompare(String(b.name)));
  return {sec: landedYears(rows[0].list), sMid, rows: out};
};
const viewBtns = () => '<div class="xst-views" role="group" aria-label="How to show the security timeline">'
  + [['timeline', 'Timeline'], ['half', 'Half-way']].map(([k, l]) => `<button class="mini" data-xact="view" data-xval="${k}" aria-pressed="${view === k}">${l}</button>`).join('') + '</div>';
let bin = 5;   // years per bar, set from the width on each draw
const binOf = y => Math.floor(y / bin) * bin;
const period = s => bin === 1 ? String(s) : `${s} to ${s + bin - 1}`;
const rowsOf = items => {
  const list = timed(items), keys = [...new Set(list.map(it => it.field))].filter(k => k !== SEC).sort((a, b) => String(SGX.fieldName(a)).localeCompare(String(SGX.fieldName(b))));
  return [SEC, ...keys].map(k => ({k, name: k === SEC ? 'Security' : SGX.fieldName(k), list: list.filter(it => it.field === k)}));
};
const storyList = (list, esc) => list.length
  ? '<ul class="xst-list">' + list.sort((a, b) => yearOf(a) - yearOf(b) || String(a.title).localeCompare(String(b.title))).map(it => `<li><span class="xst-y">${it.kind === 'outlook' ? '~' : ''}${yearOf(it)}</span><button class="mini" data-xact="story" data-xval="${esc(it.id)}">${esc(it.title)}</button></li>`).join('') + '</ul>'
  : '<p class="note-s">None in your view.</p>';
function renderTimeline(width, fontSize, items, esc) {
    const fs = fontSize, rows = rowsOf(items), all = rows.flatMap(r => r.list);
    let h = `<div class="xst" style="font-size:${fs}px">` + viewBtns()
      + '<p class="xst-key"><span class="xst-sw xst-sec"></span>Security milestones <span class="xst-sw xst-tech"></span>Technology milestones <span class="xst-sw xst-pale"></span>Outlook (AI estimate)</p>';
    if (!all.length) return h + '<p class="note-s">No dated milestones in your view. Try widening the filters.</p></div>';
    const narrow = width < 640, longest = Math.max(...rows.map(r => String(r.name).length));
    const left = Math.round(Math.min(fs * .58 * longest, width * (narrow ? .34 : .24)) + fs), right = Math.round(fs * 1.2), plotW = Math.max(120, width - left - right - 8);
    const ys = all.map(yearOf), y0raw = Math.min(...ys), y1raw = Math.max(...ys);
    bin = [1, 2, 5, 10].find(b => plotW / ((y1raw - y0raw) / b + 1) >= 16) || 10;
    const y0 = binOf(y0raw), y1 = binOf(y1raw) + bin, span = Math.max(bin, y1 - y0), px = plotW / span, bw = Math.max(2, px * bin - 1.5);
    const rowH = Math.round(fs * 2.6), barMax = rowH - 8, top = Math.round(fs * .4), axisH = Math.round(fs * 2), H = top + rows.length * rowH + axisH;
    const counts = rows.map(r => { const m = {}; r.list.forEach(it => { const s = binOf(yearOf(it)); m[s] = m[s] || {l: 0, o: 0}; m[s][it.kind === 'outlook' ? 'o' : 'l']++; }); return m; });
    const max = Math.max(1, ...counts.flatMap(m => Object.values(m).map(c => c.l + c.o)));
    let svg = `<svg width="${width - 8}" height="${H}" viewBox="0 0 ${width - 8} ${H}" style="font-size:${fs}px" role="img" aria-label="Timeline of security milestones beside technology milestones, by field">`;
    const step = [10, 20, 25, 50].find(s => (s / span) * plotW >= fs * 3.4) || 50;
    for (let t = Math.ceil(y0 / step) * step; t <= y1; t += step) {
      const x = left + (t - y0) * px;
      svg += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + rows.length * rowH}" stroke="var(--line)" stroke-width="1"></line><text x="${x}" y="${H - fs * .5}" text-anchor="middle" fill="var(--muted)" font-size="${fs * .85}">${t}</text>`;
    }
    rows.forEach((r, i) => {
      const y = top + i * rowH, base = y + rowH - 4, sec = r.k === SEC, cls = sec ? 'xst-sec' : 'xst-tech';
      svg += `<g data-xact="field" data-xval="${esc(r.k)}" class="xst-lab" aria-label="${esc(r.name)}:${r.list.length} dated milestones. Select for a summary."><text x="${left - 8}" y="${y + rowH * .62}" text-anchor="end" fill="var(--text)" font-weight="${sec ? 700 : 400}">${esc(r.name)}</text></g>`
        + `<line x1="${left}" y1="${base}" x2="${left + plotW}" y2="${base}" stroke="var(--line)" stroke-width="1"></line>`;
      Object.entries(counts[i]).forEach(([s, c]) => {
        const x = left + (+s - y0) * px, tot = Math.max(3, barMax * Math.sqrt((c.l + c.o) / max)), hl = tot * c.l / (c.l + c.o), ho = tot - hl;
        svg += `<g data-xact="bin" data-xval="${esc(r.k)}|${s}" class="xst-bin ${cls}" aria-label="${esc(r.name)},${period(+s)}: ${c.l} landed, ${c.o} outlook">`
          + `<title>${esc(r.name)}, ${period(+s)}: ${c.l} landed${c.o ? ', ' + c.o + ' outlook' : ''}</title>`
          + `<rect x="${x}" y="${y + 2}" width="${bw}" height="${rowH - 4}" fill="transparent"></rect>`
          + (c.l ? `<rect class="xst-solid" x="${x}" y="${base - hl}" width="${bw}" height="${Math.max(1.5, hl)}" rx="1"></rect>` : '')
          + (c.o ? `<rect class="xst-out" x="${x}" y="${base - hl - ho}" width="${bw}" height="${Math.max(1.5, ho)}" rx="1"></rect>` : '')
          + '</g>';
      });
    });
    svg += '</svg>';
    /* the same counts by decade, as buttons, for the keyboard and screen readers */
    const decs = [...new Set(all.map(it => Math.floor(yearOf(it) / 10) * 10))].sort((a, b) => a - b);
    svg += tblWrap('<table><thead><tr><th scope="col">Field</th>' + decs.map(d => `<th scope="col">${d}s</th>`).join('') + '</tr></thead><tbody>'
      + rows.map(r => `<tr><th scope="row"><button class="mini" data-xact="field" data-xval="${esc(r.k)}">${esc(r.name)}</button></th>` + decs.map(d => {
        const l = r.list.filter(it => Math.floor(yearOf(it) / 10) * 10 === d), o = l.filter(it => it.kind === 'outlook').length;
        return l.length ? `<td><button class="mini" data-xact="dec" data-xval="${esc(r.k)}|${d}" aria-label="${esc(r.name)}, ${d}s: ${l.length - o} landed, ${o} outlook. List them.">${l.length - o}${o ? `<span class="xst-r">+${o}</span>` : ''}</button></td>` : '<td class="xst-r">–</td>';
      }).join('') + '</tr>').join('') + '</tbody></table>',
      'Milestones by the decade they became real-world change: landed, then +outlook. Select a number to list them beside security in the same decade, or a field for its summary.');
    svg += '<div class="xst-fields" role="group" aria-label="Summary for a field">' + rows.map(r => `<button class="mini" data-xact="field" data-xval="${esc(r.k)}">${esc(r.name)}</button>`).join('') + '</div>';
    return h + svg + `<p class="xst-foot">Each bar counts milestones in ${bin === 1 ? 'one year' : 'a ' + bin + '-year period'}; heights use a square-root scale so single milestones show. Security milestones are not matched to a technology here; the Security lag chart matches them by category.</p></div>`;
}
function act(action, value, api) {
    if (action === 'story') { api.openStory(value); return; }
    const rows = rowsOf(api.items()), sec = rows[0];
    if (action === 'field') {
      const r = rows.find(x => x.k === value); if (!r) return;
      const landed = r.list.filter(it => it.kind === 'landed').map(yearOf), out = r.list.filter(it => it.kind === 'outlook').length;
      const sl = sec.list.filter(it => it.kind === 'landed').map(yearOf);
      api.panel(r.name, `<p><b>Landed:</b> ${landed.length}${landed.length ? `, first in ${Math.min(...landed)}, half by ${median(landed)}` : ''}</p>`
        + `<p><b>Outlook:</b> ${out}</p>`
        + (r.k !== SEC && sl.length ? `<p><b>Security milestones landed:</b> ${sl.length}, first in ${Math.min(...sl)}, half by ${median(sl)}</p>` : '')
        + (r.k !== SEC && sl.length && landed.length ? `<p class="note-s">Security reached half ${median(sl) === median(landed) ? 'in the same year' : `${Math.abs(median(sl) - median(landed))} years ${median(sl) > median(landed) ? 'later' : 'earlier'}`} than this field. Security milestones here are from any category.</p>` : '')
        + '<p class="note-s">Select a bar to list the milestones in that period.</p>');
      return;
    }
    if (action !== 'bin' && action !== 'dec') return;
    const [k, s] = String(value).split('|'), start = +s, r = rows.find(x => x.k === k); if (!r || !isFinite(start)) return;
    const w = action === 'dec' ? 10 : bin, when = action === 'dec' ? `${start}s` : period(start);
    const inBin = list => list.filter(it => Math.floor(yearOf(it) / w) * w === start);
    const mine = inBin(r.list), secs = k === SEC ? [] : inBin(sec.list);
    api.panel(`${r.name}, ${when}`, `<h4 class="xst-h">${api.esc(r.name)}: ${mine.length}</h4>` + storyList(mine, api.esc)
      + (k === SEC ? '' : `<h4 class="xst-h">Security, same period: ${secs.length}</h4>` + storyList(secs, api.esc)
        + '<p class="note-s">Security milestones here are from any category, not only this field\'s.</p>')
      + '<p class="note-s">~ marks an outlook year: an AI estimate, not a forecast.</p>');
}
const INSIGHT = {
    say: 'In this data, half of the {sec} landed security milestones came in {secMid} or later, against {techMid} for the {tech} landed technology milestones in your view, so far. In {ahead} of {fields} fields, half the technology milestones had landed before that security year.',
    facts: api => {
      const rows = rowsOf(api.items()), hw = halfRows(api.items());
      const t = rows.slice(1).flatMap(r => landedYears(r.list));
      return {sec: hw.sec.length, secMid: hw.sMid ?? 'no year', tech: t.length, techMid: median(t) ?? 'no year',
        ahead: hw.sMid == null ? 'none' : hw.rows.filter(r => r.mid < hw.sMid).length, fields: hw.rows.length};
    }
};
function renderHalf(width, fs, items, esc) {
  const hw = halfRows(items), S = hw.sMid;
  let h = `<div class="xst" style="font-size:${fs}px">` + viewBtns()
    + '<p class="xst-key"><span class="xst-dot" aria-hidden="true"></span>Half of the field\'s landed milestones by this year <span class="xst-sw xst-sec"></span>Same year for security <span class="xst-span" aria-hidden="true"></span>First to latest landed</p>';
  if (!hw.rows.length) return h + '<p class="note-s">No landed technology milestones in your view. Try widening the filters.</p></div>';
  const narrow = width < 640, longest = Math.max(...hw.rows.map(r => String(r.name).length));
  const left = Math.round(Math.min(fs * .58 * longest, width * (narrow ? .3 : .22)) + fs), right = Math.round(fs * (narrow ? 3.2 : 9)), plotW = Math.max(100, width - left - right - 16);
  const yrs = hw.rows.flatMap(r => [r.first, r.last]).concat(S == null ? [] : [S]);
  const y0 = Math.floor(Math.min(...yrs) / 10) * 10, y1 = Math.ceil((Math.max(...yrs) + 1) / 10) * 10, px = plotW / Math.max(10, y1 - y0), X = y => left + (y - y0) * px;
  const rowH = Math.round(fs * 2.2), top = Math.round(fs * 1.6), axisH = Math.round(fs * 2), H = top + hw.rows.length * rowH + axisH, plotB = top + hw.rows.length * rowH;
  let svg = `<svg width="${width - 8}" height="${H}" viewBox="0 0 ${width - 8} ${H}" style="font-size:${fs}px" role="img" aria-label="For each field, the year by which half its landed milestones had arrived, against the same year for security">`;
  const step = [10, 20, 25, 50].find(s => (s / (y1 - y0)) * plotW >= fs * 3.4) || 50;
  for (let t = Math.ceil(y0 / step) * step; t <= y1; t += step) svg += `<line x1="${X(t)}" y1="${top}" x2="${X(t)}" y2="${plotB}" stroke="var(--line)" stroke-width="1"></line><text x="${X(t)}" y="${H - fs * .5}" text-anchor="middle" fill="var(--muted)" font-size="${fs * .85}">${t}</text>`;
  if (S != null) svg += `<line class="xst-sline" x1="${X(S)}" y1="${top - fs * .3}" x2="${X(S)}" y2="${plotB}"></line><text x="${X(S)}" y="${top - fs * .55}" text-anchor="middle" class="xst-stext" font-size="${fs * .85}">Security ${S}</text>`;
  hw.rows.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2, d = S == null ? null : S - r.mid;
    const gap = d == null ? '' : d === 0 ? 'same year' : narrow ? (d > 0 ? '+' : '−') + Math.abs(d) : `security ${Math.abs(d)} yr${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'later' : 'earlier'}`;
    const tip = `${r.name}: ${r.n} landed, first ${r.first}, half by ${r.mid}, latest ${r.last}.` + (d == null ? '' : d === 0 ? ' Security reached half the same year.' : ` Security reached half ${Math.abs(d)} year${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'later' : 'earlier'}.`);
    svg += `<g data-xact="field" data-xval="${esc(r.k)}" class="xst-hrow" aria-label="${esc(tip)} Select for a summary."><title>${esc(tip)}</title>`
      + `<rect x="0" y="${y - rowH / 2}" width="${width - 8}" height="${rowH}" fill="transparent"></rect>`
      + `<text x="${left - 8}" y="${y + fs * .35}" text-anchor="end" fill="var(--text)">${esc(r.name)}</text>`
      + `<line class="xst-hspan" x1="${X(r.first)}" y1="${y}" x2="${X(r.last)}" y2="${y}"></line>`
      + (S != null ? `<line class="xst-hgap" x1="${X(Math.min(S, r.mid))}" y1="${y}" x2="${X(Math.max(S, r.mid))}" y2="${y}"></line>` : '')
      + `<circle class="xst-hdot" cx="${X(r.mid)}" cy="${y}" r="${Math.max(3.5, fs * .38)}"></circle>`
      + `<text x="${left + plotW + 10}" y="${y + fs * .35}" fill="var(--muted)" font-size="${fs * .85}">${gap}</text></g>`;
  });
  svg += '</svg>';
  svg += tblWrap('<table><thead><tr><th scope="col">Field</th><th scope="col">Landed</th><th scope="col">First</th><th scope="col">Half by</th><th scope="col">Latest</th><th scope="col">Security reached half</th></tr></thead><tbody>'
    + hw.rows.map(r => `<tr><th scope="row"><button class="mini" data-xact="field" data-xval="${esc(r.k)}">${esc(r.name)}</button></th><td>${r.n}</td><td>${r.first}</td><td>${r.mid}</td><td>${r.last}</td><td>${S == null ? '–' : signed(S - r.mid)}</td></tr>`).join('') + '</tbody></table>',
    S == null ? 'No landed security milestones in your view.' : `Security: ${hw.sec.length} landed, half by ${S}. Select a field for its summary.`);
  return h + svg + `<p class="xst-foot">Fields are ordered by the year half their landed milestones had arrived, earliest first. ${narrow ? 'The number on the right is how many years later (+) or earlier (−) security reached the same point. ' : ''}Security milestones are from any category, not matched to a field; the Security lag chart matches them by category. Outlook and in-lab milestones are left out.</p></div>`;
}

SGX.registerChart({
  id: 'timeline',
  name: 'Security timeline',
  note: 'When security milestones arrived, beside each field\'s technology milestones. Solid: landed. Pale: outlook. Select a bar to compare.',
  render: ({width, fontSize, items, esc}) => view === 'half' ? renderHalf(width, fontSize, items, esc) : renderTimeline(width, fontSize, items, esc),
  onAction: (action, value, api) => {
    if (action === 'table') { tblOpen = !tblOpen; return; }   // the details element opens itself; remember it for the next redraw
    if (action === 'view') {
      view = value === 'half' ? 'half' : 'timeline';
      api.panel(view === 'half' ? 'Half-way' : 'Timeline', view === 'half'
        ? '<p class="note-s">Each field\'s row runs from its first to its latest landed milestone. The dot is the year by which half had landed; the coral line is that year for security. Select a row for its summary.</p>'
        : '<p class="note-s">Each bar counts a period\'s milestones. Select a bar to compare it with the security milestones of the same period.</p>');
      return;
    }
    act(action, value, api);
  },
  insight: INSIGHT
});

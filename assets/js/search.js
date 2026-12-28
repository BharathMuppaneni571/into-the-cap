// Fuzzy search over the topic index.
import { INDEX } from './search-index.js';

const root = document.documentElement.dataset.root || './';

function score(q, text) {
  // subsequence match with bonuses for word starts and contiguous runs
  text = text.toLowerCase();
  if (!q) return 0;
  const direct = text.indexOf(q);
  if (direct === 0) return 100 + q.length;
  if (direct > 0) return 70 + q.length - Math.min(direct, 20) * 0.5;
  let ti = 0, s = 0, run = 0;
  for (const ch of q) {
    const found = text.indexOf(ch, ti);
    if (found < 0) return -1;
    const boundary = found === 0 || /[\s.@$_(:/-]/.test(text[found - 1]);
    run = found === ti ? run + 1 : 0;
    s += 1 + (boundary ? 3 : 0) + run * 2 - Math.min(found - ti, 8) * 0.3;
    ti = found + 1;
  }
  return s;
}

export function search(query) {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return [];
  return INDEX.map((e) => {
    const s = Math.max(
      score(q, e.t) * 1.4,
      score(q, e.a || '') * 0.9,
      (e.d || '').toLowerCase().includes(q) ? 40 + q.length : -1,
      (e.topic || '').toLowerCase().includes(q) ? 30 + q.length : -1
    );
    let w = -1;
    const words = q.split(' ');
    if (words.length > 1) {
      const hay = [e.t, e.a || '', e.d || '', e.topic || ''].join(' ');
      const low = hay.toLowerCase(); const parts = words.map((x) => (low.includes(x) ? 40 + x.length : -1));
      if (parts.every((p) => p > 0)) w = parts.reduce((a, b) => a + b, 0) * 0.8;
    }
    return { e, s: Math.max(s, w) - (e.soon ? 6 : 0) };
  }).filter((r) => r.s > q.length * 1.2).sort((a, b) => b.s - a.s).slice(0, 10).map((r) => r.e);
}

const isCode = (t) => /^[@$'.]|\(\)$|^[a-z][A-Za-z]*$|^sap\.|^[A-Z]+$|\./.test(t) && !/\s/.test(t);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountSearch(input, list, status) {
  function render() {
    const res = search(input.value);
    if (!input.value.trim()) { list.innerHTML = ''; status.textContent = ''; return; }
    if (!res.length) {
      list.innerHTML = `<li><span class="r-empty">Nothing matches "${esc(input.value)}" yet. Try an aspect, annotation or API name, such as cuid, @cds.on.insert or srv.before.</span></li>`;
      status.textContent = 'No results';
      return;
    }
    status.textContent = `${res.length} result${res.length > 1 ? 's' : ''}`;
    list.innerHTML = res.map((e) => {
      const title = `<span class="r-title${isCode(e.t) ? ' code' : ''}">${esc(e.t)}</span>`;
      const meta = `<span class="r-meta"><span class="r-kind">${e.k}</span> in ${esc(e.topic)}. ${esc(e.d)}</span>`;
      const main = e.soon
        ? `<a class="r-main" href="${e.capire}" rel="noopener">${title}${meta}<span class="r-soon">Visual coming. Opens capire.</span></a>`
        : `<a class="r-main" href="${root}${e.href}">${title}${meta}</a>`;
      const cap = e.soon ? '' : `<a class="r-capire" href="${e.capire}" rel="noopener" aria-label="${esc(e.t)} on ${esc(e.src || 'capire')}">${esc(e.src || 'capire')}</a>`;
      return `<li>${main}${cap}</li>`;
    }).join('');
  }
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('.r-main')?.focus(); }
    if (e.key === 'Enter') { const a = list.querySelector('.r-main'); if (a) { e.preventDefault(); a.click(); } }
  });
  list.addEventListener('keydown', (e) => {
    const links = [...list.querySelectorAll('.r-main')];
    const i = links.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); links[Math.min(i + 1, links.length - 1)].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); i === 0 ? input.focus() : links[i - 1].focus(); }
  });
  render();
}

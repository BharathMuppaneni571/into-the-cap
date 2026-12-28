// Topic page extras: progress, next topic, cheat sheet, guided tour, shortcuts and glossary.
// Everything runs in the browser; progress is saved only in localStorage.

import { record, topicState, getProgress } from './progress.js';
import { neighbours, currentSlug } from './path.js';
import { GLOSSARY } from './glossary-data.js';
import { PROJECT } from './project-data.js';
import { setSimple, isSimple } from './player.js';

const ROOT = new URL('../../', import.meta.url).href;
const slug = currentSlug();
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- header link to the learning path (every page) ---------- */
const actions = document.querySelector('.header-actions');
if (actions && !actions.querySelector('[data-learn]')) {
  const a = document.createElement('a');
  a.className = 'header-link';
  a.dataset.learn = '';
  a.href = `${ROOT}learn/`;
  a.textContent = 'Learn';
  actions.insertBefore(a, actions.firstElementChild?.nextElementSibling || null);
}

/* ---------- a shared sheet dialog ---------- */
function sheet(id, title, body, { wide = false } = {}) {
  let d = document.getElementById(id);
  if (!d) {
    d = document.createElement('dialog');
    d.id = id;
    d.className = `fl-info${wide ? ' is-wide' : ''}`;
    d.setAttribute('aria-labelledby', `${id}-t`);
    document.body.appendChild(d);
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  }
  d.innerHTML = `<div class="fl-info-card"><header class="fl-info-head"><div><h2 id="${id}-t" class="is-plain">${title}</h2></div>
    <button type="button" class="fl-info-x" data-close aria-label="Close">×</button></header>${body}</div>`;
  d.showModal?.();
  return d;
}

if (slug) {
  record('visit', slug);
  // once the page has mounted its lab and quiz, note which parts this topic has
  setTimeout(() => record('has', slug, { lab: !!document.querySelector('.lab, .lab-box'), quiz: !!document.querySelector('.quiz') }), 2500);

  /* ---------- tools row under the title: cheat sheet and shortcuts ---------- */
  const head = document.querySelector('.topic-head');
  if (head) {
    const row = document.createElement('div');
    row.className = 'topic-tools';
    row.innerHTML = `<button type="button" class="tool-btn" data-sheet>Cheat sheet</button>
      <button type="button" class="tool-btn" data-keys>Shortcuts</button>
      <span class="topic-state" data-state></span>`;
    head.appendChild(row);
    row.querySelector('[data-sheet]').addEventListener('click', openCheatSheet);
    row.querySelector('[data-keys]').addEventListener('click', openShortcuts);
    const paint = () => {
      const s = topicState(slug);
      const el = row.querySelector('[data-state]');
      el.textContent = s === 'done' ? 'Completed' : s === 'started' ? 'In progress' : '';
      el.dataset.v = s;
    };
    paint();
    document.addEventListener('itc-progress', paint);
  }

  /* ---------- next and previous topic in the learning path ---------- */
  const { prev, next, index } = neighbours(slug);
  const doc = document.querySelector('.topic-body') || document.querySelector('main');
  if (index >= 0 && doc) {
    const nav = document.createElement('nav');
    nav.className = 'path-nav';
    nav.setAttribute('aria-label', 'Learning path');
    nav.innerHTML = `${prev ? `<a class="path-prev" href="${ROOT}topics/${prev.slug}/" rel="prev"><span>Previous</span><strong>${esc(prev.title)}</strong></a>` : '<span></span>'}
      <a class="path-all" href="${ROOT}learn/">Learning path</a>
      ${next ? `<a class="path-next" href="${ROOT}topics/${next.slug}/" rel="next"><span>Next</span><strong>${esc(next.title)}</strong></a>` : '<span></span>'}`;
    doc.appendChild(nav);
  }

  /* ---------- your bookshop: the piece this topic adds, in the project you build along the path ---------- */
  const piece = PROJECT.filter((x) => x.slug === slug);
  const body = document.querySelector('article.doc');
  if (piece.length && body) {
    const p = getProgress();
    const unlocked = PROJECT.filter((x) => p.topics[x.slug]?.visited || x.slug === slug);
    const files = [...new Set(PROJECT.map((x) => x.file))];
    const box = document.createElement('section');
    box.className = 'project';
    box.setAttribute('aria-labelledby', 'project-h');
    box.innerHTML = `<h2 id="project-h">Your bookshop</h2>
      <p class="project-intro">Along the learning path you build capire's bookshop. This topic adds ${piece.length === 1 ? 'this piece' : 'these pieces'}; the tree shows the files you have so far.</p>
      <div class="project-grid">
        <ul class="project-tree" aria-label="Project files">${files.map((f) => {
          const have = unlocked.some((x) => x.file === f), here = piece.some((x) => x.file === f);
          return `<li class="${here ? 'is-here' : have ? 'is-have' : 'is-todo'}"><code>${esc(f)}</code><span>${here ? 'this topic' : have ? 'added' : 'later'}</span></li>`;
        }).join('')}</ul>
        <div class="project-pieces">${piece.map((x) => `<figure><figcaption><code>${esc(x.file)}</code> ${esc(x.title)}</figcaption><pre>${esc(x.code)}</pre>${x.note ? `<p>${x.note}</p>` : ''}</figure>`).join('')}</div>
      </div>`;
    const quiz = body.querySelector('.quiz');
    body.insertBefore(box, quiz || null);
  }

  /* ---------- glossary: CAP terms in the text open a short definition ---------- */
  // a page that follows another source (data-src) only links that source's terms
  const SRC = document.documentElement.dataset.src || 'capire';
  const keys = Object.keys(GLOSSARY).filter((k) => (GLOSSARY[k].src || 'capire') === SRC);
  if (keys.length) {
    const seen = new Set();
    document.querySelectorAll('.topic-head .lead code, article.doc p code, article.doc li code').forEach((c) => {
      const k = c.textContent.trim();
      if (!keys.includes(k) || seen.has(k) || c.closest('a, button, pre')) return;
      seen.add(k);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gloss';
      b.dataset.term = k;
      b.setAttribute('aria-haspopup', 'dialog');
      c.replaceWith(b);
      b.appendChild(c);
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button.gloss');
      if (!b) return;
      const g = GLOSSARY[b.dataset.term];
      sheet('gloss-sheet', `<code>${esc(b.dataset.term)}</code>`, `
        <section class="fl-info-sec"><h3>In plain words</h3><p>${g.what}</p></section>
        ${g.capire ? `<section class="fl-info-sec is-quote"><h3>${g.src || 'capire'} says</h3><blockquote>${g.capire}</blockquote></section>` : ''}
        ${g.topic ? `<a class="fl-info-link" href="${ROOT}topics/${g.topic}/">Open the topic</a>` : ''}
        ${g.href ? `<a class="fl-info-link" href="${esc(g.href)}" target="_blank" rel="noopener">Read this on ${g.src || 'capire'}</a>` : ''}`);
    });
  }

  /* ---------- first visit: a short guided tour ---------- */
  try {
    if (!localStorage.getItem('itc-tour') && document.querySelector('.flow-stage, .stage')) setTimeout(startTour, 1200);
  } catch { /* storage blocked */ }
}

/* ---------- cheat sheet: a one-page summary built from this page's own text ---------- */
function openCheatSheet() {
  const h1 = document.querySelector('.topic-head h1')?.innerHTML || document.title;
  const lead = document.querySelector('.topic-head .lead')?.innerHTML || '';
  const src = document.querySelector('.topic-head .source')?.innerHTML || '';
  const parts = [...document.querySelectorAll('article.doc > section')].map((sec) => {
    const h = sec.querySelector('h2')?.innerHTML;
    if (!h) return '';
    const p = sec.querySelector(':scope > p:not(.on-capire)');
    const pre = sec.querySelector(':scope > pre');
    const ul = sec.querySelector(':scope > ul');
    return `<section class="cs-sec"><h3>${h}</h3>${p ? `<p>${p.innerHTML}</p>` : ''}${pre ? `<pre>${esc(pre.textContent)}</pre>` : ''}${ul ? `<ul>${ul.innerHTML}</ul>` : ''}</section>`;
  }).join('');
  const d = sheet('cheat-sheet', 'Cheat sheet', `<div class="cs" id="cs-body"><h2 class="cs-title">${h1}</h2>${lead ? `<p class="cs-lead">${lead}</p>` : ''}${parts}${src ? `<p class="cs-src">${src}</p>` : ''}
    <p class="cs-note">Built from this page, which follows ${document.documentElement.dataset.src || 'capire'}. Check ${document.documentElement.dataset.src || 'capire'} for the full text.</p></div>
    <button type="button" class="tool-btn is-primary" data-print>Print or save as PDF</button>`, { wide: true });
  d.querySelector('[data-print]').addEventListener('click', () => {
    document.documentElement.classList.add('is-printing-sheet');
    window.print();
    setTimeout(() => document.documentElement.classList.remove('is-printing-sheet'), 500);
  });
}

/* ---------- keyboard shortcuts ---------- */
const KEYS = [
  ['/', 'Search'],
  ['←  →', 'Step back and forward in the flow'],
  ['Space', 'Play or pause the flow'],
  ['s', 'Simple words on or off'],
  ['e', 'Open the lab: edit and run it yourself'],
  ['c', 'Cheat sheet'],
  ['n  p', 'Next and previous topic'],
  ['l', 'Learning path'],
  ['t', 'Light or dark theme'],
  ['?', 'This list'],
];
function openShortcuts() {
  sheet('keys-sheet', 'Keyboard shortcuts', `<dl class="keys">${KEYS.map(([k, v]) => `<div><dt>${k.split('  ').map((x) => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${v}</dd></div>`).join('')}</dl>`);
}
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
  const k = e.key;
  const nb = slug ? neighbours(slug) : {};
  if (k === '?') { e.preventDefault(); openShortcuts(); }
  else if (k === 's') { setSimple(!isSimple()); }
  else if (k === 'e') { const b = document.querySelector('.lab-box'); if (b) { b.open = true; b.scrollIntoView({ block: 'start', behavior: 'smooth' }); b.querySelector('input, select, textarea')?.focus({ preventScroll: true }); } }
  else if (k === 'c' && slug) openCheatSheet();
  else if (k === 'n' && nb.next) location.href = `${ROOT}topics/${nb.next.slug}/`;
  else if (k === 'p' && nb.prev) location.href = `${ROOT}topics/${nb.prev.slug}/`;
  else if (k === 'l') location.href = `${ROOT}learn/`;
  else if (k === 't') document.querySelector('[data-theme-toggle]')?.click();
});

/* ---------- guided tour ---------- */
function startTour() {
  const steps = [
    ['.stage-form, .flow-choices', 'Pick a scenario', 'Each button sends a different request or event through the flow.'],
    ['.flow', 'Watch the flow', 'The yellow card is the data on the move. Tap any block with the i mark to see what it does.'],
    ['.player', 'Step through it', 'Play, pause or step. Simple words swaps in plain sentences, and you can slow it down.'],
    ['.lab-box', 'Edit and run it yourself', 'Change the payload, the user or the options, run it, and try the challenges.'],
    ['.quiz', 'Check yourself', 'A few quick questions at the end of the page. Your progress is saved in this browser.'],
  ].filter(([sel]) => document.querySelector(sel));
  if (!steps.length) return;
  let i = 0;
  const card = document.createElement('div');
  card.className = 'tour';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Guided tour');
  document.body.appendChild(card);
  let lit = null;
  document.documentElement.classList.add('is-touring');
  const end = () => { document.documentElement.classList.remove('is-touring'); lit?.classList.remove('tour-lit'); card.remove(); try { localStorage.setItem('itc-tour', '1'); } catch { /* not stored */ } document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') end(); };
  document.addEventListener('keydown', onKey);
  const show = () => {
    const [sel, t, d] = steps[i];
    lit?.classList.remove('tour-lit');
    lit = document.querySelector(sel);
    lit.classList.add('tour-lit');
    lit.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    card.innerHTML = `<p class="tour-n">${i + 1} of ${steps.length}</p><h2>${t}</h2><p>${d}</p>
      <div class="tour-act"><button type="button" data-skip>Skip tour</button><button type="button" class="is-primary" data-next>${i === steps.length - 1 ? 'Done' : 'Next'}</button></div>`;
    card.querySelector('[data-next]').focus({ preventScroll: true });
  };
  card.addEventListener('click', (e) => {
    if (e.target.closest('[data-skip]')) end();
    if (e.target.closest('[data-next]')) { i++; if (i >= steps.length) end(); else show(); }
  });
  show();
}

export { getProgress };

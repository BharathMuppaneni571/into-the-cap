// Actor flow: who sends what to whom, and where the data lands.
//
// A flow shows actors (a user or your code, a service with handler stations,
// a database with a real table). On wide screens they sit in a zigzag: who starts it
// top left beside the card panel, the steps in rows of three (left to right, then right
// to left), the database across the bottom. Phones get the same zigzag, two blocks to a row; only very narrow screens stack them.
// A yellow card carries the data along the wires; responses travel back.
// Each step is a plain state object; the flow renders it, and animates the token
// from the previous node to the new one.
//
//   const flow = new Flow(host, { actors: [...] });
//   flow.set(state);                       // render instantly
//   await flow.go(state, { animate });     // travel there, then render
//
// See the README note at the bottom of this file for the full state shape.

import { reducedMotion, speed, EASE_OUT, EASE_TRAVEL } from './motion.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// names like Incidents.attachments may break after a dot on narrow screens, never mid-word
const escName = (s) => esc(s).replace(/\.(?=\w)/g, '.<wbr>');

const ICON = {
  user: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="10" r="5"/><path d="M6 28c0-5.5 4.5-9 10-9s10 3.5 10 9"/></svg>',
  browser: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="26" height="20" rx="3"/><path d="M3 12h26"/><circle cx="7" cy="9" r=".6" fill="currentColor"/><circle cx="10" cy="9" r=".6" fill="currentColor"/></svg>',
  app: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h13l6 6v18H7z"/><path d="M20 4v6h6"/><path d="M13 16l-3 3 3 3M19 16l3 3-3 3"/></svg>',
  service: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="4"/><path d="M4 12h24"/><path d="M10 18h4M10 22h8" stroke-linecap="round"/></svg>',
  db: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><ellipse cx="16" cy="7" rx="10" ry="4"/><path d="M6 7v18c0 2.2 4.5 4 10 4s10-1.8 10-4V7"/><path d="M6 16c0 2.2 4.5 4 10 4s10-1.8 10-4"/></svg>',
};

// one small icon per handler phase: before checks, on does the work, after adds to the result
const PHASE = {
  before: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke-linecap="round"/></svg>',
  on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5"/></svg>',
  after: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>',
  step: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12h6M12 9v6" stroke-linecap="round"/></svg>',
};
const phaseOf = (s) => { const t = String(s.title || '').trim().toLowerCase(); return t === 'before' || t === 'on' || t === 'after' ? t : 'step'; };
// whose words the info cards quote: capire, unless the page names another source (data-src)
const SRC = () => document.documentElement.dataset.src || 'capire';
const FAIL = /\b(error|errors|forbidden|reject|rejected|unauthori[sz]ed|denied|conflict|fail|failed|[45]\d\d)\b/i;

/* ---------- token and card markup ---------- */

function linesHtml(lines = [], em = []) {
  return lines.map((ln, i) => {
    const cls = em.includes(i) ? ' class="em"' : '';
    if (Array.isArray(ln)) return `<span${cls}><b>${esc(ln[0])}</b> ${esc(ln[1])}</span>`;
    return `<span${cls}>${esc(ln) || ' '}</span>`;
  }).join('');
}

export function cardHtml(t, cls) {
  if (!t) return '';
  const body = t.html ?? linesHtml(t.lines, t.em);
  return `<div class="${cls}">
    <div class="fl-card-head"><span class="fl-card-title">${esc(t.title)}</span>${t.meta ? `<span class="fl-card-meta">${esc(t.meta)}</span>` : ''}</div>
    ${body ? `<div class="fl-card-body${t.tree ? ' is-tree' : ''}">${body}</div>` : ''}
  </div>`;
}

/* ---------- geometry ---------- */

function rel(el, base) {
  const r = el.getBoundingClientRect();
  const x = r.left - base.left, y = r.top - base.top;
  return { l: x, t: y, r: x + r.width, b: y + r.height, cx: x + r.width / 2, cy: y + r.height / 2, w: r.width, h: r.height };
}

// Rounded orthogonal polyline as an SVG path.
function pathD(pts, radius = 10) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    if (r < 1) { d += ` L${x1.toFixed(1)} ${y1.toFixed(1)}`; continue; }
    const ax = x1 - ((x1 - x0) / l1) * r, ay = y1 - ((y1 - y0) / l1) * r;
    const bx = x1 + ((x2 - x1) / l2) * r, by = y1 + ((y2 - y1) / l2) * r;
    d += ` L${ax.toFixed(1)} ${ay.toFixed(1)} Q${x1.toFixed(1)} ${y1.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const [xe, ye] = pts[pts.length - 1];
  return d + ` L${xe.toFixed(1)} ${ye.toFixed(1)}`;
}

function dedupe(pts) {
  const out = [];
  pts.forEach((p) => {
    const q = out[out.length - 1];
    if (!q || Math.abs(q[0] - p[0]) > 0.5 || Math.abs(q[1] - p[1]) > 0.5) out.push(p);
  });
  // drop collinear middle points
  return out.filter((p, i) => {
    if (i === 0 || i === out.length - 1) return true;
    const a = out[i - 1], b = out[i + 1];
    return !((Math.abs(a[0] - p[0]) < 0.5 && Math.abs(b[0] - p[0]) < 0.5) || (Math.abs(a[1] - p[1]) < 0.5 && Math.abs(b[1] - p[1]) < 0.5));
  });
}

/* ---------- the component ---------- */

export class Flow {
  constructor(host, { actors, label = 'Request flow', rowMin = 820, snakeMin = 860, compactMin = 300 }) {
    this.host = host;
    this.actors = actors;
    this.rowMin = rowMin;
    this.snakeMin = snakeMin;
    this.compactMin = compactMin;
    this.nodes = {};      // id -> { slot, lane, actor, station }
    this.chain = [];      // node ids in travel order
    this.state = null;
    this.info = {};
    host.classList.add('flow');
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', label);
    this.build();
    this.ro = new ResizeObserver(() => this.schedule());
    this.ro.observe(host);
  }

  build() {
    const h = this.host;
    h.innerHTML = '';
    this.wires = document.createElementNS(NS, 'svg');
    this.wires.classList.add('fl-wires');
    this.wires.setAttribute('aria-hidden', 'true');
    h.appendChild(this.wires);
    const inChain = [], outChain = [];
    let midIn = [], midOut = [], tail = [];
    const grid = document.createElement('div');
    grid.className = 'fl-grid';
    const cols = [];
    this.actors.forEach((a) => {
      const el = document.createElement('div');
      el.className = `fl-actor fl-${a.kind}`;
      el.dataset.actor = a.id;
      cols.push(`minmax(${a.min ?? (a.kind === 'service' ? 0 : 150)}px, ${a.grow ?? 1}fr)`);
      const icon = a.kind === 'user' ? ICON.user : ICON[a.kind] || ICON.service;
      const more = a.info ? `<span class="fl-more" aria-hidden="true">i</span>` : '';
      const head = a.info
        ? `<button type="button" class="fl-head fl-tap" data-info="${a.id}" aria-haspopup="dialog" aria-label="${esc(a.title)}: what it does"><span class="fl-icon">${icon}</span><span class="fl-name"><strong>${escName(a.title)}</strong>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span>${more}</button>`
        : `<div class="fl-head"><span class="fl-icon">${icon}</span><span class="fl-name"><strong>${escName(a.title)}</strong>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span></div>`;
      if (a.info) this.info[a.id] = { title: a.title, sub: a.sub, ...a.info };
      if (a.kind === 'service') {
        const ins = (a.stations || []).filter((s) => s.lane !== 'out');
        const outs = (a.stations || []).filter((s) => s.lane === 'out');
        const st = (s) => {
          if (s.info) this.info[s.id] = { title: s.title, sub: s.code, station: true, ...s.info };
          const tag = s.info ? 'button' : 'div';
          const attrs = s.info ? ` type="button" class="fl-st-head fl-tap" data-info="${s.id}" aria-haspopup="dialog" aria-label="${esc(s.title)} ${esc(s.code || '')}: what it does"` : ' class="fl-st-head"';
          return `<div class="fl-station${String(s.title ?? '').length > 9 ? ' fl-long' : ''}" data-station="${s.id}" data-lane="${s.lane === 'out' ? 'out' : 'in'}">
            <${tag}${attrs}><span class="fl-st-ic" aria-hidden="true">${PHASE[phaseOf(s)]}</span><span class="fl-st-num" aria-hidden="true"></span><span class="fl-st-name">${escName(s.title)}</span>${s.code ? `<code class="fl-st-code">${esc(s.code)}</code>` : ''}${s.does ? `<span class="fl-st-does">${esc(s.does)}</span>` : ''}${s.info ? '<span class="fl-more" aria-hidden="true">i</span>' : ''}<span class="fl-st-lane">on the way back</span><span class="fl-st-note"></span></${tag}>
            <div class="fl-slot" data-node="${s.id}"></div>
          </div>`;
        };
        el.innerHTML = `${head}
          <div class="fl-lanes" style="--cols:${Math.max(ins.length, outs.length, 1)}">
            <div class="fl-lane fl-lane-in">${ins.map(st).join('')}</div>
            <div class="fl-lane fl-lane-out">${outs.length ? outs.map(st).join('') : '<div class="fl-lane-spacer" aria-hidden="true"></div>'}</div>
          </div>`;
        midIn = midIn.concat(ins.map((s) => s.id));
        midOut = midOut.concat(outs.map((s) => s.id));
        [...ins, ...outs].forEach((s) => { this.nodes[s.id] = { lane: s.lane === 'out' ? 'out' : 'in', actor: a, station: s }; });
      } else if (a.kind === 'db') {
        const t = a.table;
        el.innerHTML = `${head}
          <div class="fl-db-slots">
            <div class="fl-slotwrap"><span class="fl-slotcap">${esc(a.inCaption ?? 'Query')}</span><div class="fl-slot" data-node="${a.id}"></div></div>
            <div class="fl-slotwrap fl-out"><span class="fl-slotcap">${esc(a.outCaption ?? 'Result')}</span><div class="fl-slot" data-node="${a.id}:back"></div></div>
          </div>
          <div class="fl-table" data-table="${a.id}">
            <div class="fl-table-name">${t.info ? `<button type="button" class="fl-tap fl-table-btn" data-info="${a.id}:table" aria-haspopup="dialog" aria-label="Table ${esc(t.name)}: what it holds"><code>${esc(t.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>` : `<code>${esc(t.name)}</code>`}<span class="fl-table-count"></span></div>
            <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>
          </div>`;
        if (t.info) this.info[`${a.id}:table`] = { title: t.name, sub: 'table', ...t.info };
        this.nodes[a.id] = { lane: 'in', actor: a };
        this.nodes[`${a.id}:back`] = { lane: 'out', actor: a };
        tail = [a.id, `${a.id}:back`];
        this.tableState = this.tableState || {};
        this.tableState[a.id] = { rows: t.rows.map((r) => ({ ...r })) };
      } else {
        // user or app: where requests start and responses end
        el.innerHTML = `${head.replace('</small>' + (a.sub ? '' : ''), '</small>')}<span class="fl-end-cap" aria-hidden="true">${esc(a.outCaption ?? 'Sends')}</span>
          <div class="fl-ends">
            <div class="fl-slotwrap"><span class="fl-slotcap">${esc(a.outCaption ?? 'Sends')}</span><div class="fl-slot" data-node="${a.id}"></div></div>
            <div class="fl-slotwrap fl-out"><span class="fl-slotcap">${esc(a.inCaption ?? 'Receives')}</span><div class="fl-slot" data-node="${a.id}:back"></div></div>
          </div>`;
        this.nodes[a.id] = { lane: 'in', actor: a };
        this.nodes[`${a.id}:back`] = { lane: 'out', actor: a };
        inChain.push(a.id);
        outChain.unshift(`${a.id}:back`);
      }
      grid.appendChild(el);
    });
    grid.style.setProperty('--fl-cols', cols.join(' '));
    this.now = document.createElement('div');
    this.now.className = 'fl-now';
    // the step's words (mirrored from the player, which is what screen readers hear) above the card
    this.now.innerHTML = '<p class="fl-now-cap" aria-hidden="true"><span class="fl-now-n"></span><span class="fl-now-t"></span></p><div class="fl-now-card"></div>';
    this.nowCard = this.now.querySelector('.fl-now-card');
    grid.appendChild(this.now);
    h.appendChild(grid);
    this.grid = grid;
    this.fx = document.createElement('div');
    this.fx.className = 'fl-fx';
    this.fx.setAttribute('aria-hidden', 'true');
    this.trail = document.createElementNS(NS, 'svg');
    this.trail.classList.add('fl-trail');
    this.fx.appendChild(this.trail);
    h.appendChild(this.fx);
    this.chain = [...inChain, ...midIn, ...tail, ...midOut, ...outChain];
    Object.entries(this.nodes).forEach(([id, n]) => {
      n.slot = h.querySelector(`.fl-slot[data-node="${CSS.escape(id)}"]`);
      // on phones a wire attaches to the whole block (station, or caption plus slot), since empty slots fold away
      n.anchor = n.slot.closest('.fl-station') || n.slot.closest('.fl-slotwrap') || n.slot;
    });
    // number the stations in the order the token reaches them
    let num = 0;
    this.chain.forEach((id) => {
      const el = this.nodes[id].station && h.querySelector(`.fl-station[data-station="${CSS.escape(id)}"] .fl-st-num`);
      if (el) el.textContent = String(++num);
    });
    this.layout();
    if (Object.keys(this.info).length) this.setupInfo();
  }

  // the width a single-row layout needs before blocks get squeezed
  rowNeed() {
    const ST = 165, GAP = 44;
    const widths = this.actors.map((a) => {
      if (a.kind === 'service') {
        const ins = (a.stations || []).filter((x) => x.lane !== 'out').length;
        const outs = (a.stations || []).filter((x) => x.lane === 'out').length;
        return Math.max(210, Math.max(ins, outs, 1) * ST + 16 * (Math.max(ins, outs, 1) - 1) + 26);
      }
      return Math.max(a.min ?? 0, a.kind === 'db' ? 250 : 200);
    });
    return widths.reduce((x, y) => x + y, 0) + GAP * (widths.length - 1);
  }

  /* ----- tap a block: what it is, in plain words and in capire's words ----- */

  setupInfo() {
    const h = this.host;
    h.classList.add('has-info');
    // a flow can be rebuilt on the same host: keep one listener and one hint per host
    h._flow = this;
    if (!h._flInfo) {
      h._flInfo = true;
      h.addEventListener('click', (e) => {
        const b = e.target.closest('.fl-tap[data-info]');
        if (b && h.contains(b)) h._flow.openInfo(b.dataset.info, b);
      });
    }
    if (h.parentNode?.querySelector(':scope > .fl-hint')) return;
    // a one-time hint, so first-time readers know the blocks open
    try {
      if (!localStorage.getItem('itc-tap-hint')) {
        const tip = document.createElement('p');
        tip.className = 'fl-hint';
        tip.innerHTML = '<span class="fl-more" aria-hidden="true">i</span><span>Tap any block with this mark to see what it does, in plain words and in ' + SRC() + '\'s words.</span><button type="button" aria-label="Hide this tip">Got it</button>';
        h.parentNode.insertBefore(tip, h);
        tip.querySelector('button').addEventListener('click', () => { tip.remove(); localStorage.setItem('itc-tap-hint', '1'); });
      }
    } catch { /* storage blocked: no hint */ }
  }

  openInfo(id, from) {
    const d = this.info[id];
    if (!d) return;
    let dlg = document.getElementById('fl-info');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'fl-info';
      dlg.className = 'fl-info';
      dlg.setAttribute('aria-labelledby', 'fl-info-t');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
      dlg.addEventListener('close', () => { dlg._from?.focus?.(); });
    }
    const simple = document.documentElement.classList.contains('is-simple');
    const now = this.state?.notes?.[id] || (this.state?.at === id && this.state.token?.title ? `Holds the yellow card: ${this.state.token.title}` : '');
    const para = (label, text, cls = '') => (text ? `<section class="fl-info-sec ${cls}"><h3>${label}</h3><p>${text}</p></section>` : '');
    const plain = para('In plain words', d.what);
    const like = para('Think of it like', d.like, 'is-like');
    dlg.innerHTML = `<div class="fl-info-card">
      <header class="fl-info-head"><div><h2 id="fl-info-t">${esc(d.title)}</h2>${d.sub ? `<code>${esc(d.sub)}</code>` : ''}</div>
        <button type="button" class="fl-info-x" data-close aria-label="Close">×</button></header>
      ${now ? `<p class="fl-info-now"><span>Right now</span> ${esc(now)}</p>` : ''}
      ${simple ? like + plain : plain + like}
      ${d.capire ? `<section class="fl-info-sec is-quote"><h3>${SRC()} says</h3><blockquote>${d.capire}</blockquote></section>` : ''}
      ${d.code ? `<pre class="fl-info-code"><code>${esc(d.code)}</code></pre>` : ''}
      ${d.href ? `<a class="fl-info-link" href="${esc(d.href)}" target="_blank" rel="noopener">Read this on ${SRC()}</a>` : ''}
    </div>`;
    dlg._from = from;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    dlg.querySelector('.fl-info-x').focus();
  }

  /* ----- layout: mode, alignment, wires ----- */

  schedule() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.layout(); });
  }

  layout() {
    const w = this.host.clientWidth;
    if (!w) return;
    // one row only when every block gets enough room; otherwise the flow continues downwards
    // the zigzag everywhere but the narrowest screens; phones get a compact version
    const snake = w >= this.compactMin;
    this.compact = snake && w < this.snakeMin;
    this.mode = snake ? 'snake' : 'col';
    this.host.classList.toggle('fl-snake', snake);
    this.host.classList.toggle('fl-compact', this.compact);
    this.host.classList.toggle('fl-row', false);
    this.host.classList.toggle('fl-col', !snake);
    if (snake) this.place(); else this.unplace();
    this.measure();
    this.align();
    this.drawWires();
  }

  /**
   * Reserve room: give every slot the height of the tallest card it will ever hold,
   * so nothing jumps while the token travels. Pass every state of every scenario.
   */
  reserve(states) {
    this.reserved = states;
    this.measured = null;
    this.layout();
  }

  measure() {
    if (this.mode === 'snake') {
      Object.values(this.nodes).forEach((n) => { n.slot.style.minHeight = ''; });
      // the card panel keeps the height of its tallest card, so the flow below never jumps
      const key = `snake:${this.host.clientWidth}`;
      if (!this.reserved || this.measured === key) return;
      this.measured = key;
      const keep = this.nowCard.innerHTML;
      this.nowCard.style.minHeight = '';
      let max = 0;
      this.reserved.forEach((st) => { if (!st.token) return; this.nowCard.innerHTML = cardHtml(st.token, 'fl-card fl-token'); max = Math.max(max, this.nowCard.offsetHeight); });
      this.nowCard.innerHTML = keep;
      this.nowCard.style.minHeight = `${Math.ceil(max)}px`;
      return;
    }
    this.nowCard.style.minHeight = '';
    if (this.mode === 'col') {
      // phones: no reserved boxes; a slot only takes room while it holds a card
      this.measured = null;
      Object.values(this.nodes).forEach((n) => { n.slot.style.minHeight = ''; });
      this.host.querySelectorAll('.fl-lane-spacer').forEach((e) => { e.style.minHeight = ''; });
      return;
    }
    const key = `${this.mode}:${this.host.clientWidth}`;
    if (!this.reserved || this.measured === key) return;
    this.measured = key;
    const keep = new Map();
    const max = {};
    Object.entries(this.nodes).forEach(([id, n]) => { keep.set(id, n.slot.innerHTML); n.slot.style.minHeight = ''; max[id] = 0; });
    const probe = (id, html) => {
      const slot = this.nodes[id]?.slot;
      if (!slot) return;
      slot.innerHTML = html;
      const c = slot.firstElementChild;
      if (c) max[id] = Math.max(max[id], c.offsetHeight);
    };
    this.reserved.forEach((st) => {
      if (st.at && st.token) probe(st.at, cardHtml(st.token, 'fl-card fl-token'));
      Object.entries(st.ghosts || {}).forEach(([id, g]) => probe(id, cardHtml(g, 'fl-card fl-ghost')));
    });
    const base = parseFloat(getComputedStyle(this.host).getPropertyValue('--slot-h')) || 96;
    // stations in the same lane share one height so their wires run straight;
    // the ends (user, app, database) keep their own height and are centred by align()
    const lane = { in: base, out: base };
    Object.entries(max).forEach(([id, h]) => { if (this.nodes[id].station) { const l = this.nodes[id].lane; lane[l] = Math.max(lane[l], h + 4); } });
    Object.entries(this.nodes).forEach(([id, n]) => {
      n.slot.innerHTML = keep.get(id);
      const h = this.mode === 'row' && n.station ? lane[n.lane] : Math.max(Math.min(base, 72), max[id] + 4);
      n.slot.style.minHeight = `${Math.ceil(h)}px`;
    });
    if (this.mode === 'row') this.host.querySelectorAll('.fl-lane-spacer').forEach((e) => { e.style.minHeight = `${Math.ceil(lane.out)}px`; });
  }

  // In the row layout, nudge slots so the request wire and the response wire run straight.
  align() {
    const h = this.host;
    const pushes = [...h.querySelectorAll('[data-push]')];
    pushes.forEach((e) => { e.style.marginTop = ''; e.removeAttribute('data-push'); });
    if (this.mode !== 'row') return;
    const base = () => h.getBoundingClientRect();
    const cy = (el) => { const r = el.getBoundingClientRect(); return r.top - base().top + r.height / 2; };
    const push = (el, by) => { if (by > 0.5) { el.style.marginTop = `${(parseFloat(el.style.marginTop) || 0) + by}px`; el.dataset.push = '1'; } };
    const level = (targets) => {
      // targets: [[slotEl, pushEl]], make all slot centres equal by pushing the higher ones down
      const ys = targets.map(([s]) => cy(s));
      const max = Math.max(...ys);
      targets.forEach(([s, p], i) => push(p, max - ys[i]));
    };
    const svc = h.querySelector('.fl-service');
    const inLane = svc?.querySelector('.fl-lane-in');
    const outLane = svc?.querySelector('.fl-lane-out');
    const firstIn = inLane?.querySelector('.fl-slot');
    const firstOut = outLane?.querySelector('.fl-slot, .fl-lane-spacer');
    const ends = [...h.querySelectorAll('.fl-ends, .fl-db-slots')];
    const inT = [], outT = [];
    if (firstIn) inT.push([firstIn, inLane]);
    if (firstOut) outT.push([firstOut, outLane]);
    ends.forEach((e) => {
      const [a, b] = e.querySelectorAll(':scope > .fl-slotwrap');
      if (a) inT.push([a.querySelector('.fl-slot'), a]);
      if (b) outT.push([b.querySelector('.fl-slot'), b]);
    });
    if (inT.length > 1) level(inT);
    if (outT.length > 1) level(outT);
  }

  rect(id) {
    const n = this.nodes[id];
    if (!n) return null;
    if (this.mode === 'snake') return rel(this.box(id), this.host.getBoundingClientRect());
    return rel(this.mode === 'col' ? n.anchor : n.slot, this.host.getBoundingClientRect());
  }

  /* ----- the zigzag layout ----- */

  // the block that stands for a node: a station, or the whole actor for ends and databases
  box(id) {
    const n = this.nodes[id];
    if (n.station) return n.slot.closest('.fl-station');
    return this.host.querySelector(`.fl-actor[data-actor="${CSS.escape(n.actor.id)}"]`);
  }

  // Who starts it sits top left, next to the card panel. Then the steps run in rows of three,
  // left to right, then right to left. Handlers on the way back share the row above the
  // database, away from the wire that goes down. Databases span the bottom.
  place() {
    const h = this.host;
    // desktop: three blocks to a row; phones: two, with the card panel across the top
    const per = this.compact ? 2 : 3, w = 6 / per;
    const ends = this.actors.filter((a) => a.kind !== 'service' && a.kind !== 'db').map((a) => h.querySelector(`.fl-actor[data-actor="${CSS.escape(a.id)}"]`));
    const ins = [], outs = [];
    this.chain.forEach((id) => { const n = this.nodes[id]; if (n.station) (n.lane === 'out' ? outs : ins).push(this.box(id)); });
    const dbs = this.actors.filter((a) => a.kind === 'db').map((a) => h.querySelector(`.fl-actor[data-actor="${CSS.escape(a.id)}"]`));
    const put = (el, col, row) => { el.style.gridColumn = `${(col - 1) * w + 1} / span ${w}`; el.style.gridRow = String(row); el.dataset.col = col; el.dataset.row = row; };
    this.pos = new Map();
    let seq, row;
    if (this.compact) {
      // row 1: the card panel; then who starts it, and the steps, two to a row
      this.now.style.gridColumn = '1 / span 6';
      this.now.style.gridRow = '1';
      seq = [...ends, ...ins];
      row = 2;
    } else {
      // row 1: the first end and the card panel
      seq = [...ends.slice(1), ...ins];
      if (ends[0]) { put(ends[0], 1, 1); this.pos.set(ends[0], [1, 1]); }
      this.now.style.gridColumn = ends[0] ? '3 / span 4' : '1 / span 6';
      this.now.style.gridRow = '1';
      row = 2;
    }
    let col = 1, dirn = 1;
    seq.forEach((el) => {
      put(el, col, row); this.pos.set(el, [col, row]);
      if ((dirn > 0 && col === per) || (dirn < 0 && col === 1)) { row += 1; dirn = -dirn; } else col += dirn;
    });
    const lastRow = seq.length ? row - (((dirn > 0 && col === 1) || (dirn < 0 && col === per)) ? 1 : 0) : 1;
    const last = seq.length ? this.pos.get(seq[seq.length - 1]) : [1, 1];
    let dbRow = lastRow + 1;
    this.sideDown = false;
    if (outs.length) {
      const all = Array.from({ length: per }, (_, i) => per - i);
      const avail = all.filter((c) => c !== last[0]);
      if (outs.length <= avail.length) {
        const cols = avail.slice(-outs.length);
        outs.forEach((el, i) => { put(el, cols[i], dbRow); this.pos.set(el, [cols[i], dbRow]); });
        dbRow += 1;
      } else {
        // many handlers on the way back: their own rows, right to left
        let c = per, r = dbRow, d = -1;
        outs.forEach((el) => { put(el, c, r); this.pos.set(el, [c, r]); if ((d < 0 && c === 1) || (d > 0 && c === per)) { r += 1; d = -d; } else c += d; });
        dbRow = r + (c === (d < 0 ? per : 1) ? 0 : 1);
        this.sideDown = true;
      }
    }
    // databases along the bottom; on phones each takes the full width
    const span = this.compact ? 6 : dbs.length === 2 ? 3 : dbs.length >= 3 ? 2 : 6;
    dbs.forEach((el, i) => { el.style.gridColumn = `${(i * span) % 6 + 1} / span ${span}`; el.style.gridRow = String(dbRow + Math.floor((i * span) / 6)); });
    this.dbRow = dbRow;
  }

  unplace() {
    this.host.querySelectorAll('.fl-actor, .fl-station').forEach((el) => { el.style.gridColumn = ''; el.style.gridRow = ''; });
    this.now.style.gridColumn = ''; this.now.style.gridRow = '';
    this.host.querySelectorAll('.fl-service > .fl-head').forEach((e) => { e.style.left = ''; e.style.top = ''; e.style.maxWidth = ''; });
  }

  // a forward wire between two blocks, whichever way they sit
  snakeLink(a, b) {
    const ra = this.rect(a), rb = this.rect(b);
    if (!ra || !rb) return [];
    if (Math.abs(ra.cy - rb.cy) < 24 && ra.h < 400 && rb.h < 400) { const y = Math.min(ra.cy, rb.cy) ; return rb.cx > ra.cx ? [[ra.r, y], [rb.l, y]] : [[ra.l, y], [rb.r, y]]; }
    // side by side in one row, though of different heights: across the band they share
    const rowA = this.box(a)?.dataset.row, rowB = this.box(b)?.dataset.row;
    if (rowA && rowA === rowB && ra.h < 400 && rb.h < 400) {
      const y = (Math.max(ra.t, rb.t) + Math.min(ra.b, rb.b)) / 2;
      return rb.cx > ra.cx ? [[ra.r, y], [rb.l, y]] : [[ra.l, y], [rb.r, y]];
    }
    const down = rb.t >= ra.b - 2;
    const lo = Math.max(ra.l, rb.l) + 36, hi = Math.min(ra.r, rb.r) - 36;
    if (hi > lo) {
      // just right of the icons, so the wire never runs through a lane's name
      const x = Math.min(hi, Math.max(ra.l, rb.l) + (this.compact ? 46 : 70));
      return down ? [[x, ra.b], [x, rb.t]] : [[x, ra.t], [x, rb.b]];
    }
    if (down) { const y = (ra.b + rb.t) / 2; return [[ra.cx, ra.b], [ra.cx, y], [rb.cx, y], [rb.cx, rb.t]]; }
    const y = (ra.t + rb.b) / 2;
    return [[ra.cx, ra.t], [ra.cx, y], [rb.cx, y], [rb.cx, rb.b]];
  }

  // a way back to an end (or an error going straight back): up the left rail
  snakeBack(a, b) {
    const ra = this.rect(a), rb = this.rect(b);
    if (!ra || !rb) return [];
    // straight up when the target sits right above
    const rowA = Number(this.box(a)?.dataset.row), rowB = Number(this.box(b)?.dataset.row);
    if (rb.b <= ra.t && rb.l < ra.cx && ra.l < rb.r && rowA - rowB === 1) {
      const lo = Math.max(ra.l, rb.l) + 24, hi = Math.min(ra.r, rb.r) - 24;
      const x = Math.max(lo, Math.min(hi, Math.min(ra.cx, rb.cx) - 60));
      return [[x, ra.t], [x, rb.b]];
    }
    const rail = this.railX();
    const gy = ra.t - (this.compact ? 36 : 52); // in the gap above the lane, clear of the lane's name
    const startsLeft = ra.l - rail < 60 || ra.h >= 400;
    const pts = startsLeft ? [[ra.l, Math.min(ra.cy, ra.t + 40)], [rail, Math.min(ra.cy, ra.t + 40)]] : [[ra.cx - 40, ra.t], [ra.cx - 40, gy], [rail, gy]];
    pts.push([rail, rb.cy], [rb.l, rb.cy]);
    return pts;
  }

  railX() {
    const g = this.grid.getBoundingClientRect(), b = this.host.getBoundingClientRect();
    return g.left - b.left - (this.compact ? 12 : 26);
  }

  isBackTo(b) { return /:back$/.test(b) && !this.nodes[b].station && this.nodes[b].actor.kind !== 'db'; }

  snakeEdge(a, b) {
    if (this.isInner(a, b)) return [];
    if (this.isBackTo(b)) return this.snakeBack(a, b);
    return this.snakeLink(a, b);
  }

  // phones: the request rail runs down the left edge, the response rail up the right edge
  rails() {
    const w = this.host.clientWidth;
    const g = parseFloat(getComputedStyle(this.host).getPropertyValue('--fl-rail')) || 11;
    return { l: g, r: w - g };
  }

  // direction of travel: +1 along the request lane, -1 along the response lane
  dir(id) { return this.nodes[id].lane === 'out' ? -1 : 1; }

  exitPort(r, d) {
    if (this.mode === 'row') return [d > 0 ? r.r : r.l, r.cy];
    return [r.cx, d > 0 ? r.b : r.t];
  }

  entryPort(r, d) { return this.exitPort(r, -d); }

  // wire between two neighbours in the chain
  link(a, b) {
    const ra = this.rect(a), rb = this.rect(b);
    const d = this.dir(b);
    if (this.mode === 'col') {
      const g = this.rails();
      if (d > 0) return [[ra.l, ra.cy], [g.l, ra.cy], [g.l, rb.cy], [rb.l, rb.cy]];
      return [[ra.r, ra.cy], [g.r, ra.cy], [g.r, rb.cy], [rb.r, rb.cy]];
    }
    const p1 = this.exitPort(ra, d), p2 = this.entryPort(rb, d);
    if (this.mode === 'row') {
      if (Math.abs(p1[1] - p2[1]) < 1.5) return [p1, [p2[0], p1[1]]];
      const xm = (p1[0] + p2[0]) / 2;
      return [p1, [xm, p1[1]], [xm, p2[1]], p2];
    }
    if (Math.abs(p1[0] - p2[0]) < 1.5) return [p1, [p1[0], p2[1]]];
    const ym = (p1[1] + p2[1]) / 2;
    return [p1, [p1[0], ym], [p2[0], ym], p2];
  }

  // a shortcut, for example an error going straight back to the user
  direct(a, b) {
    const ra = this.rect(a), rb = this.rect(b);
    if (this.mode === 'row') {
      const down = rb.cy > ra.cy;
      const start = [ra.cx, down ? ra.b : ra.t];
      const end = [rb.cx < ra.cx ? rb.r : rb.l, rb.cy];
      return [[ra.cx, ra.cy], start, [ra.cx, rb.cy], end, [rb.cx, rb.cy]];
    }
    const g = this.rails();
    return [[ra.cx, ra.cy], [ra.r, ra.cy], [g.r, ra.cy], [g.r, rb.cy], [rb.r, rb.cy], [rb.cx, rb.cy]];
  }

  // inside the database: the query goes into the table, the result comes back out
  inner(a, b) {
    const ra = this.rect(a), rb = this.rect(b);
    const table = this.host.querySelector(`[data-table="${CSS.escape(this.nodes[a].actor.id)}"] tbody`);
    const rt = table ? rel(table, this.host.getBoundingClientRect()) : null;
    const pts = [[ra.cx, ra.cy]];
    if (rt) {
      if (this.mode === 'row') pts.push([ra.cx, rt.cy], [rb.cx, rt.cy]);
      else pts.push([ra.cx, rt.cy]);
    }
    pts.push([rb.cx, rb.cy]);
    return pts;
  }

  isInner(a, b) {
    return this.nodes[a]?.actor === this.nodes[b]?.actor && this.nodes[a].actor.kind === 'db';
  }

  route(a, b, how) {
    if (this.mode === 'snake') {
      if (how === 'direct') return dedupe(this.isBackTo(b) || this.nodes[b]?.actor?.kind !== 'db' ? this.snakeBack(a, b) : this.snakeLink(a, b));
      const i = this.chain.indexOf(a), j = this.chain.indexOf(b);
      if (i < 0 || j < 0 || j <= i) return dedupe(this.snakeBack(a, b));
      let pts = [];
      for (let k = i; k < j; k++) pts = pts.concat(this.snakeEdge(this.chain[k], this.chain[k + 1]));
      return dedupe(pts);
    }
    if (how === 'direct') return dedupe(this.direct(a, b));
    const i = this.chain.indexOf(a), j = this.chain.indexOf(b);
    if (i < 0 || j < 0 || j <= i) return dedupe(this.direct(a, b));
    let pts = [];
    for (let k = i; k < j; k++) {
      const x = this.chain[k], y = this.chain[k + 1];
      const rx = this.rect(x), ry = this.rect(y);
      if (this.isInner(x, y)) { pts = pts.concat(this.inner(x, y)); continue; }
      pts.push([rx.cx, rx.cy]);
      pts = pts.concat(this.link(x, y));
      pts.push([ry.cx, ry.cy]);
    }
    return dedupe(pts);
  }

  drawWires() {
    if (this.mode === 'snake') return this.drawSnake();
    const r = this.host.getBoundingClientRect();
    const svg = this.wires;
    svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    svg.setAttribute('width', r.width);
    svg.setAttribute('height', r.height);
    this.trail.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    this.trail.setAttribute('width', r.width);
    this.trail.setAttribute('height', r.height);
    let html = `<defs><marker id="${this.mid()}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1 1.5L9 5L1 8.5z" class="fl-arrow"/></marker></defs>`;
    for (let k = 0; k < this.chain.length - 1; k++) {
      const a = this.chain[k], b = this.chain[k + 1];
      if (this.isInner(a, b)) continue;
      const lane = this.nodes[b].lane;
      html += `<path class="fl-wire fl-wire-${lane}" data-from="${a}" data-to="${b}" d="${pathD(this.link(a, b))}" marker-end="url(#${this.mid()})"/>`;
    }
    svg.innerHTML = html;
  }

  mid() { this._mid ??= `fl-arrow-${Math.random().toString(36).slice(2, 8)}`; return this._mid; }

  // Wires in the zigzag layout: the way travelled so far is solid, the stretch being
  // travelled now marches, the rest stays faint. An error's way back is drawn in red.
  drawSnake() {
    const r = this.host.getBoundingClientRect();
    const svg = this.wires;
    [svg, this.trail].forEach((e) => { e.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); e.setAttribute('width', r.width); e.setAttribute('height', r.height); });
    const m = this.mid();
    const mk = (id, cls) => `<marker id="${m}-${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1.5L9 5L1 8.5z" class="${cls}"/></marker>`;
    let html = `<defs>${mk('f', 'fl-mk-faint')}${mk('d', 'fl-mk-done')}${mk('x', 'fl-mk-fail')}</defs>`;
    // a soft lane behind the stations of each service, named by the service
    this.actors.filter((a) => a.kind === 'service').forEach((a) => {
      const els = (a.stations || []).map((s) => this.nodes[s.id] && this.box(s.id)).filter(Boolean).map((e) => rel(e, r));
      const head = this.host.querySelector(`.fl-actor[data-actor="${CSS.escape(a.id)}"] > .fl-head`);
      if (!els.length) return;
      // one lane per row, so a lane never wraps around empty space
      const rows = new Map();
      els.forEach((e) => { const k = Math.round(e.t / 20); rows.set(k, [...(rows.get(k) || []), e]); });
      let top = null;
      [...rows.values()].forEach((rw) => {
        const l = Math.min(...rw.map((e) => e.l)) - 12, t = Math.min(...rw.map((e) => e.t)) - 30, rr = Math.max(...rw.map((e) => e.r)) + 12, b = Math.max(...rw.map((e) => e.b)) + 12;
        html += `<rect class="fl-lane-bg" x="${l.toFixed(1)}" y="${t.toFixed(1)}" width="${(rr - l).toFixed(1)}" height="${(b - t).toFixed(1)}" rx="20"/>`;
        if (!top || t < top.t) top = { l, t, r: rr };
      });
      if (head && top) {
        const g = rel(this.grid, r);
        // on phones a lane can be narrower than its name: keep the name inside it
        head.style.maxWidth = this.compact ? `${Math.max(60, top.r - top.l - 20)}px` : '';
        head.style.left = `${Math.max(top.l + 12, top.r - head.offsetWidth - 10) - g.l}px`;
        head.style.top = `${top.t + 4 - g.t}px`;
      }
    });
    const st = this.state || {};
    const at = st.at;
    const idx = this.chain.indexOf(at);
    const direct = st.route === 'direct';
    const failBack = direct && FAIL.test(`${st.token?.title || ''} ${st.token?.meta || ''} ${st.token?.pill || ''}`);
    const from = this.prevAt;
    // while the card is still on its way, the stretch ahead stays faint: the yellow
    // trail draws it, so the wire never shows the way before the card has gone it
    const pending = this.flying;
    const curEdges = new Set();
    if (!pending && !direct && from && at && this.chain.indexOf(from) < idx) for (let k = this.chain.indexOf(from); k < idx; k++) curEdges.add(k);
    const doneUpTo = direct || pending ? this.chain.indexOf(this.directFrom ?? from) : idx;
    for (let k = 0; k < this.chain.length - 1; k++) {
      const a = this.chain[k], b = this.chain[k + 1];
      const pts = this.snakeEdge(a, b);
      if (pts.length < 2) continue;
      const back = this.isBackTo(b);
      const done = k < doneUpTo;
      const cls = curEdges.has(k) ? 'is-cur' : done ? 'is-done' : 'is-faint';
      html += `<path class="fl-w ${back ? 'fl-w-back' : ''} ${cls}" data-from="${a}" data-to="${b}" d="${pathD(pts)}" marker-end="url(#${m}-${done || curEdges.has(k) ? 'd' : 'f'})"/>`;
    }
    if (direct && !pending && this.directFrom && at) {
      const pts = this.route(this.directFrom, at, 'direct');
      if (pts.length > 1) html += `<path class="fl-w fl-w-back is-done ${failBack ? 'is-fail' : ''}" d="${pathD(pts)}" marker-end="url(#${m}-${failBack ? 'x' : 'd'})"/>`;
    }
    svg.innerHTML = html;
    this.restPill();
  }

  // the yellow card rests on the wire leading into the block that holds it, never on text
  restPill() {
    let pill = this.fx.querySelector('.fl-pill.is-rest');
    const st = this.state;
    const label = st?.token?.pill ?? st?.token?.title ?? '';
    if (this.mode !== 'snake' || !st?.at || !label || this.flying) { pill?.remove(); return; }
    if (!pill) { pill = document.createElement('div'); pill.className = 'fl-pill is-rest'; this.fx.appendChild(pill); }
    pill.textContent = label;
    const failed = st.route === 'direct' && FAIL.test(`${st.token?.title || ''} ${st.token?.meta || ''} ${label}`);
    pill.classList.toggle('is-fail', failed);
    const w = pill.offsetWidth, hh = pill.offsetHeight;
    const i = this.chain.indexOf(st.at);
    let pts = null;
    if (st.route === 'direct' && this.directFrom) pts = this.route(this.directFrom, st.at, 'direct');
    else if (i > 0) { let k = i; while (k > 0 && this.isInner(this.chain[k - 1], this.chain[k])) k--; if (k > 0) pts = this.snakeEdge(this.chain[k - 1], this.chain[k]); }
    let x, y;
    const W = this.host.clientWidth;
    if (pts && pts.length > 1) {
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', pathD(pts)); this.trail.appendChild(p);
      const L = p.getTotalLength(); const pt = p.getPointAtLength(L * (st.route === 'direct' || this.isBackTo(st.at) ? 0.88 : 0.55)); p.remove();
      x = pt.x - w / 2; y = pt.y - hh / 2;
      const a = pts[0], b = pts[pts.length - 1];
      // a short side-by-side wire: rest just above it, in the gap
      if (Math.abs(a[1] - b[1]) < 1 && Math.abs(a[0] - b[0]) < w + 24) { const rb = this.rect(st.at); y = rb.t - hh - 6; }
    } else {
      const rb = this.rect(st.at);
      x = rb.r - w - 10; y = rb.t - hh / 2;
    }
    pill.style.transform = `translate(${Math.max(4, Math.min(W - w - 4, x)).toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /* ----- state ----- */

  set(state) {
    if (this.state !== state && !this.flying && this._goCaller !== state) { /* direct jumps keep whatever go() recorded */ }
    this.state = state;
    const h = this.host;
    // slots: live token, or a white record card left behind
    Object.entries(this.nodes).forEach(([id, n]) => {
      const live = state.at === id && state.token;
      const ghost = state.ghosts?.[id];
      n.slot.innerHTML = live ? cardHtml(state.token, 'fl-card fl-token') : ghost ? cardHtml(ghost, 'fl-card fl-ghost') : '';
      n.slot.classList.toggle('is-filled', !!(live || ghost));
    });
    // stations
    const active = state.active ?? (this.nodes[state.at]?.station ? [state.at] : []);
    // remember skipped handlers for the rest of the run, so they stay faded after the card passes
    if (!this.skipMemo || state.at === this.chain[0] || state.route === 'reset') { this.skipMemo = {}; this.noteMemo = {}; }
    Object.assign(this.noteMemo, state.notes || {});
    Object.entries(state.notes || {}).forEach(([id, n]) => { if (/\b(skipped|not for |not registered|shadowed|not run)/i.test(n)) this.skipMemo[id] = n; });
    (state.skip || []).forEach((id) => { this.skipMemo[id] ??= ''; });
    h.querySelectorAll('.fl-station').forEach((s) => {
      const id = s.dataset.station;
      s.classList.toggle('is-active', active.includes(id));
      s.classList.toggle('is-dim', (state.dim || []).includes(id));
      const skipped = !active.includes(id) && id in this.skipMemo;
      // a station keeps what happened there for the rest of the run
      const note = state.notes?.[id] || (skipped ? this.skipMemo[id] : this.noteMemo[id] || '');
      s.classList.toggle('is-done', !active.includes(id) && !skipped && !state.notes?.[id] && !!this.noteMemo[id]);
      // a handler that doesn't apply to this event fades out instead of looking like it runs
      s.classList.toggle('is-skipped', skipped);
      const el = s.querySelector('.fl-st-note');
      el.textContent = note;
      el.hidden = !note;
    });
    h.querySelectorAll('.fl-actor').forEach((a) => a.classList.toggle('is-active', (state.actorsOn || []).includes(a.dataset.actor)));
    // the card panel and what each end is doing now
    this.nowCard.innerHTML = state.token ? cardHtml(state.token, 'fl-card fl-token') : '';
    const failed = state.route === 'direct' && FAIL.test(`${state.token?.title || ''} ${state.token?.meta || ''} ${state.token?.pill || ''}`);
    this.now.classList.toggle('is-fail', failed);
    const holder = this.nodes[state.at];
    this.actors.filter((a) => a.kind !== 'service' && a.kind !== 'db').forEach((a) => {
      const el = h.querySelector(`.fl-actor[data-actor="${CSS.escape(a.id)}"]`);
      const back = state.at === `${a.id}:back`;
      el.classList.toggle('is-on', state.at === a.id || back);
      el.classList.toggle('is-fail', back && failed);
      const cap = el.querySelector('.fl-end-cap');
      if (cap) cap.textContent = back ? (failed ? 'Gets the error' : a.inCaption ?? 'Receives') : a.outCaption ?? 'Sends';
    });
    this.actors.filter((a) => a.kind === 'db').forEach((a) => {
      const el = h.querySelector(`.fl-actor[data-actor="${CSS.escape(a.id)}"]`);
      el.classList.toggle('is-on', holder?.actor === a && !holder.station);
      el.classList.toggle('is-dim', (state.dim || []).includes(a.id));
    });
    h.querySelectorAll('.fl-station').forEach((s) => s.classList.toggle('is-on', !!holder?.station && s.dataset.station === state.at && !s.classList.contains('is-skipped')));
    // the block that turned the request away stays red while its error goes back
    h.querySelectorAll('.fl-station').forEach((s) => s.classList.toggle('is-failed', failed && s.dataset.station === this.directFrom));
    // tables
    this.actors.filter((a) => a.kind === 'db').forEach((a) => this.renderTable(a, state.tables?.[a.id]));
    this.schedule();
  }

  renderTable(a, ts = {}) {
    const t = a.table;
    const rows = ts.rows ?? t.rows;
    const key = t.key ?? t.columns[0];
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
    const cells = ts.cells || {}, old = ts.old || {};
    const body = this.host.querySelector(`[data-table="${CSS.escape(a.id)}"] tbody`);
    body.innerHTML = rows.length ? rows.map((r) => {
      const k = String(r[key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
      return `<tr data-key="${esc(k)}"${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => {
        const on = (cells[k] || []).includes(c);
        const o = old[k]?.[c];
        return `<td${on ? ' class="is-hi"' : ''}>${o !== undefined ? `<s>${esc(o)}</s> ` : ''}${esc(r[c])}</td>`;
      }).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    const count = this.host.querySelector(`[data-table="${CSS.escape(a.id)}"] .fl-table-count`);
    const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
    count.textContent = `${n} row${n === 1 ? '' : 's'}`;
  }

  /**
   * Move to a new state. When animate is on and the token changes node,
   * a yellow pill travels the wire from the old node to the new one first.
   */
  async go(state, { animate = true, isCurrent = () => true } = {}) {
    const prev = this.state;
    this.prevAt = prev?.at || null;
    if (state.route === 'direct') this.directFrom = prev?.at || this.directFrom;
    else this.directFrom = null;
    if (this.mode === 'snake') {
      const moving = animate && !reducedMotion() && prev && prev.at && state.at && prev.at !== state.at && !this.isInner(prev.at, state.at);
      if (moving) {
        this.flying = true;
        this.fx.querySelector('.fl-pill.is-rest')?.remove();
        // the way ahead stays faint until the card has travelled it
        this.state = { ...state, token: null };
        this.drawSnake();
        const pts = this.route(prev.at, state.at, state.route);
        const failed = state.route === 'direct' && FAIL.test(`${state.token?.title || ''} ${state.token?.meta || ''} ${state.token?.pill || ''}`);
        if (failed && !reducedMotion()) this.rect(prev.at) && this.box(prev.at)?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
        await this.fly(pts, state.token?.pill ?? state.token?.title ?? '', failed);
        this.flying = false;
        if (!isCurrent()) return;
      }
      this.set(state);
      if (animate && !reducedMotion()) this.enter(state, prev);
      return;
    }
    const moving = animate && !reducedMotion() && prev && prev.at && state.at && prev.at !== state.at;
    if (!moving) {
      this.set(state);
      if (animate && !reducedMotion()) this.enter(state, prev);
      return;
    }
    // departure: the old token leaves its slot (a record may stay behind)
    const from = this.nodes[prev.at].slot;
    const g = state.ghosts?.[prev.at];
    from.innerHTML = g ? cardHtml(g, 'fl-card fl-ghost') : '';
    from.classList.toggle('is-filled', !!g);
    // on phones an emptied slot folds away, so measure the route after it has
    if (this.mode === 'col') this.drawWires();
    const pts = this.route(prev.at, state.at, state.route);
    await this.fly(pts, state.token?.pill ?? state.token?.title ?? '');
    if (!isCurrent()) return;
    this.set(state);
    this.enter(state, prev);
  }

  // entrance animations after a state is drawn
  enter(state, prev) {
    const tok = this.host.querySelector('.fl-token');
    if (tok) {
      const same = prev && prev.at === state.at;
      tok.animate(same
        ? [{ transform: 'scale(.97)' }, { transform: 'scale(1)' }]
        : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: same ? 260 : 320, easing: EASE_OUT });
    }
    // rows and cells that were read, added or changed glow as the data lands
    const hiBg = getComputedStyle(this.host).getPropertyValue('--hi').trim() || '#FFD23F';
    this.host.querySelectorAll('.fl-table tr.is-hi td, .fl-table tr.is-fresh td, .fl-table tr.is-struck td, .fl-table td.is-hi').forEach((td) => {
      td.animate([{ backgroundColor: 'transparent', boxShadow: `inset 0 0 0 2px ${hiBg}` }, { backgroundColor: hiBg, boxShadow: 'inset 0 0 0 0 transparent' }],
        { duration: 650 / speed(), easing: EASE_OUT });
    });
    this.host.querySelectorAll('.fl-table tr.is-fresh').forEach((tr, i) => {
      tr.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: i * 90, easing: EASE_OUT, fill: 'backwards' });
    });
  }

  fly(pts, label, failed = false) {
    if (pts.length < 2) return Promise.resolve();
    let len = 0;
    const segs = pts.slice(1).map((p, i) => { const l = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); len += l; return l; });
    const duration = (this.mode === 'snake' ? Math.max(320, Math.min(560, 260 + len * 0.35)) : Math.max(420, Math.min(700, 300 + len * 0.55))) / speed();
    // trail: the wire being travelled draws in yellow
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', pathD(pts));
    path.setAttribute('class', failed ? 'fl-trail-path is-fail' : 'fl-trail-path');
    this.trail.appendChild(path);
    const total = path.getTotalLength();
    path.style.strokeDasharray = `${total}`;
    path.animate([{ strokeDashoffset: total }, { strokeDashoffset: 0 }], { duration, easing: EASE_TRAVEL, fill: 'both' });
    // pill
    const pill = document.createElement('div');
    pill.className = failed ? 'fl-pill is-fail' : 'fl-pill';
    pill.textContent = label;
    this.fx.appendChild(pill);
    const w = pill.offsetWidth, h = pill.offsetHeight;
    let acc = 0;
    const frames = pts.map((p, i) => {
      if (i) acc += segs[i - 1];
      return { transform: `translate(${p[0] - w / 2}px, ${p[1] - h / 2}px)`, offset: len ? acc / len : i / (pts.length - 1) };
    });
    frames[0].opacity = 0; frames[0].transform += ' scale(.8)';
    frames.splice(1, 0, { ...frames[0], opacity: 1, transform: frames[0].transform.replace(' scale(.8)', ''), offset: Math.min(0.08, frames[1].offset / 2) });
    const anim = pill.animate(frames, { duration, easing: EASE_TRAVEL, fill: 'both' });
    return anim.finished.catch(() => {}).then(() => {
      pill.remove();
      path.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => path.remove());
    });
  }

  // stop any running travel (used when the reader jumps between steps)
  settle() {
    this.fx.querySelectorAll('.fl-pill:not(.is-rest)').forEach((p) => p.remove());
    this.trail.innerHTML = '';
    this.flying = false;
  }
}

/* Usage

import { Flow } from '../flow.js';

const flow = new Flow(document.getElementById('my-flow'), {
  actors: [
    { id: 'user', kind: 'user', title: 'User', sub: 'Browser', outCaption: 'Request', inCaption: 'Response' },
    { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.6, stations: [
      { id: 'before', title: 'before', code: "'UPDATE', Books" },             // lane 'in' (default)
      { id: 'on', title: 'on', code: 'generic handler' },
      { id: 'after', title: 'after', code: "'READ', Books", lane: 'out' },  // runs on the way back
    ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.4,
      table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: [...] } },
  ],
});

Nodes (where a token can be): 'user', each station id, 'db', 'db:back', 'user:back'.
The token travels user -> stations (in) -> db -> db:back -> stations (out) -> user:back.

A state:
{
  at: 'before',                                // node holding the yellow token
  token: { title: 'req', meta: 'cds.Request',  // readable card
           lines: [['event', "'READ'"], 'free text'], em: [0], pill: 'req' },
  route: 'direct',                             // optional: shortcut instead of the chain
  active: ['before'], dim: ['after'],          // stations to ring or fade (active defaults to [at])
  notes: { after: 'not for READ' },            // small status text per station
  ghosts: { user: { title: 'GET /Books' } },   // white record cards left in slots
  tables: { db: { rows, hi: [201], fresh: [252], struck: [], cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } },
}

flow.set(state) draws it instantly; await flow.go(state, { animate, isCurrent }) travels first.
*/

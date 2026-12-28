// Lab: manual controls for a flow. The reader edits the input (a payload, a query,
// an option, which handlers are registered), runs it, and the flow plays what CAP
// does with it. "Try this" presets load ready-made inputs, and "Run all checks"
// runs every preset and compares the outcome with the one capire describes.
//
// The scene supplies the simulation. It must follow capire, and it throws a
// LabError for any input it can't model, so the page says so instead of guessing.
//
//   const lab = new Lab(host, {
//     fields: [{ id, label, type: 'text'|'number'|'select'|'toggle'|'json'|'textarea', options, hint, rows }],
//     defaults: { ... },
//     presets: [{ label, values, expect, note }],   // expect: an outcome string
//     run(values) { return { steps, outcome, code } } // or throw new LabError('...')
//     onRun(result, values, how) { ... }            // load result.steps into the player
//   });

import { record } from './progress.js';
import { currentSlug } from './path.js';
import { getProgress } from './progress.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export class LabError extends Error {}

let uid = 0;

export class Lab {
  constructor(host, opts) {
    this.o = { title: 'Try it yourself', intro: 'Change the input, then run it and watch the flow.', simulated: 'This is a simulation in your browser that follows capire. It does not run CAP.', ...opts };
    this.host = host;
    this.id = `lab${++uid}`;
    this.values = { ...this.o.defaults };
    this.build();
  }

  build() {
    const o = this.o;
    const h = this.host;
    h.classList.add('lab');
    const field = (f) => {
      const id = `${this.id}-${f.id}`;
      const v = this.values[f.id];
      const hint = f.hint ? `<span class="lab-hint" id="${id}-h">${esc(f.hint)}</span>` : '';
      const desc = f.hint ? ` aria-describedby="${id}-h"` : '';
      if (f.type === 'toggle') {
        return `<label class="lab-toggle" for="${id}"><input type="checkbox" id="${id}" data-f="${f.id}"${v ? ' checked' : ''}${desc}><span>${f.label}</span></label>${hint}`;
      }
      let input;
      if (f.type === 'select') {
        input = `<select id="${id}" data-f="${f.id}"${desc}>${f.options.map((x) => {
          const [val, lab] = Array.isArray(x) ? x : [x, x];
          return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
        }).join('')}</select>`;
      } else if (f.type === 'json' || f.type === 'textarea') {
        input = `<textarea id="${id}" data-f="${f.id}" rows="${f.rows ?? 4}" spellcheck="false" autocapitalize="off" autocomplete="off"${desc}>${esc(v)}</textarea>`;
      } else {
        input = `<input id="${id}" data-f="${f.id}" type="${f.type === 'number' ? 'number' : 'text'}" inputmode="${f.type === 'number' ? 'decimal' : 'text'}" value="${esc(v)}" spellcheck="false" autocapitalize="off" autocomplete="off"${desc}>`;
      }
      return `<div class="lab-field${f.wide ? ' is-wide' : ''}"><label for="${id}">${f.label}</label>${input}${hint}</div>`;
    };
    h.innerHTML = `
      <div class="lab-head">
        <h3 class="lab-title">${esc(o.title)}</h3>
        <p class="lab-intro">${o.intro}</p>
      </div>
      ${o.presets?.length ? `<div class="lab-presets" role="group" aria-label="Try this">
        <span class="lab-presets-l">Try this</span>
        ${o.presets.map((p, i) => `<button type="button" data-preset="${i}">${p.label}</button>`).join('')}
      </div>` : ''}
      ${o.challenges?.length ? `<div class="lab-challenges">
        <h4 class="lab-sub">Challenges</h4>
        <ul>${o.challenges.map((c, i) => `<li><button type="button" data-ch="${i}"><span class="lab-ch-t">${c.title}</span><span class="lab-ch-s" data-ch-state="${i}"></span></button></li>`).join('')}</ul>
        <div class="lab-goal" aria-live="polite" hidden></div>
      </div>` : ''}
      <form class="lab-form" novalidate>
        <div class="lab-fields">${o.fields.map(field).join('')}</div>
        <div class="lab-actions">
          <button type="submit" class="lab-run">Run it</button>
          <button type="button" class="lab-reset">Reset</button>
          ${o.presets?.length ? '<button type="button" class="lab-check">Run all checks</button>' : ''}
          ${o.presets?.length > 1 ? '<button type="button" class="lab-cmp-open" aria-expanded="false">Compare two runs</button>' : ''}
        </div>
      </form>
      ${o.presets?.length > 1 ? `<div class="lab-compare" hidden>
        <div class="lab-cmp-pick">
          <div class="lab-field"><label for="${this.id}-ca">Left</label><select id="${this.id}-ca"><option value="mine">Your input</option>${o.presets.map((p, i) => `<option value="${i}">${esc(p.label.replace(/<[^>]+>/g, ''))}</option>`).join('')}</select></div>
          <div class="lab-field"><label for="${this.id}-cb">Right</label><select id="${this.id}-cb">${o.presets.map((p, i) => `<option value="${i}"${i === 1 ? ' selected' : ''}>${esc(p.label.replace(/<[^>]+>/g, ''))}</option>`).join('')}</select></div>
        </div>
        <div class="lab-cmp-out"></div>
      </div>` : ''}
      <div class="lab-out" aria-live="polite"></div>
      <div class="lab-checks" hidden></div>
      <p class="lab-sim">${o.simulated}</p>`;
    this.out = h.querySelector('.lab-out');
    this.checks = h.querySelector('.lab-checks');
    h.querySelector('.lab-form').addEventListener('submit', (e) => { e.preventDefault(); this.run('run'); });
    h.querySelector('.lab-reset').addEventListener('click', () => { this.set(this.o.defaults); this.out.innerHTML = ''; this.checks.hidden = true; this.o.onReset?.(); });
    h.querySelector('.lab-check')?.addEventListener('click', () => this.checkAll());
    const cmpBtn = h.querySelector('.lab-cmp-open');
    if (cmpBtn) {
      const box = h.querySelector('.lab-compare');
      cmpBtn.addEventListener('click', () => { box.hidden = !box.hidden; cmpBtn.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) this.compare(); });
      box.addEventListener('change', () => this.compare());
    }
    this.paintChallenges();
    h.addEventListener('click', (e) => {
      const c = e.target.closest('button[data-ch]');
      if (c) this.startChallenge(+c.dataset.ch);
      const hint = e.target.closest('[data-hint]');
      if (hint) { const box = this.host.querySelector('.lab-goal-hint'); box.hidden = false; }
      const sol = e.target.closest('[data-solution]');
      if (sol) { const ch = this.o.challenges[this.active]; this.set({ ...this.o.defaults, ...ch.start, ...ch.solution }); this.host.querySelector('.lab-goal-hint').hidden = false; }
    });
    h.addEventListener('click', (e) => {
      const p = e.target.closest('button[data-preset]');
      if (p) { this.endChallenge(); const pr = this.o.presets[+p.dataset.preset]; this.set({ ...this.o.defaults, ...pr.values }); this.run('preset', pr); return; }
      const s = e.target.closest('button[data-show]');
      if (s) { const pr = this.o.presets[+s.dataset.show]; this.set({ ...this.o.defaults, ...pr.values }); this.run('preset', pr); }
    });
    h.addEventListener('input', (e) => { const f = e.target.closest('[data-f]'); if (f) this.values[f.dataset.f] = this.read(f); });
    h.addEventListener('change', (e) => { const f = e.target.closest('[data-f]'); if (f) this.values[f.dataset.f] = this.read(f); });
  }

  read(el) {
    const f = this.o.fields.find((x) => x.id === el.dataset.f);
    if (f.type === 'toggle') return el.checked;
    if (f.type === 'number') return el.value === '' ? '' : Number(el.value);
    return el.value;
  }

  set(values) {
    this.values = { ...this.o.defaults, ...values };
    this.host.querySelectorAll('[data-f]').forEach((el) => {
      const v = this.values[el.dataset.f];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
    });
  }

  // run the simulation; returns the result or null
  simulate(values) {
    try {
      const r = this.o.run(values);
      if (!r || !r.steps?.length) throw new LabError('Nothing to show for this input.');
      return { ok: true, r };
    } catch (err) {
      if (err instanceof LabError || err instanceof SyntaxError) return { ok: false, msg: err instanceof SyntaxError ? `Couldn't read that as JSON: ${err.message}` : err.message };
      console.error(err);
      return { ok: false, msg: 'The simulation could not model this input.' };
    }
  }

  run(how, preset) {
    const res = this.simulate(this.values);
    if (!res.ok) {
      this.out.innerHTML = `<p class="lab-msg is-error" role="alert"><strong>Can't run this.</strong> ${esc(res.msg)}</p>`;
      return;
    }
    const { r } = res;
    const tone = r.tone ? (r.tone === 'ok' ? 'is-ok' : 'is-fail') : /^(2\d\d|ok|done)/i.test(r.outcome) ? 'is-ok' : 'is-fail';
    this.out.innerHTML = `<p class="lab-msg ${tone}"><span class="lab-outcome">${esc(r.outcome)}</span>${preset?.note ? ` ${preset.note}` : r.summary ? ` ${r.summary}` : ''}</p>`;
    this.o.onRun(r, this.values, how);
    record('lab', currentSlug());
    this.checkChallenge(r);
  }

  /* challenges: a goal, start values and a check on the result */
  paintChallenges() {
    const done = getProgress().topics[currentSlug()]?.challenges || [];
    this.o.challenges?.forEach((c, i) => {
      const el = this.host.querySelector(`[data-ch-state="${i}"]`);
      if (el) el.textContent = done.includes(c.id ?? `c${i}`) ? 'Solved' : 'Start';
    });
  }

  endChallenge() {
    this.active = null;
    const g = this.host.querySelector('.lab-goal');
    if (g) { g.hidden = true; g.innerHTML = ''; }
  }

  startChallenge(i) {
    const c = this.o.challenges[i];
    this.active = i;
    this.set({ ...this.o.defaults, ...c.start });
    const g = this.host.querySelector('.lab-goal');
    g.hidden = false;
    g.innerHTML = `<p class="lab-goal-t"><strong>Challenge:</strong> ${c.task}</p>
      <p class="lab-goal-hint" hidden>${c.hint ?? ''}</p>
      <p class="lab-goal-state">Change the fields above, then press Run it.</p>
      <div class="lab-goal-act">${c.hint ? '<button type="button" data-hint>Show a hint</button>' : ''}${c.solution ? '<button type="button" data-solution>Show a solution</button>' : ''}</div>`;
    this.out.innerHTML = '';
    g.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  checkChallenge(r) {
    if (this.active == null) return;
    const c = this.o.challenges[this.active];
    let ok = true, why = '';
    if (c.outcome && r.outcome !== c.outcome) { ok = false; why = `The outcome was ${r.outcome}, not ${c.outcome}.`; }
    if (ok && c.check) { const v = c.check(this.values, r); if (v !== true) { ok = false; why = typeof v === 'string' ? v : 'Not yet.'; } }
    const st = this.host.querySelector('.lab-goal-state');
    if (!st) return;
    st.className = `lab-goal-state ${ok ? 'is-ok' : 'is-fail'}`;
    st.innerHTML = ok ? `<strong>Solved.</strong> ${c.done ?? ''}` : `<strong>Not yet.</strong> ${esc(why)}`;
    if (ok) { record('challenge', currentSlug(), { id: c.id ?? `c${this.active}` }); this.paintChallenges(); }
  }

  /* compare two runs side by side */
  compare() {
    const h = this.host;
    const a = h.querySelector(`#${this.id}-ca`).value, b = h.querySelector(`#${this.id}-cb`).value;
    const vals = (k) => (k === 'mine' ? this.values : { ...this.o.defaults, ...this.o.presets[+k].values });
    const name = (k) => (k === 'mine' ? 'Your input' : this.o.presets[+k].label);
    const A = this.simulate(vals(a)), B = this.simulate(vals(b));
    const simple = document.documentElement.classList.contains('is-simple');
    const txt = (st) => String((simple && st.simple) || st.cap || st.caption || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const col = (R) => (R.ok ? R.r.steps.map(txt) : []);
    const ca = col(A), cb = col(B);
    const n = Math.max(ca.length, cb.length);
    const rows = Array.from({ length: n }, (_, i) => {
      const x = ca[i] ?? '', y = cb[i] ?? '';
      return `<tr class="${x === y ? '' : 'is-diff'}"><th scope="row">${i + 1}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`;
    }).join('');
    const head = (R, k) => `<th scope="col"><span>${name(k)}</span><strong class="${R.ok && /^(2\d\d|ok|done)/i.test(R.r.outcome) ? 'is-ok' : 'is-fail'}">${esc(R.ok ? R.r.outcome : `Can't run: ${R.msg}`)}</strong></th>`;
    h.querySelector('.lab-cmp-out').innerHTML = `<div class="lab-cmp-scroll"><table class="lab-cmp"><thead><tr><th scope="col"><span class="visually-hidden">Step</span></th>${head(A, a)}${head(B, b)}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="lab-cmp-note">Rows that differ are marked. Both sides come from the same simulation.</p>`;
  }

  checkAll() {
    const rows = this.o.presets.map((p, i) => {
      const res = this.simulate({ ...this.o.defaults, ...p.values });
      const got = res.ok ? res.r.outcome : `cannot run: ${res.msg}`;
      const pass = res.ok && got === p.expect;
      return { p, i, got, pass };
    });
    const n = rows.filter((x) => x.pass).length;
    this.checks.hidden = false;
    this.checks.innerHTML = `<p class="lab-checks-sum">${n} of ${rows.length} checks match ${document.documentElement.dataset.src || 'capire'}</p>
      <ul class="lab-checklist">${rows.map(({ p, i, got, pass }) => `<li class="${pass ? 'is-pass' : 'is-miss'}">
        <span class="lab-mark" aria-hidden="true">${pass ? '✓' : '✗'}</span>
        <span class="lab-check-t"><strong>${p.label}</strong><span>Expected ${esc(p.expect)}${pass ? '' : `, got ${esc(got)}`}</span></span>
        <button type="button" data-show="${i}">Show</button>
      </li>`).join('')}</ul>`;
  }
}

/* Helpers for scenes */

// Parse JSON from a textarea; empty text is undefined. Throws LabError with a readable message.
export function parseJson(text, what = 'The body') {
  const t = String(text ?? '').trim();
  if (!t) return undefined;
  try { return JSON.parse(t); } catch (e) { throw new LabError(`Couldn't read ${what.charAt(0).toLowerCase() + what.slice(1)} as JSON (${e.message.replace(/^JSON\.parse: /, '')}).`); }
}

// Put a collapsible lab right above the stage's flow, and bring the flow into view on each run.
export function mountLab(stage, opts) {
  const flowStage = stage.querySelector('.flow-stage');
  const box = document.createElement('details');
  box.className = 'lab-box';
  box.innerHTML = `<summary><span class="lab-sum-t">Edit and run it yourself</span><span class="lab-sum-s">${opts.summary ?? 'Change the input, run checks'}</span></summary><div class="lab-body"></div>`;
  flowStage.parentNode.insertBefore(box, flowStage);
  const onRun = opts.onRun;
  const lab = new Lab(box.querySelector('.lab-body'), {
    ...opts,
    onRun(r, v, how) {
      onRun(r, v, how);
      const top = flowStage.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) {
        flowStage.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    },
  });
  lab.box = box;
  return lab;
}

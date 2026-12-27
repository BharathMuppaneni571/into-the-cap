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
      <form class="lab-form" novalidate>
        <div class="lab-fields">${o.fields.map(field).join('')}</div>
        <div class="lab-actions">
          <button type="submit" class="lab-run">Run it</button>
          <button type="button" class="lab-reset">Reset</button>
          ${o.presets?.length ? '<button type="button" class="lab-check">Run all checks</button>' : ''}
        </div>
      </form>
      <div class="lab-out" aria-live="polite"></div>
      <div class="lab-checks" hidden></div>
      <p class="lab-sim">${o.simulated}</p>`;
    this.out = h.querySelector('.lab-out');
    this.checks = h.querySelector('.lab-checks');
    h.querySelector('.lab-form').addEventListener('submit', (e) => { e.preventDefault(); this.run('run'); });
    h.querySelector('.lab-reset').addEventListener('click', () => { this.set(this.o.defaults); this.out.innerHTML = ''; this.checks.hidden = true; this.o.onReset?.(); });
    h.querySelector('.lab-check')?.addEventListener('click', () => this.checkAll());
    h.addEventListener('click', (e) => {
      const p = e.target.closest('button[data-preset]');
      if (p) { const pr = this.o.presets[+p.dataset.preset]; this.set({ ...this.o.defaults, ...pr.values }); this.run('preset', pr); return; }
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
    this.checks.innerHTML = `<p class="lab-checks-sum">${n} of ${rows.length} checks match capire</p>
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

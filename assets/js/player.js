// Step player: play / pause / step / restart, arrow keys, reduced motion.
// A scene provides steps [{ caption }] and render(index, { animate, direction }) -> Promise.

import { reducedMotion, settle, speed, setSpeed } from './motion.js';

const ICON = {
  restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
};

// Simple words: one switch for the whole site, remembered between visits.
export function isSimple() { return document.documentElement.classList.contains('is-simple'); }
export function setSimple(on) {
  document.documentElement.classList.toggle('is-simple', on);
  try { localStorage.setItem('itc-simple', on ? '1' : ''); } catch { /* not stored */ }
  document.dispatchEvent(new Event('itc-simple'));
}
try { if (localStorage.getItem('itc-simple')) document.documentElement.classList.add('is-simple'); } catch { /* not stored */ }

export class Player {
  constructor(root, { steps, render, hold = 1500, name = 'animation' }) {
    this.root = root;
    this.render = render;
    this.hold = hold;
    this.index = 0;
    this.playing = false;
    this.token = 0;
    this.build(name);
    this.setSteps(steps);
    this.bindKeys();
  }

  build(name) {
    const host = this.root.querySelector('[data-player]') || this.root;
    host.classList.add('player');
    host.innerHTML = `
      <div class="player-dock-hold"><div class="player-buttons" role="group" aria-label="${name} controls">
        <button type="button" class="pbtn" data-act="restart" aria-label="Restart">${ICON.restart}</button>
        <button type="button" class="pbtn" data-act="prev" aria-label="Previous step">${ICON.prev}</button>
        <button type="button" class="pbtn play" data-act="play" aria-label="Play">${ICON.play}</button>
        <button type="button" class="pbtn" data-act="next" aria-label="Next step">${ICON.next}</button>
        <span class="player-dock-count" aria-hidden="true"></span>
      </div></div>
      <div class="player-caption" aria-live="polite">
        <span class="player-count"></span>
        <span class="player-text"></span>
      </div>
      <div class="player-dots" role="group" aria-label="Jump to step"></div>
      <label class="player-simple" hidden><input type="checkbox" data-simple> <span>Simple words</span></label>
      <div class="player-speed" role="group" aria-label="Speed">
        <span class="player-speed-l" aria-hidden="true">Speed</span>
        ${[0.5, 1, 2].map((x) => `<button type="button" data-speed="${x}" aria-pressed="${x === speed()}">${x === 0.5 ? '½' : x}×</button>`).join('')}
      </div>
      <p class="kbd-hint">Keyboard: arrow keys step, Space plays and pauses.</p>`;
    this.host = host;
    this.dock();
    this.el = {
      dockCount: host.querySelector('.player-dock-count'),
      count: host.querySelector('.player-count'),
      text: host.querySelector('.player-text'),
      dots: host.querySelector('.player-dots'),
      play: host.querySelector('[data-act="play"]'),
      simple: host.querySelector('.player-simple'),
      prev: host.querySelector('[data-act="prev"]'),
      next: host.querySelector('[data-act="next"]'),
    };
    host.addEventListener('change', (e) => {
      if (!e.target.matches('[data-simple]')) return;
      setSimple(e.target.checked);
    });
    document.addEventListener('itc-simple', () => {
      this.el.simple.querySelector('input').checked = isSimple();
      if (this.steps) this.updateUi();
    });
    host.addEventListener('click', (e) => {
      const sp = e.target.closest('button[data-speed]');
      if (sp) {
        setSpeed(Number(sp.dataset.speed));
        document.querySelectorAll('.player-speed button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.speed) === speed())));
        return;
      }
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'play') this.toggle();
      if (act === 'prev') { this.pause(); this.go(this.index - 1); }
      if (act === 'next') { this.pause(); this.go(this.index + 1, true); }
      if (act === 'restart') { this.pause(); this.go(0); }
    });
  }

  // phones: while the flow is on screen and the controls are not, pin the controls to the bottom
  dock() {
    if (!('IntersectionObserver' in window)) return;
    const stage = this.host.closest('.flow-stage') || this.host.closest('.stage') || this.root;
    const hold = this.host.querySelector('.player-dock-hold');
    let stageOn = false, holdOn = true;
    const apply = () => this.host.classList.toggle('is-docked', stageOn && !holdOn);
    new IntersectionObserver((en) => { stageOn = en[0].isIntersecting; apply(); }, { threshold: 0, rootMargin: '0px 0px -30% 0px' }).observe(stage);
    new IntersectionObserver((en) => { holdOn = en[0].isIntersecting; apply(); }, { threshold: 0.9 }).observe(hold);
  }

  bindKeys() {
    this.root.tabIndex = this.root.tabIndex >= 0 ? this.root.tabIndex : -1;
    this.root.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t.matches('input[type="text"], textarea, select, [role="tab"]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.pause(); this.go(this.index + 1, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.pause(); this.go(this.index - 1); }
      else if (e.key === 'Home') { e.preventDefault(); this.pause(); this.go(0); }
      else if (e.key === 'End') { e.preventDefault(); this.pause(); this.go(this.steps.length - 1); }
      else if ((e.key === ' ' || e.key === 'Spacebar') && !t.matches('button, a, input, label')) { e.preventDefault(); this.toggle(); }
    });
  }

  setSteps(steps) {
    this.pause();
    this.steps = steps;
    // "Simple words" shows a plainer caption for every step that has one
    const hasSimple = steps.some((x) => x.simple);
    this.el.simple.hidden = !hasSimple;
    this.el.simple.querySelector('input').checked = isSimple();
    this.el.dots.innerHTML = '';
    steps.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Step ${i + 1}: ${s.caption.replace(/<[^>]+>/g, '')}`);
      b.addEventListener('click', () => { this.pause(); this.go(i, i === this.index + 1); });
      this.el.dots.appendChild(b);
    });
    this.go(0);
  }

  async go(i, animate = false) {
    if (i < 0 || i >= this.steps.length) return;
    const token = ++this.token;
    settle(this.root);
    const direction = i > this.index ? 1 : i < this.index ? -1 : 0;
    this.index = i;
    this.updateUi();
    await this.render(i, { animate: animate && !reducedMotion(), direction, isCurrent: () => token === this.token });
    return token === this.token;
  }

  // wide flows show the step's words next to the card at the top; keep that box as tall as
  // its longest caption so the flow below never jumps
  mirror(s) {
    const cap = this.root.querySelector('.fl-now-cap');
    if (!cap || !cap.offsetParent) return;
    const n = cap.querySelector('.fl-now-n'), t = cap.querySelector('.fl-now-t');
    const key = `${cap.offsetWidth}:${this.steps.length}:${isSimple()}:${this.steps[0]?.caption?.length}`;
    if (cap.dataset.k !== key) {
      cap.dataset.k = key; cap.style.minHeight = '';
      let max = 0;
      this.steps.forEach((x, j) => { n.textContent = `Step ${j + 1} of ${this.steps.length}`; t.innerHTML = isSimple() && x.simple ? x.simple : x.caption; max = Math.max(max, cap.offsetHeight); });
      cap.style.minHeight = `${max}px`;
    }
    n.textContent = `Step ${this.index + 1} of ${this.steps.length}`;
    t.innerHTML = isSimple() && s.simple ? s.simple : s.caption;
  }

  updateUi() {
    const s = this.steps[this.index];
    this.el.count.textContent = `Step ${this.index + 1} of ${this.steps.length}`;
    this.el.dockCount.textContent = `${this.index + 1} / ${this.steps.length}`;
    this.el.text.innerHTML = isSimple() && s.simple ? s.simple : s.caption;
    this.mirror(s);
    this.el.prev.disabled = this.index === 0;
    this.el.next.disabled = this.index === this.steps.length - 1;
    [...this.el.dots.children].forEach((d, j) => {
      d.classList.toggle('done', j < this.index);
      if (j === this.index) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
  }

  toggle() { this.playing ? this.pause() : this.play(); }

  async play() {
    if (this.playing) return;
    this.playing = true;
    this.el.play.innerHTML = ICON.pause;
    this.el.play.setAttribute('aria-label', 'Pause');
    if (this.index >= this.steps.length - 1) await this.go(0);
    const run = async () => {
      while (this.playing && this.index < this.steps.length - 1) {
        await new Promise((r) => setTimeout(r, (reducedMotion() ? this.hold + 600 : this.hold) / speed()));
        if (!this.playing) return;
        const ok = await this.go(this.index + 1, true);
        if (!ok) return;
      }
      this.pause();
    };
    run();
  }

  pause() {
    if (!this.playing && this.el.play.getAttribute('aria-label') === 'Play') return;
    this.playing = false;
    this.el.play.innerHTML = ICON.play;
    this.el.play.setAttribute('aria-label', 'Play');
  }
}

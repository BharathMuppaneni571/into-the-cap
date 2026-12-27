// Motion helpers. Only transform and opacity are animated.

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_TRAVEL = 'cubic-bezier(0.77, 0, 0.175, 1)';

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

// Playback speed, shared by the step player and the flow (0.5 = slower, 2 = faster).
let SPEED = 1;
export const speed = () => SPEED;
export function setSpeed(x) { SPEED = x; }
export const reducedMotion = () => mq.matches;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const wait = (ms, animate = true) => (animate && !reducedMotion() ? sleep(ms) : Promise.resolve());

/**
 * Fly a yellow token from one element to another, inside `layer`
 * (an absolutely positioned overlay that covers the stage visual).
 * Resolves when the token has landed and been removed.
 */
export function travel(layer, fromEl, toEl, html, { duration = 760, delay = 0, animate = true } = {}) {
  if (!animate || reducedMotion() || !fromEl || !toEl) return Promise.resolve();
  const base = layer.getBoundingClientRect();
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  if (!a.width || !b.width) return Promise.resolve();
  const token = document.createElement('div');
  token.className = 'token';
  token.innerHTML = html;
  token.setAttribute('aria-hidden', 'true');
  layer.appendChild(token);
  const x0 = a.left - base.left, y0 = a.top - base.top;
  const x1 = b.left - base.left, y1 = b.top - base.top;
  const lift = Math.min(60, Math.abs(y1 - y0) * 0.25 + 16);
  const anim = token.animate(
    [
      { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 0 },
      { transform: `translate(${x0}px, ${y0 - 6}px) scale(1.04)`, opacity: 1, offset: 0.12 },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - lift}px) scale(1.04)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x1}px, ${y1}px) scale(1)`, opacity: 1, offset: 0.92 },
      { transform: `translate(${x1}px, ${y1}px) scale(1)`, opacity: 0 },
    ],
    { duration, delay, easing: EASE_TRAVEL, fill: 'both' }
  );
  return anim.finished.then(() => token.remove(), () => token.remove());
}

/** Pop an element into view (opacity + small translate). */
export function appear(el, { animate = true, delay = 0, from = 'translateY(8px)', duration = 360 } = {}) {
  if (!el) return Promise.resolve();
  if (!animate || reducedMotion()) return Promise.resolve();
  const anim = el.animate(
    [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }],
    { duration, delay, easing: EASE_OUT, fill: 'backwards' }
  );
  return anim.finished.catch(() => {});
}

/** Brief emphasis pulse via scale only. */
export function pulse(el, { animate = true } = {}) {
  if (!el || !animate || reducedMotion()) return Promise.resolve();
  return el.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
    { duration: 380, easing: EASE_OUT }
  ).finished.catch(() => {});
}

/** Cancel running animations on the given elements (used when the user jumps steps). */
export function settle(root) {
  root.querySelectorAll('.token').forEach((t) => t.remove());
  // looping CSS animations (a marching wire) can't finish; leave those running
  root.getAnimations?.({ subtree: true }).forEach((a) => { if (a.effect?.getComputedTiming?.().endTime !== Infinity) a.finish?.(); });
}

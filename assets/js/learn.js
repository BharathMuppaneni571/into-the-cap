// The Learn page: path, completion map, streak and badges, all from localStorage.
import { PATH, FLAT } from './path.js';
import { getProgress, topicState, streak, badges, resetProgress } from './progress.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const $ = (id) => document.getElementById(id);

function paint() {
  const p = getProgress();
  const states = Object.fromEntries(FLAT.map((t) => [t.slug, topicState(t.slug, p)]));
  const done = FLAT.filter((t) => states[t.slug] === 'done').length;
  const started = FLAT.filter((t) => states[t.slug] === 'started').length;
  const s = streak(p);
  $('learn-stats').innerHTML = `
    <div class="stat"><strong>${done}<span> of ${FLAT.length}</span></strong><span>topics completed</span></div>
    <div class="stat"><strong>${started}</strong><span>in progress</span></div>
    <div class="stat"><strong>${s}</strong><span>${s === 1 ? 'day' : 'days'} in a row</span></div>
    <div class="learn-bar" role="img" aria-label="${done} of ${FLAT.length} topics completed"><span style="width:${(done / FLAT.length) * 100}%"></span></div>`;
  const next = FLAT.find((t) => states[t.slug] === 'started') || FLAT.find((t) => states[t.slug] === 'new');
  $('learn-next').innerHTML = next
    ? `<a class="learn-continue" href="../topics/${next.slug}/"><span>${states[next.slug] === 'started' ? 'Continue' : done || started ? 'Next up' : 'Start here'}</span><strong>${esc(next.title)}</strong><small>${esc(next.stageTitle)}</small></a>`
    : '<p class="learn-all">You have completed every topic. capire keeps growing, so check back for new ones.</p>';
  $('learn-map').innerHTML = PATH.map((sec, si) => {
    const n = sec.topics.filter(([slug]) => states[slug] === 'done').length;
    return `<li class="learn-stage"><h3><span class="learn-stage-n">${si + 1}</span>${esc(sec.title)}<small>${n} of ${sec.topics.length}</small></h3>
      <ol>${sec.topics.map(([slug, title]) => `<li><a class="learn-topic is-${states[slug]}" href="../topics/${slug}/"><span class="learn-dot" aria-hidden="true"></span>${esc(title)}<span class="visually-hidden">, ${states[slug] === 'done' ? 'completed' : states[slug] === 'started' ? 'in progress' : 'not started'}</span></a></li>`).join('')}</ol></li>`;
  }).join('');
  $('learn-badges').innerHTML = badges(p).map((b) => `<li class="badge ${b.got ? 'is-got' : ''}"><span class="badge-mark" aria-hidden="true">${b.got ? '★' : '☆'}</span><span><strong>${esc(b.title)}</strong><small>${esc(b.text)}</small></span><span class="visually-hidden">${b.got ? 'earned' : 'not earned yet'}</span></li>`).join('');
}

$('learn-reset').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (b.dataset.armed) { resetProgress(); b.textContent = 'Reset my progress'; delete b.dataset.armed; $('learn-reset-msg').textContent = 'Progress cleared.'; paint(); return; }
  b.dataset.armed = '1';
  b.textContent = 'Press again to clear everything';
  $('learn-reset-msg').textContent = '';
  setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'Reset my progress'; } }, 5000);
});
document.addEventListener('itc-progress', paint);
paint();

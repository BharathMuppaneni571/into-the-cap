// Progress, saved only in this browser (localStorage). Nothing is sent anywhere.
//
// Per topic: visited, lab run, quiz done (with first-try score), challenges solved.
// A topic is complete when it was visited, its quiz was answered and its lab was run
// (pages without a lab or quiz skip that part).

import { PATH, FLAT } from './path.js';

const KEY = 'itc-progress';
const today = () => new Date().toISOString().slice(0, 10);

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
  document.dispatchEvent(new CustomEvent('itc-progress'));
}

export function getProgress() {
  const p = load();
  p.topics ??= {};
  p.days ??= [];
  return p;
}

export function record(kind, slug, data = {}) {
  if (!slug) return;
  const p = getProgress();
  const t = (p.topics[slug] ??= {});
  const d = today();
  if (kind === 'visit') { t.visited ??= d; t.last = d; }
  if (kind === 'lab') t.lab = true;
  if (kind === 'has') Object.assign(t, { hasLab: !!data.lab, hasQuiz: !!data.quiz });
  if (kind === 'quiz') { if (!t.quiz) t.quiz = { score: data.score, total: data.total, date: d }; }
  if (kind === 'challenge') { t.challenges ??= []; if (!t.challenges.includes(data.id)) t.challenges.push(data.id); }
  if (kind !== 'has' && !p.days.includes(d)) p.days.push(d);
  save(p);
}

export function topicState(slug, p = getProgress()) {
  const t = p.topics[slug];
  if (!t?.visited) return 'new';
  const labOk = t.lab || t.hasLab === false;
  const quizOk = !!t.quiz || t.hasQuiz === false;
  return labOk && quizOk ? 'done' : 'started';
}

// consecutive days with activity, ending today or yesterday
export function streak(p = getProgress()) {
  const set = new Set(p.days);
  let n = 0;
  const day = new Date();
  if (!set.has(today())) day.setDate(day.getDate() - 1);
  while (set.has(day.toISOString().slice(0, 10))) { n++; day.setDate(day.getDate() - 1); }
  return n;
}

export function badges(p = getProgress()) {
  const st = (s) => topicState(s, p);
  const done = FLAT.filter((t) => st(t.slug) === 'done').length;
  const quizzes = Object.values(p.topics).filter((t) => t.quiz);
  const perfect = quizzes.filter((q) => q.quiz.score === q.quiz.total).length;
  const solved = Object.values(p.topics).reduce((n, t) => n + (t.challenges?.length || 0), 0);
  const s = streak(p);
  const list = [
    { id: 'first', title: 'First step', text: 'Opened your first topic', got: Object.keys(p.topics).some((k) => p.topics[k].visited) },
    { id: 'lab', title: 'Tinkerer', text: 'Ran your first lab', got: Object.values(p.topics).some((t) => t.lab) },
    { id: 'quiz5', title: 'Sharp eye', text: '5 quizzes with every answer right first time', got: perfect >= 5 },
    { id: 'challenge3', title: 'Problem solver', text: 'Solved 3 challenges', got: solved >= 3 },
    { id: 'streak3', title: 'On a roll', text: 'Learned 3 days in a row', got: s >= 3 },
    { id: 'streak7', title: 'Habit', text: 'Learned 7 days in a row', got: s >= 7 },
    ...PATH.map((sec) => ({ id: `stage-${sec.id}`, title: sec.title, text: `Completed all ${sec.topics.length} topics`, got: sec.topics.every(([slug]) => st(slug) === 'done') })),
    { id: 'all', title: 'Into the CAP', text: `Completed all ${FLAT.length} topics`, got: done === FLAT.length },
  ];
  return list;
}

export function resetProgress() { save({ topics: {}, days: [] }); }

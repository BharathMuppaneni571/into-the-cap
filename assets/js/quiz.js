// Quick check: a few questions at the end of a topic. Each answer shows why,
// in capire's terms. Nothing is stored or sent.
//
//   mountQuiz(document.querySelector('article.doc'), [
//     { q: 'Which handlers run first?', options: ['before', 'on', 'after'], answer: 0, why: '...' },
//   ], { href: 'https://cap.cloud.sap/docs/...' });

import { record } from './progress.js';
import { currentSlug } from './path.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let uid = 0;

export function mountQuiz(host, questions, { title = 'Check what you learned', href } = {}) {
  if (!host || !questions?.length) return null;
  const id = `quiz${++uid}`;
  const sec = document.createElement('section');
  sec.className = 'quiz';
  sec.setAttribute('aria-labelledby', `${id}-h`);
  sec.innerHTML = `<h2 id="${id}-h">${esc(title)}</h2>
    <p class="quiz-intro">${questions.length} quick questions. Pick an answer to see why.</p>
    <ol class="quiz-list">${questions.map((x, i) => `<li class="quiz-q" data-q="${i}">
      <p class="quiz-ask" id="${id}-q${i}">${x.q}</p>
      <div class="quiz-opts" role="group" aria-labelledby="${id}-q${i}">
        ${x.options.map((o, j) => `<button type="button" data-o="${j}">${o}</button>`).join('')}
      </div>
      <p class="quiz-why" aria-live="polite"></p>
    </li>`).join('')}</ol>
    <p class="quiz-score" aria-live="polite"></p>
    ${href ? `<p class="quiz-more">Read more on <a href="${esc(href)}" rel="noopener">${esc(document.documentElement.dataset.src || 'capire')}</a>.</p>` : ''}`;
  host.appendChild(sec);
  const done = new Map();
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-o]');
    if (!b) return;
    const li = b.closest('.quiz-q');
    const i = +li.dataset.q, j = +b.dataset.o;
    const x = questions[i];
    const right = j === x.answer;
    if (!done.has(i)) done.set(i, right);
    li.querySelectorAll('button').forEach((o) => {
      o.classList.toggle('is-right', +o.dataset.o === x.answer && right);
      o.classList.toggle('is-wrong', o === b && !right);
      o.setAttribute('aria-pressed', String(o === b));
    });
    li.querySelector('.quiz-why').innerHTML = `<strong>${right ? 'Right.' : 'Not quite.'}</strong> ${x.why}`;
    li.classList.toggle('is-answered', true);
    if (done.size === questions.length) {
      const n = [...done.values()].filter(Boolean).length;
      sec.querySelector('.quiz-score').textContent = `First tries: ${n} of ${questions.length} right.`;
      record('quiz', currentSlug(), { score: n, total: questions.length });
    }
  });
  return sec;
}

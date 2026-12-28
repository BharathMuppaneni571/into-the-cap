// Shared page behaviour: theme, search (inline on home, dialog elsewhere), table of contents.
import { mountSearch } from './search.js';

const html = document.documentElement;

// Theme: system by default; the button cycles light / dark and remembers the choice.
const saved = localStorage.getItem('itc-theme');
if (saved === 'light' || saved === 'dark') html.dataset.theme = saved;
const themeBtn = document.querySelector('[data-theme-toggle]');
function currentTheme() {
  return html.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function labelTheme() {
  if (!themeBtn) return;
  const dark = currentTheme() === 'dark';
  themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  themeBtn.innerHTML = dark
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
}
themeBtn?.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('itc-theme', next);
  labelTheme();
});
labelTheme();

// Inline search (home page)
const inline = document.querySelector('[data-search-inline]');
if (inline) {
  mountSearch(inline.querySelector('input'), inline.querySelector('.results'), inline.querySelector('[role="status"]'));
}

// Dialog search (topic pages)
const dialog = document.querySelector('dialog.search-dialog');
if (dialog) {
  mountSearch(dialog.querySelector('input'), dialog.querySelector('.results'), dialog.querySelector('[role="status"]'));
  document.querySelectorAll('[data-open-search]').forEach((b) => b.addEventListener('click', () => {
    dialog.showModal();
    dialog.querySelector('input').focus();
  }));
  dialog.querySelector('.close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
}

// "/" focuses search
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.target.matches('input, textarea')) return;
  e.preventDefault();
  if (inline) inline.querySelector('input').focus();
  else if (dialog) { dialog.showModal(); dialog.querySelector('input').focus(); }
});

// Table of contents: mark the section in view
const toc = document.querySelector('.toc');
if (toc && 'IntersectionObserver' in window) {
  const links = new Map([...toc.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.classList.remove('is-current'));
      links.get(en.target.id)?.classList.add('is-current');
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
// Offline use and installing as an app. sw.js saves the site for offline reading;
// after a change on the site, the saved copy is refreshed in the background.
const siteRoot = html.dataset.root || './';
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register(`${siteRoot}sw.js`).then(async (reg) => {
    try {
      const { version } = await (await fetch(`${siteRoot}offline-files.json`, { cache: 'no-store' })).json();
      if (localStorage.getItem('itc-offline') !== version) {
        // the first install saves everything itself; later versions are refreshed here
        if (reg.active) reg.active.postMessage('refresh-offline');
        localStorage.setItem('itc-offline', version);
      }
    } catch { /* offline right now: keep the saved copy */ }
  }).catch(() => {});
}
// Chrome offers to install the site; show an Install button in the header while it can
let installEvt = null;
const installBtn = document.querySelector('[data-install]');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  if (installBtn) installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!installEvt) return;
  installEvt.prompt();
  await installEvt.userChoice.catch(() => {});
  installEvt = null;
  installBtn.hidden = true;
});
window.addEventListener('appinstalled', () => { if (installBtn) installBtn.hidden = true; });
import './topic.js';

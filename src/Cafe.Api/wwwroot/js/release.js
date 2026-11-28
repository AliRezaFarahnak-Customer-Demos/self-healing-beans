import { el } from './dom.js';

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS = [
  ['year', 365 * 864e5],
  ['month', 30 * 864e5],
  ['week', 7 * 864e5],
  ['day', 864e5],
  ['hour', 36e5],
  ['minute', 6e4]
];

export function timeAgo(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const diff = then - now;
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return relative.format(Math.round(diff / ms), unit);
  }
  return 'just now';
}

export const buildLabel = (version) => (version.build ? `#${version.build}` : version.shortSha || version.sha.slice(0, 7));

// The footer build badge: the GitHub Actions run number and commit, with release notes on hover, focus or tap.
export function createReleaseNotes({ root, button, numberHost, shaHost, titleHost, metaHost, listHost, runLink }) {
  let version = null;

  function render() {
    if (!version) return;
    const sha = version.shortSha || version.sha.slice(0, 7);
    const notes = version.notes ?? [];

    numberHost.hidden = !version.build;
    numberHost.textContent = version.build ? `#${version.build}` : '';
    shaHost.textContent = sha;
    button.setAttribute('aria-label', version.build ? `Build ${version.build}, commit ${sha}. Show release notes.` : `Commit ${sha}. Show release notes.`);

    titleHost.textContent = version.build ? `Build #${version.build}` : 'Local build';
    const built = version.builtAt ? timeAgo(version.builtAt) : '';
    metaHost.textContent = version.build
      ? `Commit ${sha}${built ? ` · built ${built}` : ''} by GitHub Actions`
      : `Commit ${sha}. Release notes are added when GitHub Actions deploys.`;

    listHost.replaceChildren(
      ...notes.map((note) =>
        el(
          'li',
          {},
          el('span', { class: 'note-subject' }, note.subject),
          el(
            'span',
            { class: 'note-meta' },
            el('code', {}, note.sha.slice(0, 7)),
            ` · ${note.author} · ${timeAgo(note.date)}`
          )
        )
      )
    );
    listHost.hidden = notes.length === 0;

    runLink.hidden = !version.runUrl;
    if (version.runUrl) {
      runLink.href = version.runUrl;
      runLink.textContent = `Open run #${version.build} on GitHub`;
    }
  }

  function setOpen(open) {
    root.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  }

  // Relative times go stale in a tab that stays open, so refresh them whenever the notes are shown.
  root.addEventListener('pointerenter', render);
  root.addEventListener('focusin', render);
  button.addEventListener('click', () => {
    render();
    setOpen(!root.classList.contains('open'));
  });
  document.addEventListener('click', (event) => {
    if (!root.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('open')) {
      setOpen(false);
      button.focus();
    }
  });

  return {
    update(next) {
      version = next;
      render();
    }
  };
}

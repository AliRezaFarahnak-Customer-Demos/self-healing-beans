import { el } from './dom.js';

const HEALTH_LABEL = {
  up: 'All systems brewing',
  down: 'The café is having trouble',
  unknown: 'Checking the café'
};

export function createHealth({ dot, text }) {
  let state = '';

  function set(next) {
    if (state === next) return;
    state = next;
    dot.dataset.state = next;
    text.textContent = HEALTH_LABEL[next];
  }

  return { set };
}

export function createToasts(host) {
  function show({ title, body, celebrate = false, timeout = 7000, icon = 'check' }) {
    const toast = el(
      'div',
      { class: `toast${celebrate ? ' celebrate' : ''}`, role: 'status' },
      el('span', { class: 'toast-icon', html: ICONS[icon] ?? ICONS.check }),
      el('div', { class: 'toast-body' }, el('h3', {}, title), typeof body === 'string' ? el('p', {}, body) : body),
      el('button', { class: 'toast-close', type: 'button', 'aria-label': 'Dismiss', onclick: () => dismiss() }, '×')
    );

    function dismiss() {
      if (toast.classList.contains('out')) return;
      toast.classList.add('out');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 700);
    }

    host.append(toast);
    if (timeout > 0) setTimeout(dismiss, timeout);
    return dismiss;
  }

  return { show };
}

export function versionToastBody(previous, current) {
  return el(
    'p',
    {},
    el('span', { class: 'sha' }, previous),
    el('span', { class: 'arrow', 'aria-hidden': 'true' }, '→'),
    el('span', { class: 'sha' }, current)
  );
}

const ICONS = {
  check:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  rocket:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15c-1.5 1.3-2 4-2 4s2.7-.5 4-2"/><path d="M12 15l-3-3a22 22 0 0 1 2-4 11 11 0 0 1 9-5c0 3-1 7-5 11a22 22 0 0 1-3 1z"/><path d="M9 12H4s.5-3 2-4c1.6-1 5 0 5 0M12 15v5s3-.5 4-2c1-1.6 0-5 0-5"/><circle cx="15.5" cy="8.5" r="1"/></svg>',
  snow:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4.2 7l15.6 10M19.8 7 4.2 17"/></svg>',
  alert:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'
};

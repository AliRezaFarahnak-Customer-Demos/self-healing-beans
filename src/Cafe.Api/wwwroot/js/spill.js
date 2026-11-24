import { announce } from './dom.js';
import { haptic } from './effects.js';

export function createSpill({ modal, traceHost, copyButton, retryButton, closeButton, onRetry }) {
  let lastFocus = null;

  function show({ traceId }) {
    lastFocus = document.activeElement;
    traceHost.textContent = traceId || 'n/a';
    copyButton.textContent = 'Copy';

    // Restart the tip-over animation each time the dialog opens.
    const art = modal.querySelector('.spill-art');
    art.replaceWith(art.cloneNode(true));

    modal.hidden = false;
    haptic([80, 40, 80]);
    announce(`${modal.querySelector('#spill-title').textContent} ${modal.querySelector('#spill-desc').textContent}`);
    retryButton.focus();
  }

  function hide() {
    modal.hidden = true;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  async function copy() {
    const text = traceHost.textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      try { document.execCommand('copy'); } catch { /* clipboard unavailable */ }
      area.remove();
    }
    copyButton.textContent = 'Copied';
    setTimeout(() => { copyButton.textContent = 'Copy'; }, 1800);
  }

  copyButton.addEventListener('click', copy);
  closeButton.addEventListener('click', hide);
  retryButton.addEventListener('click', () => {
    hide();
    onRetry();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) hide();
  });

  return { show, hide };
}

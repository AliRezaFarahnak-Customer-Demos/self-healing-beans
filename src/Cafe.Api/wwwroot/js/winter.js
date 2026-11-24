import { createSnow, snowBurst, sweep } from './effects.js';

export function createWinter({ button, banner, snowCanvas }) {
  const snow = createSnow(snowCanvas);
  let active = false;

  function apply(next, { animate = false } = {}) {
    const changed = Boolean(next) !== active;
    active = Boolean(next);
    button.setAttribute('aria-checked', String(active));
    document.body.dataset.winter = active ? 'on' : 'off';
    banner.hidden = !active;
    if (active) snow.start();
    else snow.stop();

    if (animate && changed) {
      sweep(button, active ? 'frost' : 'warm');
      if (active) snowBurst(button);
    }
  }

  function setBusy(busy) {
    if (busy) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
  }

  function shake() {
    button.classList.remove('shake');
    void button.offsetWidth;
    button.classList.add('shake');
  }

  return { apply, setBusy, shake, isActive: () => active };
}

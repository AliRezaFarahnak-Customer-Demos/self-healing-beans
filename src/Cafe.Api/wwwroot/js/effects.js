import { beanSvg } from './art.js';
import { prefersReducedMotion } from './dom.js';

export function addRipple(button, event) {
  if (prefersReducedMotion()) return;
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.width = ripple.style.height = `${size}px`;
  const x = (event.clientX || rect.left + rect.width / 2) - rect.left - size / 2;
  const y = (event.clientY || rect.top + rect.height / 2) - rect.top - size / 2;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  button.append(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

export function attachTilt(card) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return;

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`);
    card.style.setProperty('--mx', `${Math.round(event.clientX - rect.left)}px`);
    card.style.setProperty('--my', `${Math.round(event.clientY - rect.top)}px`);
  });

  card.addEventListener('pointerleave', () => {
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
}

// FLIP: place the bean at its final position, invert it back to the start, then play it forward.
export function flyBean(fromElement, toElement) {
  if (prefersReducedMotion() || !fromElement || !toElement) return Promise.resolve();

  const from = fromElement.getBoundingClientRect();
  const to = toElement.getBoundingClientRect();
  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  const endX = to.left + to.width / 2;
  const endY = to.top + to.height / 2;

  const bean = document.createElement('div');
  bean.className = 'fly-bean';
  bean.innerHTML = beanSvg();
  bean.style.left = `${endX}px`;
  bean.style.top = `${endY}px`;
  document.body.append(bean);

  const dx = startX - endX;
  const dy = startY - endY;
  const arc = Math.min(120, Math.abs(dx) * 0.25 + 60);

  const animation = bean.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(1.5) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - arc}px) scale(1.2) rotate(180deg)`, opacity: 1, offset: 0.5 },
      { transform: 'translate(0, 0) scale(.45) rotate(420deg)', opacity: 0.9 }
    ],
    { duration: 780, easing: 'cubic-bezier(.4, 0, .2, 1)' }
  );

  return animation.finished.catch(() => {}).finally(() => bean.remove());
}

const CONFETTI_COLORS = ['#8b4a1f', '#c8803a', '#e0a35c', '#5a2f16', '#f0c48a'];
const SNOW_COLORS = ['#9fd3f2', '#ffffff', '#6fb3dd', '#cfe9fa'];
const SNOWFLAKE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4.2 7l15.6 10M19.8 7 4.2 17"/></svg>';

export const haptic = (pattern) => {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
};

function burst(origin, count, glyph, colors) {
  if (prefersReducedMotion()) return;

  const rect = origin.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'confetti-bean';
    piece.style.left = `${cx}px`;
    piece.style.top = `${cy}px`;
    piece.style.color = colors[i % colors.length];
    piece.innerHTML = glyph;
    document.body.append(piece);

    const angle = Math.random() * Math.PI * 2;
    const power = 90 + Math.random() * 190;
    const dx = Math.cos(angle) * power;
    const rise = Math.sin(angle) * power - 120;
    const fall = 260 + Math.random() * 200;
    const spin = (Math.random() - 0.5) * 900;

    piece
      .animate(
        [
          { transform: 'translate(0, 0) rotate(0deg) scale(.6)', opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${rise}px) rotate(${spin * 0.5}deg) scale(1.1)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px, ${rise + fall}px) rotate(${spin}deg) scale(.9)`, opacity: 0 }
        ],
        { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.25, .6, .4, 1)' }
      )
      .finished.catch(() => {})
      .finally(() => piece.remove());
  }
}

export const confetti = (origin, count = 34) => burst(origin, count, beanSvg(), CONFETTI_COLORS);

export const snowBurst = (origin, count = 26) => burst(origin, count, SNOWFLAKE, SNOW_COLORS);

// A soft circular wash that grows from the element, used when the menu season changes.
export function sweep(origin, kind) {
  if (prefersReducedMotion()) return;

  const rect = origin.getBoundingClientRect();
  const wipe = document.createElement('div');
  wipe.className = `wipe ${kind}`;
  wipe.style.setProperty('--x', `${Math.round(rect.left + rect.width / 2)}px`);
  wipe.style.setProperty('--y', `${Math.round(rect.top + rect.height / 2)}px`);
  document.body.append(wipe);
  wipe.addEventListener('animationend', () => wipe.remove(), { once: true });
  setTimeout(() => wipe.remove(), 2200);
}

export function tweenNumber(node, to, format = (n) => String(Math.round(n))) {
  const from = typeof node._value === 'number' ? node._value : to;
  node._value = to;
  cancelAnimationFrame(node._raf);

  if (prefersReducedMotion() || from === to) {
    node.textContent = format(to);
    return;
  }

  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 450);
    const eased = 1 - (1 - t) ** 3;
    node.textContent = format(from + (to - from) * eased);
    if (t < 1) node._raf = requestAnimationFrame(step);
  };
  node._raf = requestAnimationFrame(step);
}

export function initReveal() {
  const nodes = [...document.querySelectorAll('[data-reveal]')];
  if (nodes.length === 0) return;

  if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
    nodes.forEach((node) => node.classList.add('in'));
    return;
  }

  document.documentElement.classList.add('reveal-ready');
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.15 }
  );
  nodes.forEach((node) => observer.observe(node));
}

export function initMotion({ topbar, hero, beans }) {
  let queued = false;

  const update = () => {
    queued = false;
    const y = Math.round(window.scrollY);
    topbar.classList.toggle('scrolled', y > 8);
    if (y < 1600) {
      hero.style.setProperty('--sy', y);
      beans.style.setProperty('--sy', y);
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();

  if (prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  window.addEventListener(
    'pointermove',
    (event) => {
      hero.style.setProperty('--px', (event.clientX / window.innerWidth - 0.5).toFixed(3));
      hero.style.setProperty('--py', (event.clientY / window.innerHeight - 0.5).toFixed(3));
    },
    { passive: true }
  );
}

export function initBeanBackground(layer, count = 16) {
  if (prefersReducedMotion()) return;

  for (let i = 0; i < count; i += 1) {
    const bean = document.createElement('div');
    bean.className = 'bg-bean';
    const size = 22 + Math.random() * 46;
    const style = bean.style;
    style.setProperty('--size', `${size}px`);
    style.setProperty('--x', `${Math.random() * 96}%`);
    style.setProperty('--y', `${Math.random() * 96}%`);
    style.setProperty('--o', (0.05 + Math.random() * 0.09).toFixed(3));
    style.setProperty('--dur', `${14 + Math.random() * 18}s`);
    style.setProperty('--delay', `${-Math.random() * 20}s`);
    style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
    style.setProperty('--dy', `${(Math.random() - 0.5) * 120}px`);
    style.setProperty('--r0', `${Math.random() * 360}deg`);
    style.setProperty('--r1', `${Math.random() * 360}deg`);
    bean.innerHTML = beanSvg();
    layer.append(bean);
  }
}

export function createSnow(canvas) {
  const ctx = canvas.getContext('2d');
  let flakes = [];
  let frameId = 0;
  let running = false;

  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const seed = () => {
    const count = Math.round(Math.min(150, window.innerWidth / 9));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2.4 + 0.9,
      speed: Math.random() * 0.7 + 0.35,
      phase: Math.random() * Math.PI * 2,
      sway: Math.random() * 0.7 + 0.2
    }));
  };

  const draw = () => {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.fillStyle = 'rgba(255, 255, 255, .95)';
    ctx.strokeStyle = 'rgba(70, 110, 150, .35)';
    ctx.lineWidth = 1;

    for (const flake of flakes) {
      flake.y += flake.speed;
      flake.phase += 0.012;
      flake.x += Math.sin(flake.phase) * flake.sway;
      if (flake.y > window.innerHeight + 6) {
        flake.y = -6;
        flake.x = Math.random() * window.innerWidth;
      }
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    frameId = requestAnimationFrame(draw);
  };

  window.addEventListener('resize', () => {
    if (!running) return;
    resize();
    seed();
  });

  return {
    start() {
      if (running || prefersReducedMotion()) return;
      running = true;
      resize();
      seed();
      canvas.classList.add('on');
      draw();
    },
    stop() {
      if (!running) return;
      running = false;
      canvas.classList.remove('on');
      cancelAnimationFrame(frameId);
      setTimeout(() => { if (!running) ctx.clearRect(0, 0, canvas.width, canvas.height); }, 900);
    }
  };
}

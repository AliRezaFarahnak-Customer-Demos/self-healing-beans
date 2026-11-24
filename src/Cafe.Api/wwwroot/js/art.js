const MUG = '#f8ecd9';
const MUG_RIM = '#fffaf1';
const SAUCER = '#ecd8b8';

const HEART = 'M0 10C-15 1-24-4-24-11-24-16-20-19-14-19-8-19-3-16 0-11 3-16 8-19 14-19 20-19 24-16 24-11 24 -4 15 1 0 10z';

function mug({ liquid, foam, heart = true, dome = false, extra = '', dust = false }) {
  return `
  <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="106" rx="44" ry="6" fill="rgba(40,20,10,.2)"/>
    <ellipse cx="58" cy="101" rx="42" ry="7" fill="${SAUCER}"/>
    <ellipse cx="58" cy="98" rx="42" ry="7" fill="${MUG_RIM}"/>
    <path d="M91 56h5c11 0 15 8 15 14s-5 16-17 16h-5" fill="none" stroke="${MUG}" stroke-width="7" stroke-linecap="round"/>
    <path d="M24 46h68v26a34 28 0 0 1-68 0z" fill="${MUG}"/>
    <path d="M29 58c1 14 8 24 20 28" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="58" cy="46" rx="34" ry="9" fill="${MUG_RIM}"/>
    <ellipse cx="58" cy="47.5" rx="30" ry="6.6" fill="${liquid}"/>
    ${dome ? `<ellipse cx="58" cy="45" rx="27" ry="7" fill="${foam}"/><ellipse cx="53" cy="43" rx="12" ry="2.6" fill="#fff" opacity=".45"/>` : `<ellipse cx="58" cy="47.5" rx="25" ry="4.6" fill="${foam}"/>`}
    ${heart ? `<g transform="translate(58 47.5) scale(.5 .22)" fill="${MUG_RIM}" opacity=".95"><path d="${HEART}"/></g>` : ''}
    ${dust ? '<g fill="#5b3418" opacity=".7"><circle cx="48" cy="44" r="1"/><circle cx="55" cy="42.5" r="1"/><circle cx="62" cy="44.4" r="1"/><circle cx="68" cy="43" r="1"/><circle cx="58" cy="45.8" r="1"/></g>' : ''}
    ${extra}
  </svg>`;
}

function glass() {
  return `
  <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="108" rx="32" ry="5" fill="rgba(40,20,10,.2)"/>
    <path d="M78 6l-4 34" stroke="#d94b3a" stroke-width="4" stroke-linecap="round"/>
    <path d="M36 28h48l-5 76a6 6 0 0 1-6 5H47a6 6 0 0 1-6-5z" fill="rgba(255,255,255,.35)" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>
    <path d="M38.2 44h43.6l-3.7 59.5a4 4 0 0 1-4 3.5H46a4 4 0 0 1-4-3.5z" fill="#3a1f12"/>
    <path d="M38.2 44h43.6l-.6 9H38.8z" fill="#5a3320"/>
    <rect x="46" y="52" width="16" height="16" rx="4" fill="#fff" opacity=".32" transform="rotate(-12 54 60)"/>
    <rect x="62" y="68" width="16" height="16" rx="4" fill="#fff" opacity=".28" transform="rotate(10 70 76)"/>
    <rect x="46" y="80" width="14" height="14" rx="4" fill="#fff" opacity=".26" transform="rotate(-6 53 87)"/>
    <path d="M42 36l4 66" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

function bun() {
  return `
  <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="102" rx="44" ry="6" fill="rgba(40,20,10,.2)"/>
    <ellipse cx="60" cy="96" rx="44" ry="9" fill="${SAUCER}"/>
    <ellipse cx="60" cy="68" rx="40" ry="30" fill="#c98642"/>
    <ellipse cx="60" cy="63" rx="38" ry="27" fill="#dfa05a"/>
    <path d="M60 63c-3-4-9-3-9 2s7 7 11 4 6-11-1-16-17-2-19 9 7 22 22 20 22-18 14-22" fill="none" stroke="#8b4a1f" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M34 56c8-7 18-9 28-8m10 0c8 2 14 6 18 12" fill="none" stroke="#fff5e4" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>
    <circle cx="44" cy="80" r="1.8" fill="#fff"/><circle cx="76" cy="82" r="1.8" fill="#fff"/><circle cx="86" cy="62" r="1.8" fill="#fff"/><circle cx="34" cy="64" r="1.8" fill="#fff"/>
  </svg>`;
}

const gingerbreadMan = `
  <g transform="translate(14 78) rotate(-14)">
    <circle cx="0" cy="-9" r="5.4" fill="#a45a24"/>
    <path d="M-9 -3h18l-3 6 5 11-4 2-5-8v10h-4v-10l-5 8-4-2 5-11z" fill="#a45a24"/>
    <circle cx="-1.8" cy="-10" r=".9" fill="#fff"/><circle cx="1.8" cy="-10" r=".9" fill="#fff"/>
    <circle cx="0" cy="0" r="1" fill="#fff"/><circle cx="0" cy="4" r="1" fill="#fff"/>
  </g>`;

const orangeSlice = `
  <g transform="translate(88 40) rotate(20)">
    <circle r="10" fill="#f39a2c"/>
    <circle r="8" fill="#ffc86b"/>
    <path d="M0 0V-8M0 0l7 -4M0 0l7 4M0 0V8M0 0l-7 4M0 0l-7 -4" stroke="#f39a2c" stroke-width="1.4"/>
  </g>`;

const ART = {
  espresso: () => mug({ liquid: '#2c160c', foam: '#b9753a', heart: false }),
  'flat-white': () => mug({ liquid: '#caa073', foam: '#f6e8d2' }),
  cappuccino: () => mug({ liquid: '#c19367', foam: '#f4e4cb', dome: true, heart: false, dust: true }),
  'oat-latte': () => mug({ liquid: '#d3b283', foam: '#efe1c6' }),
  'cold-brew': glass,
  'matcha-latte': () => mug({ liquid: '#86ad52', foam: '#bdd88f' }),
  'cinnamon-bun': bun,
  'gingerbread-latte': () => mug({ liquid: '#b2622a', foam: '#f3dcc0', extra: gingerbreadMan }),
  'spiced-orange-mocha': () => mug({ liquid: '#4a2415', foam: '#eba44c', extra: orangeSlice })
};

export function drinkArt(sku) {
  return (ART[sku] ?? (() => mug({ liquid: '#6a3a1c', foam: '#e8cfa8' })))();
}

export const beanSvg = (crease = 'currentColor') => `
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <ellipse cx="12" cy="12" rx="7.5" ry="10.5" transform="rotate(30 12 12)" fill="currentColor"/>
    <path d="M9.5 4.5c3 3.5 2 11 5 15" stroke="${crease}" stroke-opacity=".0" fill="none"/>
    <path d="M9.6 4.6c3.2 3.4 1.8 11.2 4.9 14.8" stroke="rgba(255,248,238,.55)" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  </svg>`;

export const emptyCupSvg = `
  <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="102" rx="40" ry="6" fill="rgba(40,20,10,.16)"/>
    <path d="M26 44h60v24a30 26 0 0 1-60 0z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
    <path d="M86 52h5c10 0 14 7 14 12s-4 14-15 14h-4" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 32c-5-7 5-9 0-17M58 32c-5-7 5-9 0-17M72 32c-5-7 5-9 0-17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5"/>
  </svg>`;

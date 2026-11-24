import { drinkArt } from './art.js';
import { el } from './dom.js';
import { addRipple, attachTilt, flyBean, haptic } from './effects.js';

export function createMenu({ grid, cartButton, onAdd }) {
  const cards = new Map();

  function buildCard(item, index) {
    const label = el('span', { class: 'btn-label' }, 'Add');
    const addButton = el('button', { class: 'btn btn-primary', type: 'button', 'aria-label': `Add ${item.name} to your order` }, label);
    let resetTimer = 0;

    addButton.addEventListener('click', (event) => {
      addRipple(addButton, event);
      flyBean(addButton, cartButton);
      haptic(12);
      onAdd(item);

      label.textContent = '✓ Added';
      addButton.classList.add('added');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        label.textContent = 'Add';
        addButton.classList.remove('added');
      }, 1100);
    });

    const card = el(
      'article',
      {
        class: `card enter${item.seasonal ? ' seasonal' : ''}`,
        dataset: { sku: item.sku },
        style: { '--i': index }
      },
      item.seasonal ? el('span', { class: 'ribbon' }, 'NEW') : null,
      el('div', { class: 'card-art', html: drinkArt(item.sku) }),
      el(
        'div',
        { class: 'card-body' },
        el('h3', {}, item.name),
        el('p', {}, item.description),
        el(
          'div',
          { class: 'card-foot' },
          el('span', { class: 'price' }, String(item.priceDkk), el('small', {}, 'DKK')),
          addButton
        )
      )
    );

    card.addEventListener('animationend', (event) => {
      if (event.target === card && card.classList.contains('enter')) card.classList.remove('enter');
    });

    attachTilt(card);
    return card;
  }

  function render(items) {
    grid.setAttribute('aria-busy', 'false');
    grid.querySelectorAll('.skeleton, .menu-note').forEach((node) => node.remove());

    const wanted = new Set(items.map((item) => item.sku));

    for (const [sku, card] of cards) {
      if (wanted.has(sku)) continue;
      cards.delete(sku);
      card.classList.add('leaving');
      setTimeout(() => card.remove(), 420);
    }

    let fresh = 0;
    items.forEach((item) => {
      if (cards.has(item.sku)) return;
      const card = buildCard(item, fresh);
      fresh += 1;
      cards.set(item.sku, card);
      grid.append(card);
    });
  }

  function showSkeleton(message = 'Warming up the grinders') {
    if (cards.size > 0) return;
    grid.setAttribute('aria-busy', 'true');
    grid.replaceChildren(
      ...Array.from({ length: 6 }, () => el('div', { class: 'card skeleton', 'aria-hidden': 'true' })),
      el('p', { class: 'menu-note' }, message)
    );
  }

  return { render, showSkeleton };
}

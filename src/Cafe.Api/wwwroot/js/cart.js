import { emptyCupSvg } from './art.js';
import { dkk, el } from './dom.js';
import { tweenNumber } from './effects.js';

export function createCart({ button, countBadge, bar, barCount, barTotal, drawer, scrim, linesHost, totalHost, errorHost, checkoutButton, closeButton, onCheckout }) {
  let lines = [];
  let surcharges = { oatMilkDkk: 6, extraShotDkk: 8 };
  let lastFocus = null;
  let busy = false;

  const unitPrice = (line) =>
    line.priceDkk + (line.milk === 'oat' ? surcharges.oatMilkDkk : 0) + (line.extraShot ? surcharges.extraShotDkk : 0);

  const total = () => lines.reduce((sum, line) => sum + unitPrice(line) * line.qty, 0);
  const count = () => lines.reduce((sum, line) => sum + line.qty, 0);

  function isOpen() {
    return drawer.classList.contains('open');
  }

  function syncBar() {
    const show = count() > 0 && !isOpen();
    bar.hidden = !show;
    document.body.classList.toggle('has-bar', show);
  }

  function open() {
    if (isOpen()) return;
    lastFocus = document.activeElement;
    drawer.removeAttribute('inert');
    drawer.classList.add('open');
    scrim.classList.add('show');
    document.body.style.overflow = 'hidden';
    syncBar();
    setTimeout(() => closeButton.focus(), 60);
  }

  function close() {
    if (!isOpen()) return;
    drawer.classList.remove('open');
    scrim.classList.remove('show');
    drawer.setAttribute('inert', '');
    document.body.style.overflow = '';
    syncBar();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    else button.focus();
  }

  function showError(message) {
    errorHost.textContent = message ?? '';
    errorHost.hidden = !message;
  }

  function render() {
    const focusKey = document.activeElement?.dataset?.fk;

    const badge = count();
    countBadge.textContent = String(badge);
    countBadge.hidden = badge === 0;
    barCount.textContent = String(badge);
    tweenNumber(totalHost, total(), dkk);
    tweenNumber(barTotal, total(), dkk);
    syncBar();
    checkoutButton.disabled = busy || lines.length === 0;
    checkoutButton.textContent = busy ? 'Placing order' : lines.length ? `Place order · ${dkk(total())}` : 'Place order';
    checkoutButton.classList.toggle('busy', busy);

    if (lines.length === 0) {
      linesHost.replaceChildren(
        el('div', { class: 'empty' }, el('div', { html: emptyCupSvg }), el('strong', {}, 'Your cup is empty'), el('span', {}, 'Add something warm from the menu.'))
      );
      return;
    }

    linesHost.replaceChildren(...lines.map(buildLine));

    if (focusKey) linesHost.querySelector(`[data-fk="${focusKey}"]`)?.focus();
  }

  function buildLine(line) {
    const options = [];

    if (line.milkChoice) {
      options.push(
        el(
          'div',
          { class: 'seg', role: 'group', 'aria-label': `Milk for ${line.name}` },
          el('button', { type: 'button', 'aria-pressed': String(line.milk === 'regular'), 'data-fk': `${line.id}-regular`, onclick: () => setMilk(line.id, 'regular') }, 'Regular milk'),
          el('button', { type: 'button', 'aria-pressed': String(line.milk === 'oat'), 'data-fk': `${line.id}-oat`, onclick: () => setMilk(line.id, 'oat') }, `Oat +${surcharges.oatMilkDkk}`)
        )
      );
    }

    if (line.extraShotAvailable) {
      options.push(
        el('button', { class: 'chip-toggle', type: 'button', 'aria-pressed': String(line.extraShot), 'data-fk': `${line.id}-shot`, onclick: () => toggleShot(line.id) }, `Extra shot +${surcharges.extraShotDkk}`)
      );
    }

    return el(
      'div',
      { class: 'line', dataset: { id: line.id } },
      el('div', { class: 'line-top' }, el('span', { class: 'line-name' }, line.name), el('span', { class: 'line-price' }, dkk(unitPrice(line) * line.qty))),
      options.length ? el('div', { class: 'options' }, ...options) : null,
      el(
        'div',
        { class: 'line-controls' },
        el(
          'div',
          { class: 'stepper', role: 'group', 'aria-label': `Quantity of ${line.name}` },
          el('button', { type: 'button', 'aria-label': `One less ${line.name}`, 'data-fk': `${line.id}-minus`, onclick: () => changeQty(line.id, -1) }, '−'),
          el('output', { 'aria-live': 'polite' }, String(line.qty)),
          el('button', { type: 'button', 'aria-label': `One more ${line.name}`, 'data-fk': `${line.id}-plus`, onclick: () => changeQty(line.id, 1) }, '+')
        ),
        el('button', { class: 'remove-btn', type: 'button', onclick: () => remove(line.id) }, 'Remove')
      )
    );
  }

  const find = (id) => lines.find((line) => line.id === id);

  function changeQty(id, delta) {
    const line = find(id);
    if (!line) return;
    line.qty = Math.min(10, line.qty + delta);
    if (line.qty <= 0) lines = lines.filter((l) => l.id !== id);
    showError('');
    render();
  }

  function setMilk(id, milk) {
    const line = find(id);
    if (line) line.milk = milk;
    render();
  }

  function toggleShot(id) {
    const line = find(id);
    if (line) line.extraShot = !line.extraShot;
    render();
  }

  function remove(id) {
    lines = lines.filter((line) => line.id !== id);
    render();
  }

  function add(item) {
    const existing = lines.find((line) => line.sku === item.sku && line.milk === 'regular' && !line.extraShot);
    if (existing) {
      existing.qty = Math.min(10, existing.qty + 1);
    } else {
      lines.push({
        id: `${item.sku}-${Math.random().toString(36).slice(2, 7)}`,
        sku: item.sku,
        name: item.name,
        priceDkk: item.priceDkk,
        qty: 1,
        milkChoice: item.milkChoice,
        extraShotAvailable: item.extraShot,
        milk: 'regular',
        extraShot: false
      });
    }
    showError('');
    render();
    countBadge.classList.remove('bump');
    void countBadge.offsetWidth;
    countBadge.classList.add('bump');
  }

  function prune(validSkus) {
    const before = lines.length;
    lines = lines.filter((line) => validSkus.has(line.sku));
    if (lines.length !== before) render();
    return before - lines.length;
  }

  function toRequest() {
    return lines.map((line) => ({
      sku: line.sku,
      quantity: line.qty,
      milk: line.milkChoice ? line.milk : null,
      extraShot: line.extraShotAvailable ? line.extraShot : false
    }));
  }

  function setBusy(value) {
    busy = value;
    render();
  }

  function clear() {
    lines = [];
    showError('');
    render();
  }

  function setSurcharges(value) {
    if (!value) return;
    surcharges = value;
    render();
  }

  const sheet = window.matchMedia('(max-width: 640px)');
  const head = drawer.querySelector('.drawer-head');
  let drag = null;

  head.addEventListener('pointerdown', (event) => {
    if (!sheet.matches || event.target.closest('button')) return;
    drag = { id: event.pointerId, startY: event.clientY, dy: 0 };
    head.setPointerCapture(event.pointerId);
    drawer.style.transition = 'none';
  });

  head.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag.dy = Math.max(0, event.clientY - drag.startY);
    drawer.style.transform = `translateY(${drag.dy}px)`;
  });

  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { dy } = drag;
    drag = null;
    drawer.style.transition = '';
    drawer.style.transform = '';
    if (dy > 90) close();
  };
  head.addEventListener('pointerup', endDrag);
  head.addEventListener('pointercancel', endDrag);

  bar.addEventListener('click', open);
  button.addEventListener('click', () => (isOpen() ? close() : open()));
  closeButton.addEventListener('click', close);
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) close();
  });
  checkoutButton.addEventListener('click', () => {
    if (!busy && lines.length) onCheckout();
  });

  render();

  return { add, open, close, clear, prune, toRequest, setBusy, showError, setSurcharges, count, isEmpty: () => lines.length === 0 };
}

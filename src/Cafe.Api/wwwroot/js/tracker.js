import { api } from './api.js';
import { announce, dkk, sleep } from './dom.js';
import { confetti, haptic } from './effects.js';

const ORDER = ['received', 'grinding', 'brewing', 'pouring', 'ready'];

const STAGES = {
  received: { title: 'Order received', detail: 'Your ticket is with the barista.', screen: 'ORDER IN' },
  grinding: { title: 'Grinding the beans', detail: 'Fresh from the hopper, ground just for you.', screen: 'GRINDING' },
  brewing: { title: 'Brewing your coffee', detail: 'Hot water meets coffee. This is the good part.', screen: 'BREWING' },
  pouring: { title: 'Pouring', detail: 'Steamed milk and a steady hand.', screen: 'POURING' },
  ready: { title: 'Ready! Pick it up at the counter', detail: '', screen: 'ENJOY!' }
};

// How long the glass takes to reach the pickup counter (toPickup in styles.css).
const ARRIVE_MS = 1200;

const describe = (order) =>
  `${order.lines.map((line) => `${line.quantity}× ${line.name}`).join(', ')} · ${dkk(order.total)}`;

export function createTracker({ dialog, idHost, titleHost, detailHost, itemsHost, stepsHost, closeButton, doneButton, onReadyUnseen }) {
  const card = dialog.querySelector('.brew-card');
  const screen = dialog.querySelector('.brew-screen');
  const board = dialog.querySelector('.board-id');
  const pickup = dialog.querySelector('.pickup-mat');
  let token = 0;
  let lastStatus = '';
  let lastFocus = null;

  const isOpen = () => !dialog.hidden;

  function paint(order) {
    const status = ORDER.includes(order.status) ? order.status : 'received';
    const index = ORDER.indexOf(status);
    const stage = STAGES[status];
    const ready = status === 'ready';

    dialog.dataset.status = status;
    titleHost.textContent = stage.title;
    detailHost.textContent = ready
      ? `Show order ${order.id} to the barista. Enjoy it while it is hot.`
      : `${stage.detail} About ${Math.max(order.readyInSeconds, 1)}s to go.`;
    screen.textContent = stage.screen;
    board.textContent = ready ? order.id : '• • •';
    doneButton.textContent = ready ? 'Got it' : 'Keep browsing';
    doneButton.classList.toggle('btn-primary', ready);
    doneButton.classList.toggle('btn-ghost', !ready);

    stepsHost.querySelectorAll('li').forEach((li) => {
      const stepIndex = ORDER.indexOf(li.dataset.step);
      li.classList.toggle('done', stepIndex < index || ready);
      li.classList.toggle('current', stepIndex === index);
      if (stepIndex === index) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    if (status === lastStatus) return;
    lastStatus = status;
    announce(`${stage.title}. Order ${order.id}.`);
    if (!ready) return;

    haptic([40, 30, 40]);
    if (isOpen()) {
      setTimeout(() => {
        if (isOpen() && dialog.dataset.status === 'ready') confetti(pickup);
      }, ARRIVE_MS);
    } else {
      onReadyUnseen?.(order);
    }
  }

  async function start(order) {
    const mine = ++token;
    lastStatus = '';
    if (!isOpen()) lastFocus = document.activeElement;

    // Hide first so a new order starts from an empty glass instead of animating back from the last one.
    dialog.hidden = true;
    void dialog.offsetWidth;
    idHost.textContent = order.id;
    itemsHost.textContent = describe(order);
    paint(order);
    dialog.hidden = false;
    card.focus({ preventScroll: true });

    let failures = 0;
    while (mine === token) {
      await sleep(1000);
      if (mine !== token) return;

      const response = await api.order(order.id);
      if (mine !== token) return;

      if (response.ok && response.data) {
        failures = 0;
        paint(response.data);
        if (response.data.status === 'ready') return;
      } else {
        failures += 1;
        if (failures >= 4) {
          titleHost.textContent = 'We lost track of your order';
          detailHost.textContent = `Please ask at the counter for order ${order.id}.`;
          doneButton.textContent = 'Close';
          return;
        }
      }
    }
  }

  function close() {
    if (!isOpen()) return;
    dialog.hidden = true;
    if (lastFocus && document.contains(lastFocus) && !lastFocus.closest('[inert]')) lastFocus.focus();
  }

  closeButton.addEventListener('click', close);
  doneButton.addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) close();
  });

  return { start, close };
}

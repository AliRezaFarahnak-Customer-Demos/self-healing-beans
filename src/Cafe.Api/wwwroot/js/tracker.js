import { api } from './api.js';
import { announce, dkk } from './dom.js';
import { confetti, haptic } from './effects.js';

const ORDER = ['received', 'grinding', 'brewing', 'pouring', 'ready'];

const COPY = {
  received: ['Order received', 'A barista has your ticket.'],
  grinding: ['Grinding the beans', 'Fresh from the hopper, ground just for you.'],
  brewing: ['Brewing', 'Hot water meets coffee. This is the good part.'],
  pouring: ['Pouring', 'Almost there. Steady hands at work.'],
  ready: ['Your order is ready', 'Enjoy it while it is hot.']
};

export function createTracker({ section, idHost, titleHost, detailHost, totalHost, stepsHost, dismissButton }) {
  const cup = section.querySelector('.track-cup');
  const liquid = section.querySelector('.liquid');
  let token = 0;
  let lastStatus = '';

  function paint(order) {
    const status = ORDER.includes(order.status) ? order.status : 'received';
    const index = ORDER.indexOf(status);

    section.dataset.status = status;
    const [title, detail] = COPY[status];
    titleHost.textContent = title;
    detailHost.textContent = status === 'ready' ? detail : `${detail} About ${Math.max(order.readyInSeconds, 1)}s to go.`;

    stepsHost.querySelectorAll('li').forEach((li) => {
      const stepIndex = ORDER.indexOf(li.dataset.step);
      li.classList.toggle('done', stepIndex < index || status === 'ready');
      li.classList.toggle('current', stepIndex === index);
      if (stepIndex === index) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    const progress = status === 'ready' ? 1 : Math.min(order.progress ?? 0, 0.98);
    liquid.style.setProperty('--fill', progress.toFixed(3));

    if (status !== lastStatus) {
      announce(`${title}. Order ${order.id}.`);
      if (status === 'ready') {
        confetti(cup);
        haptic([40, 30, 40]);
      }
      lastStatus = status;
    }
  }

  async function start(order) {
    const mine = ++token;
    lastStatus = '';

    section.hidden = false;
    idHost.textContent = order.id;
    totalHost.textContent = `${dkk(order.total)} · ${order.lines.reduce((n, l) => n + l.quantity, 0)} item(s)`;
    liquid.style.setProperty('--fill', '0');
    paint(order);
    section.scrollIntoView({ behavior: 'smooth', block: 'center' });

    let failures = 0;
    while (mine === token) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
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
          detailHost.textContent = 'Please ask at the counter. Your order number is above.';
          return;
        }
      }
    }
  }

  function hide() {
    token += 1;
    section.hidden = true;
  }

  dismissButton.addEventListener('click', hide);

  return { start, hide };
}

import { api, firstValidationMessage } from './api.js';
import { createCart } from './cart.js';
import { $, announce, sleep } from './dom.js';
import { initBeanBackground, initMotion, initReveal } from './effects.js';
import { createMenu } from './menu.js';
import { buildLabel, createReleaseNotes } from './release.js';
import { createSpill } from './spill.js';
import { createHealth, createToasts, versionToastBody } from './status.js';
import { createTracker } from './tracker.js';
import { createWinter } from './winter.js';

const VERSION_POLL_MS = 10_000;
const HEALTH_POLL_MS = 5_000;
const DEPLOY_NOTICE_KEY = 'deploy-notice';
const RELOAD_GUARD_MS = 60_000;

const toasts = createToasts($('#toasts'));
const health = createHealth({ dot: $('#health-dot'), text: $('#health-text') });
const winter = createWinter({ button: $('#winter-switch'), banner: $('#winter-banner'), snowCanvas: $('#snow') });
const tracker = createTracker({
  dialog: $('#brew'),
  idHost: $('#brew-id'),
  titleHost: $('#brew-title'),
  detailHost: $('#brew-detail'),
  itemsHost: $('#brew-items'),
  stepsHost: $('#brew-steps'),
  closeButton: $('#brew-close'),
  doneButton: $('#brew-done'),
  onReadyUnseen: (order) =>
    toasts.show({ title: `Order ${order.id} is ready`, body: 'Pick it up at the counter.', icon: 'check', celebrate: true, timeout: 9000 })
});

const spill = createSpill({
  modal: $('#spill'),
  traceHost: $('#spill-trace'),
  copyButton: $('#spill-copy'),
  retryButton: $('#spill-retry'),
  closeButton: $('#spill-close'),
  onRetry: () => checkout()
});

const cart = createCart({
  button: $('#cart-button'),
  countBadge: $('#cart-count'),
  bar: $('#cart-bar'),
  barCount: $('#bar-count'),
  barTotal: $('#bar-total'),
  drawer: $('#cart'),
  scrim: $('#scrim'),
  linesHost: $('#cart-lines'),
  totalHost: $('#cart-total'),
  errorHost: $('#cart-error'),
  checkoutButton: $('#checkout'),
  closeButton: $('#cart-close'),
  onCheckout: () => checkout()
});

const menu = createMenu({
  grid: $('#menu-grid'),
  cartButton: $('#cart-button'),
  onAdd: (item) => {
    cart.add(item);
    announce(`${item.name} added to your order.`);
  }
});

const state = { version: null, ordering: false, switching: false, menuRequest: 0, loadedAt: Date.now(), pendingDeploy: null };

async function loadMenu() {
  const mine = ++state.menuRequest;
  const response = await api.menu();
  if (mine !== state.menuRequest) return true;

  if (!response.ok || !response.data) return false;

  const { items, winterActive, surcharges } = response.data;
  cart.setSurcharges(surcharges);
  if (!state.switching) winter.apply(winterActive);
  menu.render(items);

  const removed = cart.prune(new Set(items.map((item) => item.sku)));
  if (removed > 0) {
    toasts.show({ title: 'Your order was updated', body: 'Some items are no longer on the menu and were removed.', icon: 'alert' });
  }
  return true;
}

async function loadMenuUntilReady() {
  menu.showSkeleton();
  while (!(await loadMenu())) {
    menu.showSkeleton('Still warming up. Hang on.');
    await sleep(3000);
  }
}

async function checkout() {
  if (state.ordering || cart.isEmpty()) return;

  state.ordering = true;
  cart.setBusy(true);
  cart.showError('');

  const response = await api.createOrder(cart.toRequest());

  state.ordering = false;
  cart.setBusy(false);

  if (response.ok && response.data) {
    cart.clear();
    cart.close();
    tracker.start(response.data);
    return;
  }

  if (response.status >= 500) {
    cart.close();
    spill.show({ traceId: response.data?.traceId });
    return;
  }

  if (response.network) {
    cart.showError('We could not reach the café. Check your connection and try again.');
    return;
  }

  cart.showError(firstValidationMessage(response.data));
  loadMenu();
}

$('#winter-switch').addEventListener('click', async () => {
  if (state.switching) return;

  state.switching = true;
  winter.setBusy(true);

  const target = !winter.isActive();
  const response = await api.setWinter(target);

  if (!response.ok || !response.data) {
    state.switching = false;
    winter.setBusy(false);
    winter.shake();
    toasts.show({ title: 'Could not switch the menu', body: 'The café did not answer. Try again in a moment.', icon: 'alert' });
    return;
  }

  winter.apply(response.data.active, { animate: true });
  await loadMenu();
  state.switching = false;
  winter.setBusy(false);

  announce(response.data.active ? 'Winter menu is on.' : 'Winter menu is off.');
  if (response.data.active) {
    toasts.show({ title: 'Winter menu is live', body: 'Gingerbread Latte and Spiced Orange Mocha just joined the menu.', icon: 'snow', timeout: 5000 });
  }
});

$('#theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch { /* storage unavailable */ }
});

const badge = $('#build-sha').closest('.build-badge');
const release = createReleaseNotes({
  root: $('#build-info'),
  button: $('#build-badge'),
  numberHost: $('#build-number'),
  shaHost: $('#build-sha'),
  titleHost: $('#release-notes-title'),
  metaHost: $('#release-notes-meta'),
  listHost: $('#release-notes-list'),
  runLink: $('#release-notes-run')
});

function announceDeploy(from, to) {
  // A deploy usually lands while the presenter is on another tab, so hold the announcement until this tab is visible.
  if (document.hidden) {
    state.pendingDeploy = { from: state.pendingDeploy?.from ?? from, to };
    return;
  }

  state.pendingDeploy = null;
  badge.classList.remove('flash');
  void badge.offsetWidth;
  badge.classList.add('flash');

  toasts.show({
    title: 'New version deployed',
    body: versionToastBody(from, to),
    celebrate: true,
    icon: 'rocket',
    timeout: 12000
  });
  announce(`New version deployed. ${from} to ${to}.`);
}

// An open tab keeps running the storefront files it loaded first, even after the badge shows a new build.
// Reload it into the new version when nothing would be lost; otherwise keep the page as it is.
function reloadIntoNewVersion(from, to) {
  const idle =
    cart.isEmpty() &&
    !state.ordering &&
    !state.switching &&
    $('#brew').hidden &&
    $('#spill').hidden &&
    !$('#cart').classList.contains('open');
  if (!idle || Date.now() - state.loadedAt < RELOAD_GUARD_MS) return false;

  try {
    sessionStorage.setItem(DEPLOY_NOTICE_KEY, JSON.stringify({ from, to, winter: winter.isActive() }));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

function takeDeployNotice() {
  try {
    const notice = JSON.parse(sessionStorage.getItem(DEPLOY_NOTICE_KEY) ?? 'null');
    sessionStorage.removeItem(DEPLOY_NOTICE_KEY);
    return notice;
  } catch {
    return null;
  }
}

async function pollVersion() {
  const response = await api.version();
  if (!response.ok || !response.data?.sha) return;

  const { sha } = response.data;
  const label = buildLabel(response.data);
  const previous = state.version;

  if (previous === null) {
    state.version = { sha, label };
    release.update(response.data);
    return;
  }

  if (previous.sha === sha) return;

  state.version = { sha, label };
  if (reloadIntoNewVersion(previous.label, label)) return;

  release.update(response.data);
  announceDeploy(previous.label, label);

  // A deploy restarts the app and the in-memory campaign switch starts off again.
  // Restore it for this barista console so the same menu is on after the new version is live.
  if (winter.isActive()) {
    const restored = await api.setWinter(true);
    if (restored.ok) await loadMenu();
  }
}

async function pollCampaign() {
  if (state.switching) return;
  const response = await api.campaign();
  if (!response.ok || !response.data) return;
  if (response.data.active !== winter.isActive()) await loadMenu();
}

async function tick() {
  await pollVersion();
  await pollCampaign();
}

async function pollHealth() {
  health.set((await api.healthy()) ? 'up' : 'down');
}

async function start() {
  const deployed = takeDeployNotice();
  // The deploy restarted the app, which switched the in-memory winter menu off again.
  if (deployed?.winter) await api.setWinter(true);

  await loadMenuUntilReady();
  if (deployed) announceDeploy(deployed.from, deployed.to);
}

initBeanBackground($('#beans-bg'), window.innerWidth < 640 ? 8 : 16);
initReveal();
initMotion({ topbar: $('.topbar'), hero: $('.hero-art'), beans: $('#beans-bg') });
cart.setSurcharges({ oatMilkDkk: 6, extraShotDkk: 8 });

pollHealth();
setInterval(pollHealth, HEALTH_POLL_MS);

pollVersion();
setInterval(tick, VERSION_POLL_MS);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (state.pendingDeploy) announceDeploy(state.pendingDeploy.from, state.pendingDeploy.to);
  pollHealth();
  tick();
});

start();

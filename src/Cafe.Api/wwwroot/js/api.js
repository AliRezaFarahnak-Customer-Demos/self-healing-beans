async function request(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body) headers['Content-Type'] = 'application/json';

  try {
    const response = await fetch(path, { cache: 'no-store', ...options, headers });
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = null; }
    }
    return { ok: response.ok, status: response.status, data, network: false };
  } catch {
    return { ok: false, status: 0, data: null, network: true };
  }
}

export const api = {
  menu: () => request('/api/menu'),
  campaign: () => request('/api/campaigns/winter'),
  setWinter: (active) => request('/api/campaigns/winter', { method: 'PUT', body: JSON.stringify({ active }) }),
  createOrder: (lines) => request('/api/orders', { method: 'POST', body: JSON.stringify({ lines }) }),
  order: (id) => request(`/api/orders/${encodeURIComponent(id)}`),
  version: () => request('/api/version'),
  async healthy() {
    try {
      const response = await fetch('/healthz', { cache: 'no-store' });
      return response.ok;
    } catch {
      return false;
    }
  }
};

export function firstValidationMessage(problem) {
  const errors = problem?.errors;
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors).flat()[0];
    if (first) return String(first);
  }
  return problem?.detail || problem?.title || 'Something about the order was not right.';
}

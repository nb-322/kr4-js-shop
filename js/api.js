'use strict';

// Статический сайт остаётся доступен; реальные заявки принимает только наш Go API.
const ServiceAPI = (() => {
  const ready = (async () => {
    if (!['http:', 'https:'].includes(location.protocol) || typeof fetch !== 'function')
      return false;
    try {
      const response = await fetch('/api/health', { signal: AbortSignal.timeout(2000) });
      if (!response.ok) return false;
      const health = await response.json();
      return health.service === 'mr-cyborg' && health.status === 'ok';
    } catch {
      return false;
    }
  })();
  async function loadServices() {
    if (!(await ready)) return;
    try {
      const response = await fetch('/api/services', { signal: AbortSignal.timeout(3000) });
      if (!response.ok) return;
      const services = await response.json();
      if (
        !Array.isArray(services) ||
        !services.length ||
        !services.every(
          (item) =>
            Number.isInteger(item.id) &&
            typeof item.title === 'string' &&
            typeof item.slug === 'string' &&
            Number.isInteger(item.price) &&
            item.price >= 0 &&
            typeof item.isAvailable === 'boolean' &&
            Object.hasOwn(categoryNames, item.category),
        )
      )
        return;
      products.splice(0, products.length, ...services);
      document.dispatchEvent(new Event('services:loaded'));
    } catch {
      /* Временная ошибка каталога не мешает использовать статическую копию. */
    }
  }
  async function createOrder(payload) {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Сервер не принял заявку.');
    if (typeof result.id !== 'string' || !Number.isInteger(result.total))
      throw new Error('Сервер вернул неполный ответ.');
    return result;
  }
  loadServices();
  return { ready, createOrder };
})();

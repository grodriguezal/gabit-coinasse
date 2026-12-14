// GA4 editorial pilot. No additional storage, IDs or form/control values.
(() => {
  const events = new Set();
  const normalizedPath = (path) => path.replace(/\/+$/, '') + '/';
  const pagePath = normalizedPath(location.pathname);
  const emit = (key, name, params) => {
    if (events.has(key) || typeof window.gtag !== 'function') return;
    events.add(key);
    window.gtag('event', name, { article_path: pagePath, ...params });
  };

  document.addEventListener('click', (event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const link = event.target.closest('article a[data-gc-related][href]');
    if (!link || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    const targetPath = normalizedPath(url.pathname);
    if (url.origin !== location.origin || targetPath === pagePath) return;
    emit('related:' + targetPath, 'article_continue_click', { related_article_path: targetPath });
  });

  document.addEventListener('change', (event) => {
    const control = event.target;
    if (!event.isTrusted || !(control instanceof HTMLInputElement) || control.type !== 'range') return;
    const tool = control.dataset.gcTool;
    if (tool !== 'comisiones' && tool !== 'descuento_sp500') return;
    emit('tool:' + tool, 'article_tool_use', { tool_name: tool });
  });
})();

// Site favicon — shared across all static pages.
const faviconHref = '/favicon.svg?v=20260911-tight';
const existingFavicons = document.querySelectorAll('link[rel~="icon"]');
if (existingFavicons.length) {
  existingFavicons.forEach((favicon) => {
    favicon.type = 'image/svg+xml';
    favicon.href = faviconHref;
  });
} else {
  const favicon = document.createElement('link');
  favicon.rel = 'icon';
  favicon.type = 'image/svg+xml';
  favicon.href = faviconHref;
  document.head.appendChild(favicon);
}

// Editorial tone guardrail — direct and irreverent, never vulgar.
const cleanEditorialText = (value = '') => value
  .replace(/EXPLÍCAME ESTA MIERDA/gi, 'EXPLÍCAMELO SIN VUELTAS')
  .replace(/NO TIENES NI PUTA IDEA DE POR DÓNDE EMPEZAR/gi, 'NO SABES NI POR DÓNDE EMPEZAR')
  .replace(/¿CÓMO FUNCIONA ESTA MIERDA\?/gi, '¿CÓMO FUNCIONA TODO ESTO?')
  .replace(/\bcoño\b/gi, '')
  .replace(/\bcarajo\b/gi, '')
  .replace(/\bputa\b/gi, '')
  .replace(/\bjoder\b/gi, '')
  .replace(/\b(?:una|la|esta|esa)\s+mierda\b/gi, 'esto')
  .replace(/\bmierda\b/gi, 'esto')
  .replace(/\s+([?.!,;:])/g, '$1')
  .replace(/([¿¡])\s+/g, '$1')
  .replace(/[ \t]{2,}/g, ' ');

const sanitizeEditorialNode = (root = document) => {
  if (root === document || root === document.documentElement) {
    document.title = cleanEditorialText(document.title);
  }
  const processElement = (element) => {
    if (!(element instanceof Element) || element.matches('script,style')) return;
    ['aria-label', 'title', 'placeholder'].forEach((attribute) => {
      if (!element.hasAttribute(attribute)) return;
      const current = element.getAttribute(attribute) || '';
      const cleaned = cleanEditorialText(current);
      if (cleaned !== current) element.setAttribute(attribute, cleaned);
    });
  };
  if (root instanceof Element) processElement(root);
  const walkerRoot = root === document ? document.body : root;
  if (!walkerRoot) return;
  const walker = document.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    if (node.parentElement?.closest('script,style')) return;
    const current = node.nodeValue || '';
    const cleaned = cleanEditorialText(current);
    if (cleaned !== current) node.nodeValue = cleaned;
  });
  if (root.querySelectorAll) root.querySelectorAll('[aria-label],[title],[placeholder]').forEach(processElement);
};

sanitizeEditorialNode(document);
if ('MutationObserver' in window && document.body) {
  const editorialObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === 'characterData') {
        const node = record.target;
        if (node.parentElement?.closest('script,style')) return;
        const current = node.nodeValue || '';
        const cleaned = cleanEditorialText(current);
        if (cleaned !== current) node.nodeValue = cleaned;
        return;
      }
      record.addedNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const current = node.nodeValue || '';
          const cleaned = cleanEditorialText(current);
          if (cleaned !== current) node.nodeValue = cleaned;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          sanitizeEditorialNode(node);
        }
      });
    });
  });
  editorialObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}

// Social channels — shared across all static page footers.
const footerNav = document.querySelector('.site-footer > div');
if (footerNav && !footerNav.querySelector('.site-socials')) {
  const socials = document.createElement('span');
  socials.className = 'site-socials';
  socials.innerHTML = `
    <a class="site-social-link" href="https://www.instagram.com/gabitcoinasse/" target="_blank" rel="noopener noreferrer" aria-label="Gabit Coinasse en Instagram" title="Instagram">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="18" height="18" rx="5"></rect>
        <circle cx="12" cy="12" r="4.2"></circle>
        <circle class="social-dot" cx="17.4" cy="6.7" r="1.1"></circle>
      </svg>
    </a>
    <a class="site-social-link" href="https://x.com/gabitcoinasse" target="_blank" rel="noopener noreferrer" aria-label="Gabit Coinasse en X" title="X">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5 4.5 19 19.5M19 4.5 5 19.5"></path>
      </svg>
    </a>`;
  footerNav.appendChild(socials);
  const socialStyles = document.createElement('style');
  socialStyles.textContent = `
    .site-socials{margin-left:auto;display:flex;align-items:center;gap:10px}
    .site-footer>div .site-social-link{width:38px;height:38px;border:1px solid rgba(244,240,231,.45);display:inline-flex;align-items:center;justify-content:center;text-decoration:none;transition:background-color .15s ease,color .15s ease,border-color .15s ease}
    .site-social-link svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .site-social-link .social-dot{fill:currentColor;stroke:none}
    .site-social-link:hover,.site-social-link:focus-visible{background:#ffd400;color:#111;border-color:#ffd400;outline:0}
    @media(max-width:540px){.site-socials{margin-left:0;margin-top:6px}}
  `;
  document.head.appendChild(socialStyles);
}

const menuButton = document.querySelector('.menu-button');
const mobileMenu = document.querySelector('#mobile-menu');
const closeMenu = ({ restoreFocus = false } = {}) => {
  if (!mobileMenu || !menuButton) return;
  mobileMenu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('menu-open');
  if (restoreFocus) menuButton.focus();
};
menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') === 'true';
  if (open) return closeMenu();
  menuButton.setAttribute('aria-expanded', 'true');
  mobileMenu.hidden = false;
  document.body.classList.add('menu-open');
  mobileMenu.querySelector('a')?.focus();
});
mobileMenu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => closeMenu()));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') closeMenu({ restoreFocus: true });
});

// Reading-time labels: normalize long-form pieces to the editorial 5–9 minute scale.
const READING_TIME_MAP = new Map([
  [22, 9], [21, 9], [20, 8], [19, 8], [18, 8], [17, 7],
  [16, 7], [15, 7], [14, 6], [13, 6], [12, 6], [11, 5], [10, 5],
  [9, 5], [8, 4], [7, 4], [6, 3], [5, 3],
]);
const normalizeReadingTimeText = (text = '') => text.replace(/\b(\d{1,2})\s*MIN\b/g, (match, value) => {
  const minutes = Number.parseInt(value, 10);
  return `${READING_TIME_MAP.get(minutes) ?? minutes} MIN`;
});
const normalizeReadingTimeLabels = () => {
  const selectors = ['.eyebrow', '.hub-grid span', '.feature-card span', '.story-list span', '.rabbit-list span', '.rabbit-list small', '.latest-grid span', '.meta'];
  document.querySelectorAll(selectors.join(',')).forEach((label) => {
    if (!label.closest('[data-reading-time]')) label.textContent = normalizeReadingTimeText(label.textContent);
  });
};
normalizeReadingTimeLabels();

// The homepage contains one server-rendered, editorially curated 'Lo último'.
// Never inject another recent-feed: tools/validate_home_editorial.py enforces separation
// between general articles and the independent Análisis de empresas module.

// Hub search + category filters + progressive reveal.
const normalizeHubText = (value = '') => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

document.querySelectorAll('[data-hub]').forEach((hub) => {
  const grid = hub.querySelector('[data-hub-grid]');
  const controls = hub.querySelector('[data-hub-controls]');
  const input = hub.querySelector('[data-hub-search]');
  const status = hub.querySelector('[data-hub-status]');
  const loadMore = hub.querySelector('[data-hub-more]');
  const filterButtons = Array.from(hub.querySelectorAll('[data-hub-filter]'));
  if (!grid || !controls || !input || !loadMore) return;

  const cards = Array.from(grid.children).filter((card) => card.matches('a'));
  const pageSize = Number.parseInt(hub.dataset.hubPageSize || '12', 10) || 12;
  let visibleCount = pageSize;
  let activeFilter = 'all';

  cards.forEach((card) => {
    const metaText = card.querySelector('span')?.textContent || '';
    card.dataset.hubHaystack = normalizeHubText([
      card.textContent,
      card.getAttribute('data-search') || '',
      card.getAttribute('href') || '',
    ].join(' '));
    card.dataset.hubCategories = normalizeHubText(metaText);
  });

  if (filterButtons.length) {
    const filterStyles = document.createElement('style');
    filterStyles.textContent = `
      .library-page .hub-filters{display:flex;gap:8px;flex-wrap:wrap}
      .library-page .hub-filters button{border:1px solid var(--ink);border-radius:0;background:transparent;color:var(--ink);padding:7px 12px;cursor:pointer;font:600 12px/1 "IBM Plex Mono",monospace;transition:background-color .18s ease,color .18s ease,transform .18s ease,border-width .18s ease}
      .library-page .hub-filters button:hover{background:#fff1a6;transform:translateY(-2px)}
      .library-page .hub-filters button[aria-pressed="true"],.library-page .hub-filters button.is-active{background:var(--yellow);border-width:2px;transform:translateY(-1px)}
      .library-page .hub-filters button:focus-visible{outline:3px solid var(--yellow);outline-offset:3px}
      @media(prefers-reduced-motion:reduce){.library-page .hub-filters button{transition:none}.library-page .hub-filters button:hover,.library-page .hub-filters button[aria-pressed="true"]{transform:none}}
    `;
    document.head.appendChild(filterStyles);
  }

  const renderHub = () => {
    const query = normalizeHubText(input.value);
    const candidates = cards.filter((card) => {
      const matchesQuery = !query || card.dataset.hubHaystack.includes(query);
      const matchesFilter = activeFilter === 'all' || card.dataset.hubCategories.includes(activeFilter);
      return matchesQuery && matchesFilter;
    });

    cards.forEach((card) => { card.hidden = true; });
    const showing = (query || activeFilter !== 'all') ? candidates : candidates.slice(0, visibleCount);
    showing.forEach((card) => { card.hidden = false; });

    if (status) {
      if (query || activeFilter !== 'all') {
        status.textContent = candidates.length === 1 ? '1 resultado' : `${candidates.length} resultados`;
      } else {
        status.textContent = cards.length > pageSize ? `Mostrando ${Math.min(visibleCount, cards.length)} de ${cards.length}` : '';
      }
    }

    loadMore.hidden = Boolean(query) || activeFilter !== 'all' || visibleCount >= cards.length;
  };

  filterButtons.forEach((button) => {
    // Legacy markup used "todos". Treat both values as the no-filter state.
    const rawValue = normalizeHubText(button.dataset.hubFilter || '');
    const filterValue = rawValue === 'todos' ? 'all' : rawValue;
    if (button.getAttribute('aria-pressed') === 'true' || button.classList.contains('is-active')) {
      activeFilter = filterValue || 'all';
    }
    button.addEventListener('click', () => {
      activeFilter = filterValue || 'all';
      visibleCount = pageSize;
      filterButtons.forEach((candidate) => {
        const selected = candidate === button;
        candidate.setAttribute('aria-pressed', selected ? 'true' : 'false');
        candidate.classList.toggle('is-active', selected);
      });
      renderHub();
    });
  });

  controls.hidden = false;
  input.addEventListener('input', () => {
    visibleCount = pageSize;
    renderHub();
  });
  loadMore.addEventListener('click', () => {
    visibleCount += pageSize;
    renderHub();
  });
  renderHub();
});

// Google Analytics 4 — Gabit Coinasse
const GA_MEASUREMENT_ID = 'G-Z1DYMZX6YM';
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
window.gtag('js', new Date());
window.gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });
const googleTagScript = document.createElement('script');
googleTagScript.async = true;
googleTagScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
document.head.appendChild(googleTagScript);

// Mobile colour feedback v3: reading reveals only; touch hover remains disabled.
(() => {
  const touch = window.matchMedia('(hover: none) and (pointer: coarse)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const styles = document.createElement('style');
  styles.id = 'gabit-mobile-colour';
  styles.textContent = `
    @media (hover:none) and (pointer:coarse) {
      a[href],button{-webkit-tap-highlight-color:rgba(17,17,17,.08)}
      html.gc-touch-input body .path-card:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .recent-item:not(.is-latest):is(:hover,:focus-visible,:active),
      html.gc-touch-input body .hub-grid>a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .explainer-grid a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .territory-grid a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .article-thread a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .route-links a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .connection-map a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .feature-card .feature-link:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .recent-feed-all:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .site-header nav a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .button:not(.button-dark):is(:hover,:focus-visible,:active){background-color:transparent;outline:none}
      html.gc-touch-input body .story-list article:is(:hover,:focus-visible,:focus-within,:active){background-color:transparent}
      html.gc-touch-input body .story-list article:is(:hover,:focus-visible,:focus-within,:active)>a,
      html.gc-touch-input body .recent-item:is(:hover,:focus-visible,:active) .recent-arrow{transform:none}
      html.gc-touch-input body .button-dark:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .hub-load-more:is(:hover,:focus-visible,:active){background-color:var(--ink);color:var(--paper);outline:none}
      html.gc-touch-input body .rabbit-list a:is(:hover,:focus-visible,:active){color:inherit}
      html.gc-touch-input body .site-footer a:is(:hover,:focus-visible,:active),
      html.gc-touch-input body .mobile-menu a:is(:hover,:focus-visible,:active){background-color:transparent;color:inherit}
      html.gc-touch-input body .site-footer .site-social-link:is(:hover,:focus-visible,:active){border-color:rgba(244,240,231,.45)}
      html.gc-touch-input body .thread-grid a:is(:hover,:focus-visible,:active){background-color:transparent;color:inherit}
      html.gc-touch-input body .hub-filter:not([aria-pressed="true"]):not(.is-active):is(:hover,:focus-visible,:active){background-color:transparent}
      html.gc-touch-input body .library-page .hub-filters button:not([aria-pressed="true"]):not(.is-active):is(:hover,:focus-visible,:active){background-color:transparent;transform:none}
      html.gc-touch-input body .feature-card h3 .feature-title-link:is(:hover,:focus-visible,:active):not(.gc-mobile-underlined){background-size:0 32%}
      body .feature-card h3 .feature-title-link.gc-mobile-underlined{background-size:100% 32%;transition:background-size 900ms ease-out}
    }
    @media (hover:none) and (pointer:coarse) and (prefers-reduced-motion:no-preference) {
      .gc-reading-highlight{animation:gc-reading-yellow 1500ms ease-in-out}
      .rabbit .gc-reading-highlight,
      .site-footer .gc-reading-highlight{animation-name:gc-reading-text}
    }
    @keyframes gc-reading-text {
      0%,100%{background-color:transparent;color:inherit}
      35%,65%{background-color:transparent;color:var(--yellow)}
    }
    @keyframes gc-reading-yellow {
      0%,100%{background-color:transparent;color:inherit}
      35%,65%{background-color:var(--yellow);color:var(--ink)}
    }
    @media (prefers-reduced-motion:reduce) {
      body .feature-card h3 .feature-title-link.gc-mobile-underlined{transition:none}
    }
  `;
  document.head.appendChild(styles);
  // Touch focus must not be confused with keyboard focus on Safari.
  const root = document.documentElement;
  root.classList.toggle('gc-touch-input', touch.matches);
  document.addEventListener('pointerdown', (event) => {
    root.classList.toggle('gc-touch-input', event.pointerType === 'touch');
  }, {passive: true});
  document.addEventListener('keydown', (event) => {
    if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      root.classList.remove('gc-touch-input');
    }
  });
  const readingSelector = '.feature-title-link,.path-card,.recent-item:not(.is-latest),.story-list article,.hub-grid>a,.explainer-grid>a,.territory-grid>a,.article-thread a,.route-links a,.connection-map a,.thread-grid a,.rabbit-list a,.site-footer>div>a';
  const seen = new WeakSet();
  let observer = null;
  let feedObserver = null;
  const registerReadingElements = () => {
    document.querySelectorAll(readingSelector).forEach((element) => {
      if (!seen.has(element)) observer?.observe(element);
    });
  };
  const syncMotion = () => {
    observer?.disconnect();
    feedObserver?.disconnect();
    observer = null;
    feedObserver = null;
    document.querySelectorAll('.gc-reading-highlight').forEach((element) => element.classList.remove('gc-reading-highlight'));
    if (!touch.matches || reduced.matches || !('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver((entries) => {
      if (!observer || !touch.matches || reduced.matches) return;
      entries.forEach(({target, isIntersecting, intersectionRatio}) => {
        if (!isIntersecting || intersectionRatio < 0.3 || seen.has(target)) return;
        seen.add(target);
        observer.unobserve(target);
        if (target.matches('.feature-title-link')) {
          target.classList.add('gc-mobile-underlined');
        } else {
          target.classList.add('gc-reading-highlight');
          window.setTimeout(() => target.classList.remove('gc-reading-highlight'), 1600);
        }
      });
    }, {threshold: 0.3});
    registerReadingElements();
    const feed = document.querySelector('[data-recent-list]');
    if (feed && 'MutationObserver' in window) {
      feedObserver = new MutationObserver((records) => {
        records.forEach((record) => record.removedNodes.forEach((node) => {
          if (node.nodeType === 1) observer?.unobserve(node);
        }));
        registerReadingElements();
      });
      feedObserver.observe(feed, {childList:true});
    }
  };
  touch.addEventListener('change', () => {
    root.classList.toggle('gc-touch-input', touch.matches);
    syncMotion();
  });
  reduced.addEventListener('change', syncMotion);
  syncMotion();
})();

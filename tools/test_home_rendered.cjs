#!/usr/bin/env node
'use strict';

/**
 * End-to-end homepage publication gate.
 *
 * Unlike checking index.html alone, this loads all scripts and fetches in
 * an actual Chromium browser, then verifies the rendered DOM. The regression
 * that duplicated "Lo último" lived in script-core.js and passed HTML tests.
 *
 * Usage: node tools/test_home_rendered.cjs http://127.0.0.1:8765/
 * Requires playwright, available through NODE_PATH in GitHub Actions.
 */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://127.0.0.1:8765/';
const normalize = (href) => {
  const x = new URL(href, url);
  return x.pathname.replace(/^\/|\/$/g, '');
};

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    assert.equal(response.status(), 200, 'Homepage HTTP status');
    await page.waitForTimeout(1250); // catch deferred and chained JS injections

    const result = await page.evaluate(async () => {
      const byId = document.querySelectorAll('#lo-ultimo');
      const latestTitle = [...document.querySelectorAll('h1,h2,h3,h4')]
        .filter((e) => e.textContent.trim().toUpperCase().replace(/\.$/, '') === 'LO ÚLTIMO');
      const sections = [...document.querySelectorAll('section')];
      const canonical = document.querySelector('#lo-ultimo[data-editorial="latest-general"]');
      const li = [...document.querySelectorAll('#latest-general-list > .editorial-recent-item')];
      const paths = li.map((e) => new URL(e.querySelector('a').href, location.origin).pathname.replace(/^\/|\/$/g, ''));
      const companyLinks = [...document.querySelectorAll('#analisis-empresas .feature-card a')];
      const request = await fetch('/analisis-de-empresas/');
      if (!request.ok) throw new Error('Company catalogue returned HTTP ' + request.status);
      const companyPage = new DOMParser().parseFromString(await request.text(), 'text/html');
      const companies = new Set([...companyPage.querySelectorAll('#company-analysis-grid > a[href]')]
        .map((a) => new URL(a.href, location.origin).pathname.replace(/^\/|\/$/g, '')));
      return {
        allHeadings: latestTitle.length,
        latestSection: byId.length,
        latestGeneral: sections.filter((e) => e.dataset.editorial === 'latest-general').length,
        legacyRecent: document.querySelectorAll('.recent-feed,[data-recent-feed],#recent-feed-title').length,
        latestItems: li.length,
        uniquePaths: new Set(paths).size,
        containsCompany: paths.filter((p) => companies.has(p)),
        mainHero: !!document.querySelector('main > .hero.editorial-carousel'),
        curated: sections.filter((e) => e.dataset.editorial === 'curated').length,
        companyModule: sections.filter((e) => e.dataset.editorial === 'company-analysis').length,
        companyFeatured: companyLinks.length > 0,
        latestPaths: paths,
        scriptVersion: document.querySelector('script[src*="script.js"]')?.getAttribute('src'),
      };
    });

    assert.equal(result.allHeadings, 1, 'Rendered page has duplicate LO ÚLTIMO heading');
    assert.equal(result.latestSection, 1, 'Rendered page has duplicate #lo-ultimo section');
    assert.equal(result.latestGeneral, 1, 'Rendered page has duplicate latest-general section');
    assert.equal(result.legacyRecent, 0, 'Legacy JavaScript generated a second recent-feed');
    assert.equal(result.latestItems, 5, 'Latest feed must show five general articles');
    assert.equal(result.uniquePaths, 5, 'Latest feed repeats an article');
    assert.deepEqual(result.containsCompany, [], 'Company analyses leaked into latest feed');
    assert.equal(result.mainHero, true, 'Permanent editorial hero missing');
    assert.equal(result.curated, 1, 'Curated module missing or duplicated');
    assert.equal(result.companyModule, 1, 'Company analysis module missing or duplicated');
    assert.equal(result.companyFeatured, true, 'Company hero missing');

    console.log('PASS rendered Chromium homepage (scripts executed):', JSON.stringify(result, null, 2));
    await page.close();
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error('FAIL rendered homepage:', error);
  process.exitCode = 1;
});

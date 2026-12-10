import { renderLayout } from '../../src/renderLayout';
import { ASSET_VERSIONS } from '../../src/generated/asset-versions';

const BASE_STYLESHEET_ORDER = [
  '/css/calendar.css',
  '/css/progress.css',
  '/css/goals.css',
  '/css/profile.css',
  '/css/palantir.css',
  '/css/main.css',
  '/css/drawer.css',
  '/css/badge-award.css',
];

const BANNER_STYLESHEET = '/css/year-in-review.css';

const versioned = (path: string): string =>
  `${path}?v=${ASSET_VERSIONS[path]}`;

const baseConfig = {
  title: 'Test',
  description: 'Test page',
  headerContent: '<h1>Header</h1>',
  mainContent: '<p>Main</p>',
};

function stylesheetHrefs(html: string): string[] {
  return [...html.matchAll(/<link[^>]*href="([^"]+\.css[^"]*)"[^>]*rel="stylesheet"/g)]
    .map((match) => match[1]);
}

describe('renderLayout asset resolution', () => {
  it('versions stylesheets, scripts, icons, manifest, and the islands bundle', () => {
    const html = renderLayout({
      ...baseConfig,
      stylesheets: ['/css/events.css'],
      scripts: ['/js/calendar.js'],
    });

    expect(html).toContain(`href="${versioned('/manifest.json')}"`);
    expect(html).toContain(`href="${versioned('/icons/icon.svg')}"`);
    expect(html).toContain(`href="${versioned('/icons/icon-192x192.png')}"`);
    expect(html).toContain(`href="${versioned('/css/main.css')}"`);
    expect(html).toContain(`href="${versioned('/js/client/islands.css')}"`);
    expect(html).toContain(`src="${versioned('/js/client/islands.js')}"`);
    expect(html).toContain(`src="${versioned('/js/calendar.js')}"`);
    expect(html).toContain(`src="${versioned('/js/main.js')}"`);
  });

  it('emits the base stylesheet cascade before page-specific stylesheets', () => {
    const html = renderLayout({
      ...baseConfig,
      stylesheets: ['/css/events.css', '/css/map.css'],
    });

    expect(stylesheetHrefs(html)).toEqual([
      ...BASE_STYLESHEET_ORDER.map(versioned),
      versioned(BANNER_STYLESHEET),
      versioned('/css/events.css'),
      versioned('/css/map.css'),
    ]);
  });

  it('omits main.js on public pages', () => {
    const html = renderLayout({ ...baseConfig, publicPage: true });

    expect(html).not.toContain('/js/main.js');
    expect(html).toContain(`src="${versioned('/js/client/islands.js')}"`);
  });
});

describe('renderLayout minimal shell', () => {
  it('mounts the seasonal banner and its stylesheet on every non-minimal page', () => {
    const html = renderLayout(baseConfig);

    expect(html).toContain('data-island="YearInReviewBannerIsland"');
    expect(html).toContain(`href="${versioned(BANNER_STYLESHEET)}"`);
    // One mount, immediately after the header and before the page body.
    expect(html.split('data-island="YearInReviewBannerIsland"')).toHaveLength(2);
    expect(html.indexOf('data-island="YearInReviewBannerIsland"'))
      .toBeGreaterThan(html.indexOf('</header>'));
    expect(html.indexOf('data-island="YearInReviewBannerIsland"'))
      .toBeLessThan(html.indexOf('<main'));
  });

  it('keeps the global header, drawer, banners and main.js by default', () => {
    const html = renderLayout(baseConfig);

    expect(html).toContain('<header');
    expect(html).toContain('<h1>Header</h1>');
    expect(html).toContain('data-island="DrawerIsland"');
    expect(html).toContain('data-island="BadgeAwardModal"');
    expect(html).toContain('data-island="PwaInstallBanner"');
    expect(html).toContain('data-island="PushNudgeBanner"');
    expect(html).toContain(`src="${versioned('/js/main.js')}"`);
  });

  it('omits the global header, drawer and banners while keeping the app shell', () => {
    const html = renderLayout({
      ...baseConfig,
      minimal: true,
      stylesheets: [BANNER_STYLESHEET],
    });

    expect(html).toContain('<p>Main</p>');
    expect(html).toContain(`href="${versioned('/css/main.css')}"`);
    expect(html).toContain(`href="${versioned(BANNER_STYLESHEET)}"`);
    expect(html).toContain(`href="${versioned('/js/client/islands.css')}"`);
    expect(html).toContain(`src="${versioned('/js/client/islands.js')}"`);
    expect(html).toContain(`src="${versioned('/js/main.js')}"`);

    expect(html).not.toContain('<header');
    expect(html).not.toContain('<h1>Header</h1>');
    expect(html).not.toContain('data-island="DrawerIsland"');
    expect(html).not.toContain('data-island="YearInReviewBannerIsland"');
    expect(html).not.toContain('data-island="BadgeAwardModal"');
    expect(html).not.toContain('data-island="PwaInstallBanner"');
    expect(html).not.toContain('data-island="PushNudgeBanner"');
  });
});

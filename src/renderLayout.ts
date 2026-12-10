import { assetUrl } from './asset-url';

/**
 * Base stylesheets, in cascade order. The five domain sheets used to be
 * `@import`ed by main.css; linking them explicitly lets each file be versioned
 * independently while keeping main.css's own rules last in the base set.
 */
const BASE_STYLESHEETS = [
    assetUrl('/css/calendar.css'),
    assetUrl('/css/progress.css'),
    assetUrl('/css/goals.css'),
    assetUrl('/css/profile.css'),
    assetUrl('/css/palantir.css'),
    assetUrl('/css/main.css'),
    assetUrl('/css/drawer.css'),
    assetUrl('/css/badge-award.css'),
];

export interface PageConfig {
    title: string;
    description: string;
    /** Additional CSS <link> tags (just the href values) */
    stylesheets?: string[];
    /** Additional inline <style> content */
    inlineStyles?: string;
    /** CSS class(es) for <body> */
    bodyClass?: string;
    /** Full HTML for <header> content (inside the header tag) */
    headerContent?: string;
    /** CSS class for <header> tag */
    headerClass?: string;
    /** Full HTML for <main> content (inside the main tag) */
    mainContent: string;
    /** CSS class for <main> tag */
    mainClass?: string;
    /** Additional <script> tags to load before main.js */
    scripts?: string[];
    /** If true, skip main.js (for public pages that don't require auth) */
    publicPage?: boolean;
    /**
     * If true, omit the global header/drawer, the seasonal Red Book banner, and
     * the global banner/modals (badge award, PWA install, push nudge) for a
     * full-screen page. The stylesheets, islands bundle, and main.js are still
     * loaded.
     */
    minimal?: boolean;
}

export function renderLayout(config: PageConfig): string {
    const stylesheets = [
        ...BASE_STYLESHEETS,
        // The site-wide seasonal banner needs its stylesheet on every non-minimal
        // page; minimal pages (the experience) add it themselves.
        ...(config.minimal ? [] : [assetUrl('/css/year-in-review.css')]),
        ...(config.stylesheets ?? []).map(assetUrl),
    ];
    const stylesheetLinks = stylesheets
        .map(href => `        <link href="${href}" rel="stylesheet" />`)
        .join('\n');

    const extraScripts = (config.scripts ?? [])
        .map(assetUrl)
        .map(src => `      <script src="${src}"></script>`)
        .join('\n');

    const bodyClass = config.bodyClass ? ` class="${config.bodyClass}"` : '';
    const headerClass = config.headerClass ? ` class="${config.headerClass}"` : '';
    const mainClass = config.mainClass ? ` class="${config.mainClass}"` : '';

    const inlineStyleBlock = config.inlineStyles
        ? `
        <style>
${config.inlineStyles}
        </style>
`
        : '';

    const headerBlock = config.minimal
        ? ''
        : `
      <header${headerClass}>
        <div class="header-controls">
          <div data-island="DrawerIsland"></div>
        </div>
        ${config.headerContent ?? ''}
      </header>`;

    const seasonalBannerBlock = config.minimal
        ? ''
        : `
      <!-- Seasonal Red Book banner (every non-minimal page, handled by Preact island) -->
      <div data-island="YearInReviewBannerIsland"></div>`;

    const globalMountsBlock = config.minimal
        ? ''
        : `
      <!-- Badge award modal (global, handled by Preact island) -->
      <div data-island="BadgeAwardModal"></div>
      <!-- PWA Install Banner (mobile only, handled by Preact island) -->
      <div data-island="PwaInstallBanner"></div>
      <!-- Push Notification Nudge (installed PWA only, handled by Preact island) -->
      <div data-island="PushNudgeBanner"></div>`;

    return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${config.title}</title>
        
        <!-- PWA Meta Tags -->
        <meta name="description" content="${config.description}" />
        <meta name="theme-color" content="#0f3460" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Walk to Mordor" />
        
        <!-- Web App Manifest -->
        <link rel="manifest" href="${assetUrl('/manifest.json')}" />
        
        <!-- Favicon and App Icons -->
        <link rel="icon" type="image/svg+xml" href="${assetUrl('/icons/icon.svg')}" />
        <link rel="apple-touch-icon" href="${assetUrl('/icons/icon-192x192.png')}" />
        
        <!-- Stylesheets -->
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" crossorigin="anonymous" />
${stylesheetLinks}
        ${inlineStyleBlock}
        <!-- Service Worker Registration -->
        <script>
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
              navigator.serviceWorker.register('/sw.js')
                .then((registration) => {
                  console.log('SW registered: ', registration);
                })
                .catch((registrationError) => {
                  console.log('SW registration failed: ', registrationError);
                });
            });
          }
        </script>
      </head>
      <body${bodyClass}>${headerBlock}${seasonalBannerBlock}
      <main${mainClass}>
        ${config.mainContent}
      </main>
      
      <!-- Preact Islands - Load before vanilla JS that depends on it -->
      <link rel="stylesheet" href="${assetUrl('/js/client/islands.css')}">
      <script type="module" src="${assetUrl('/js/client/islands.js')}"></script>
      
      <!-- Scripts -->
${extraScripts}
${config.publicPage ? '' : `      <script src="${assetUrl('/js/main.js')}"></script>`}${globalMountsBlock}
      </body>
    </html>
`;
}

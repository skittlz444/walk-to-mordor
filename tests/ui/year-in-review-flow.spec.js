// @ts-check
/**
 * Full-flow, accessibility, structure and visual-parity coverage for the
 * Red Book. The share-poster spec (`year-in-review.spec.js`) covers the five
 * poster images; this spec covers the real navigation path plus axe scans.
 *
 * Data-dependent cards use the deterministic fixture from
 * `helpers/yearInReview.js`: a fresh local D1 user has no community aggregate,
 * journal history, or curated verse, so the optional cards cannot all render
 * from seeded walks. The /journey banner and /stats entry are real pages.
 */
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect, navigateAuthenticated } = require('./helpers/common');
const {
  POSTER_DIR,
  FIXTURE,
  makeFixture,
  installTestHooks,
  routeYearInReview,
  openStory,
  activeSlide,
  activeLabel,
  goToStoryPage,
} = require('./helpers/yearInReview');

test.use({ serviceWorkers: 'block' });

// The banner and the experience resolve the same seasonal year: December
// points at the ending year, January at the completed previous year.
const NOW = new Date();
const YEAR = NOW.getUTCMonth() === 0 ? NOW.getUTCFullYear() - 1 : NOW.getUTCFullYear();
const STORY_URL = `/year-in-review?year=${YEAR}`;
const SUMMARY_URL = `/year-in-review/summary?year=${YEAR}`;

/**
 * Touch capability comes from the project's `use` options, not its name:
 * `Mobile Firefox` runs `devices['Desktop Firefox']`, which has no touch, so
 * `.tap()` and `TouchEvent` are unavailable there. Gate on the real capability.
 */
function hasTouchInput() {
  return test.info().project.use?.hasTouch === true;
}

function seriousOrCritical(results) {
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
}

async function focused(page) {
  return await page.evaluate(() => {
    const element = document.activeElement;
    return {
      tag: element?.tagName ?? '',
      label: (element?.getAttribute?.('aria-label') || element?.textContent || '').trim(),
      className: String(element?.className ?? ''),
    };
  });
}

async function pageText(page) {
  return (await page.locator('body').innerText()).toLowerCase();
}

async function expectNoAsOf(page) {
  expect(await pageText(page)).not.toContain('as of');
}

async function expectStoryCount(page, count) {
  await expect(page.locator('.yir-progress-dot')).toHaveCount(count);
}

async function focusStage(page) {
  await page.locator('.yir-stage').focus();
}

test.describe('year-in-review full flow', () => {
  test('journey banner, story navigation, summary return, and share download', async ({ page, authToken }) => {
    test.setTimeout(120000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    await installTestHooks(page);
    await routeYearInReview(page, FIXTURE);

    // ── Seasonal banner on the real /journey page ──
    // The banner is deliberately seasonal; the island's out-of-season branch
    // has deterministic unit coverage, so outside Dec–Jan this flow opens the
    // story directly instead of simulating a season the product would not show.
    await navigateAuthenticated(page, authToken, '/journey');
    const inSeason = await page.evaluate(
      () => [11, 0].includes(new Date().getUTCMonth()),
    );
    if (inSeason) {
      const banner = page.locator('.yir-banner');
      await expect(banner).toBeVisible({ timeout: 15000 });
      await expect(banner).toContainText(`Your ${YEAR} chapter is ready.`);
      await banner.getByRole('link', { name: `Open full screen: your ${YEAR} Red Book` }).click();
      await expect(page).toHaveURL(new RegExp(`${STORY_URL.replace('?', '\\?')}$`));
    } else {
      await page.goto(STORY_URL);
    }

    // ── Title card and progress semantics ──
    await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });
    await expectNoAsOf(page);
    await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText('Opening');
    await expect(page.locator('.yir-progress-dot--active')).toHaveCount(0);
    await expectStoryCount(page, 12);
    await expect(page.locator('.yir-stage')).toBeFocused({ timeout: 5000 });

    // ── Keyboard navigation ──
    await focusStage(page);
    await page.keyboard.press('ArrowRight');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', `1 of 12: Where the Road Began`);
    await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText('1 of 12');
    await expect(page.locator('.yir-progress-dot--active')).toHaveCount(1);

    await page.keyboard.press('ArrowLeft');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', 'Opening: The Red Book');
    await expect(page.locator('.yir-progress-dot--active')).toHaveCount(0);

    // ── Pointer / tap advances the card ──
    const activeCard = page.locator('.yir-slide--active .yir-card');
    if (hasTouchInput()) {
      await activeCard.tap({ position: { x: 24, y: 220 } });
    } else {
      await activeCard.click({ position: { x: 24, y: 220 } });
    }
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '1 of 12: Where the Road Began');
    if (hasTouchInput()) {
      await activeCard.tap({ position: { x: 24, y: 220 } });
    } else {
      await activeCard.click({ position: { x: 24, y: 220 } });
    }
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '2 of 12: The Road');

    // ── Home/End bounds and wrap-free edges ──
    await focusStage(page);
    await page.keyboard.press('End');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '12 of 12: The Road Ahead');
    await page.keyboard.press('ArrowRight');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '12 of 12: The Road Ahead');
    await page.keyboard.press('ArrowLeft');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '11 of 12: The Year, Bound');
    await page.keyboard.press('Home');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', 'Opening: The Red Book');

    // ── The Year, Bound is the last card before Road Ahead ──
    await goToStoryPage(page, 'The Year, Bound');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '11 of 12: The Year, Bound');
    await expect(page.locator('.yir-slide--active .yir-summary-title')).toHaveText('The Year, Bound');
    await expect(page.locator('.yir-slide--active .yir-summary-metric')).toHaveCount(6);
    await expectNoAsOf(page);

    // ── Share download from the summary card (real download event) ──
    // The poster is a raster of the card DOM, so the copy is asserted on the
    // card itself and the download is checked as a real 9:16 PNG.
    const summaryCardText = await page.locator('.yir-slide--active .yir-card').innerText();
    expect(summaryCardText).toContain('The Year, Bound');
    expect(summaryCardText).toContain('1,204.6');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.getByRole('button', { name: 'Share The Year, Bound' }).click(),
    ]);
    const sharePath = path.join(POSTER_DIR, 'flow-summary.png');
    await download.saveAs(sharePath);
    const shareMeta = await sharp(sharePath).metadata();
    expect(shareMeta.width).toBe(1080);
    expect(shareMeta.height).toBe(1920);
    expect(fs.existsSync(sharePath)).toBe(true);
    await expect(page.locator('.yir-share-status')).toContainText('Saved to your device.');

    // ── The summary deep link opens the same story at the same card ──
    await navigateAuthenticated(page, authToken, SUMMARY_URL);
    await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '11 of 12: The Year, Bound');
    await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText('11 of 12');
    await expect(page.locator('.yir-stage')).toBeFocused({ timeout: 5000 });
  });

  test('unauthenticated visitor is redirected to login before the story', async ({ page }) => {
    await page.goto('/year-in-review');
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
    await expect(page.locator('.yir-stage')).toHaveCount(0);
  });

  test('non-admin Stats area links to the experience and opens it', async ({ page, authToken }) => {
    await installTestHooks(page);
    await routeYearInReview(page, FIXTURE);

    await navigateAuthenticated(page, authToken, '/stats');
    const entry = page.getByTestId('year-in-review-link');
    await expect(entry).toBeVisible({ timeout: 15000 });
    await expect(entry).toHaveAttribute('href', '/year-in-review');
    await entry.click();

    await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });
    await expectNoAsOf(page);
  });

  test('mobile swipe advances and retreats without hijacking vertical scroll', async ({ page, authToken }) => {
    test.skip(
      !hasTouchInput(),
      `project "${test.info().project.name}" has no touch support (hasTouch), so touch gestures cannot be exercised`,
    );

    await openStory(page, authToken);

    async function swipe(deltaX, deltaY) {
      await page.evaluate(({ dx, dy }) => {
        const target = document.querySelector('.yir-slide--active');
        if (!target) throw new Error('no active slide');
        const point = (x, y) => new Touch({
          identifier: 1,
          target,
          clientX: x,
          clientY: y,
        });
        target.dispatchEvent(new TouchEvent('touchstart', {
          bubbles: true,
          cancelable: true,
          touches: [point(240, 420)],
          changedTouches: [point(240, 420)],
        }));
        target.dispatchEvent(new TouchEvent('touchend', {
          bubbles: true,
          cancelable: true,
          touches: [],
          changedTouches: [point(240 + dx, 420 + dy)],
        }));
      }, { dx: deltaX, dy: deltaY });
      await page.waitForTimeout(60);
    }

    await swipe(-140, 6);
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '1 of 12: Where the Road Began');
    await swipe(140, 6);
    await expect(activeSlide(page)).toHaveAttribute('aria-label', 'Opening: The Red Book');

    // A mostly vertical drag is a scroll, not a card change.
    await swipe(-20, 160);
    await expect(activeSlide(page)).toHaveAttribute('aria-label', 'Opening: The Red Book');
  });
});

test.describe('year-in-review accessibility', () => {
  test('story, summary, and journey banner have no serious or critical axe violations', async ({ page, authToken }) => {
    test.setTimeout(120000);
    await openStory(page, authToken);

    const storyScan = await new AxeBuilder({ page }).include('.yir-stage').analyze();
    expect(seriousOrCritical(storyScan)).toEqual([]);

    // Keyboard order: Exit first (the separate Summary link is gone), then the
    // active card's share control.
    await page.locator('.yir-stage').focus();
    await page.keyboard.press('Tab');
    expect((await focused(page)).label).toBe('Exit');
    await page.keyboard.press('Tab');
    expect((await focused(page)).label).toBe('Share The Red Book');

    // The summary card keeps stage focus and the same carousel contract.
    await goToStoryPage(page, 'The Year, Bound');
    await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });
    await page.locator('.yir-stage').focus();

    const summaryScan = await new AxeBuilder({ page }).include('.yir-stage').analyze();
    expect(seriousOrCritical(summaryScan)).toEqual([]);

    await page.keyboard.press('Tab');
    expect((await focused(page)).label).toBe('Exit');
    await page.keyboard.press('Tab');
    expect((await focused(page)).label).toBe('Share The Year, Bound');

    // Seasonal banner on the real /journey page. Outside Dec–Jan the banner is
    // deliberately absent, so only scan it when the season would show it.
    await navigateAuthenticated(page, authToken, '/journey');
    const inSeason = await page.evaluate(
      () => [11, 0].includes(new Date().getUTCMonth()),
    );
    if (inSeason) {
      const banner = page.locator('.yir-banner');
      await expect(banner).toBeVisible({ timeout: 15000 });
      const bannerScan = await new AxeBuilder({ page }).include('.yir--inline').analyze();
      expect(seriousOrCritical(bannerScan)).toEqual([]);
    } else {
      await expect(page.locator('.yir-banner')).toHaveCount(0);
    }
  });

  test('reduced motion disables card and route animation', async ({ page, authToken }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStory(page, authToken);

    const preference = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    expect(preference).toBe(true);

    const duration = await page.locator('.yir-slide--active').evaluate((element) => {
      return getComputedStyle(element).animationDuration;
    });
    expect(parseFloat(duration)).toBeLessThan(0.05);

    await goToStoryPage(page, 'The Road');
    expect(await activeLabel(page)).toContain('The Road');
    await expect(page.locator('.yir-route-map svg')).toBeVisible();
    await expect(page.locator('polyline.yir-route-line')).toHaveCount(1);
  });
});

test.describe('year-in-review content structure', () => {
  test('no "as of" copy, no active dot on the title, story starts at 1 of N', async ({ page, authToken }) => {
    await openStory(page, authToken);

    await expectNoAsOf(page);
    await expect(page.locator('.yir-progress-dot--active')).toHaveCount(0);
    await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText('Opening');

    await page.locator('.yir-stage').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText('1 of 12');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '1 of 12: Where the Road Began');
    await expect(page.locator('.yir-stage .yir-visually-hidden[aria-live="polite"]'))
      .toContainText('Current page 1 of 12: Where the Road Began');

    // The title card is not a story card: twelve dots, none active on the cover.
    await expectStoryCount(page, 12);
  });

  test('progress count follows the rendered conditional cards', async ({ page, authToken }) => {
    let current = makeFixture();
    await installTestHooks(page);
    await page.route('**/api/year-in-review*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(current),
      });
    });
    await navigateAuthenticated(page, authToken, STORY_URL);
    await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });

    const cases = [
      {
        name: 'all optional cards',
        fixture: makeFixture(),
        count: 12,
        last: 'The Road Ahead',
      },
      {
        name: 'community dormant',
        fixture: makeFixture((data) => { data.community = null; }),
        count: 11,
        last: 'The Road Ahead',
      },
      {
        name: 'one optional card (community)',
        fixture: makeFixture((data) => {
          data.treasures.milestones.items = [];
          data.treasures.badges = { total: 0, items: [] };
          data.fellowships = [];
          data.words = null;
          data.song = null;
        }),
        count: 8,
        last: 'The Road Ahead',
      },
      {
        name: 'no optional cards',
        fixture: makeFixture((data) => {
          data.treasures.milestones.items = [];
          data.treasures.badges = { total: 0, items: [] };
          data.fellowships = [];
          data.words = null;
          data.song = null;
          data.community = null;
        }),
        count: 7,
        last: 'The Road Ahead',
      },
    ];

    for (const testCase of cases) {
      current = testCase.fixture;
      await page.reload();
      await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });
      await expectStoryCount(page, testCase.count);
      await page.locator('.yir-stage').focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText(`1 of ${testCase.count}`);
      await expect(activeSlide(page)).toHaveAttribute(
        'aria-label',
        `1 of ${testCase.count}: Where the Road Began`,
      );
      await goToStoryPage(page, testCase.last);
      await expect(page.locator('.yir-stage .yir-topline .yir-progress')).toHaveText(`${testCase.count} of ${testCase.count}`);
    }
  });
});

test.describe('year-in-review visual parity screenshots', () => {
  test('captures every card and the summary at 390 and 1440', async ({ page, authToken }) => {
    test.skip(test.info().project.name !== 'chromium', 'screenshots are captured once on desktop Chromium');
    test.setTimeout(240000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    const viewports = [
      { label: '390', width: 390, height: 844 },
      { label: '1440', width: 1440, height: 900 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openStory(page, authToken);
      await page.evaluate(() => document.fonts.ready);

      const shots = [
        { name: 'title', title: 'Opening' },
        { name: 'where-began', title: 'Where the Road Began' },
        { name: 'road', title: 'The Road' },
        { name: 'shape', title: 'The Shape' },
        { name: 'rhythm', title: 'Rhythm' },
        { name: 'year-in-art', title: 'The Year in Art' },
        { name: 'treasures', title: 'Treasures' },
        { name: 'fellowship', title: 'Fellowship' },
        { name: 'words', title: 'Words' },
        { name: 'song', title: 'A Song for the Road' },
        { name: 'community', title: 'Community' },
        { name: 'summary', title: 'The Year, Bound' },
        { name: 'road-ahead', title: 'The Road Ahead' },
      ];

      await expect(page.locator('.yir-card--dark')).toHaveCount(0);

      for (const shot of shots) {
        if (shot.title !== 'Opening') await goToStoryPage(page, shot.title);
        // Let the 240 ms card transition and 280 ms page-in animation settle.
        await page.waitForTimeout(350);
        const file = path.join(POSTER_DIR, `round4-${shot.name}-${viewport.label}.png`);
        await page.screenshot({ path: file });
        const metadata = await sharp(file).metadata();
        expect(metadata.width).toBe(viewport.width);
        expect(metadata.height).toBe(viewport.height);

        const layout = await page.locator('.yir-slide--active .yir-card').evaluate((element) => ({
          classes: element.className,
          radius: getComputedStyle(element).borderRadius,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        }));
        expect(layout.classes, `${viewport.label}px ${shot.name} is not parchment`)
          .toContain('yir-card--parchment');
        expect(layout.radius, `${viewport.label}px ${shot.name} is rounded`).toBe('0px');
        expect(layout.scrollWidth, `${viewport.label}px ${shot.name} overflows horizontally`)
          .toBeLessThanOrEqual(layout.clientWidth + 1);

        if (shot.name === 'rhythm') {
          const labels = await page.locator('.yir-slide--active .yir-stat-label').allTextContents();
          expect(labels).toEqual(['Best streak', 'Average day · km', 'Longest day · km', 'Active months']);
          await expect(page.locator('.yir-slide--active .yir-card')).not.toContainText('First step');
          await expect(page.locator('.yir-slide--active .yir-card')).not.toContainText('Last step');
          // The merged longest-day block fills the lower half of the card.
          await expect(page.locator('.yir-slide--active .yir-rhythm-day')).toBeVisible();
          await expect(page.locator('.yir-slide--active .yir-rhythm-day-km')).toContainText('32.4');
          await expect(page.locator('.yir-slide--active .yir-rhythm-day-title'))
            .toHaveText('Cerin Amroth, Lórien');
          await expect(page.locator('.yir-slide--active .yir-art--strip')).toBeVisible();
          const artHeight = await page.locator('.yir-slide--active .yir-art--strip')
            .evaluate((element) => element.getBoundingClientRect().height);
          expect(artHeight, `${viewport.label}px rhythm art strip collapsed`).toBeGreaterThanOrEqual(120);
          expect(layout.scrollHeight, `${viewport.label}px rhythm card overflows`)
            .toBeLessThanOrEqual(layout.clientHeight + 1);
        }

        if (shot.name === 'road-ahead') {
          await expect(page.locator('.yir-slide--active .yir-km-label')).toHaveText('km until the next rest');
        }

        if (shot.name === 'summary') {
          await expect(page.locator('.yir-slide--active .yir-summary-title')).toHaveText('The Year, Bound');
          await expect(page.locator('.yir-slide--active .yir-summary-metric')).toHaveCount(6);
          await expect(page.locator('.yir-slide--active .yir-summary-badges .yir-badge')).toHaveCount(6);
          const badgeGrid = await page.evaluate(() => {
            const row = document.querySelector('.yir-slide--active .yir-summary-badges .yir-badge-row');
            if (!row) throw new Error('summary badge row not found');
            const tops = new Set(
              Array.from(row.querySelectorAll('.yir-badge'))
                .map((badge) => Math.round(badge.getBoundingClientRect().top)),
            );
            return { columns: getComputedStyle(row).gridTemplateColumns.split(' ').length, rows: tops.size };
          });
          expect(badgeGrid.columns).toBe(3);
          expect(badgeGrid.rows).toBe(2);
          expect(layout.scrollHeight, `${viewport.label}px summary card needs scrolling`)
            .toBeLessThanOrEqual(layout.clientHeight + 1);
        }

        if (shot.name === 'treasures') {
          await expect(page.locator('.yir-slide--active .yir-badge')).toHaveCount(6);
          const badgeGrid = await page.evaluate(() => {
            const row = document.querySelector('.yir-slide--active .yir-badge-row');
            if (!row) throw new Error('treasures badge row not found');
            const tops = new Set(
              Array.from(row.querySelectorAll('.yir-badge'))
                .map((badge) => Math.round(badge.getBoundingClientRect().top)),
            );
            return { columns: getComputedStyle(row).gridTemplateColumns.split(' ').length, rows: tops.size };
          });
          expect(badgeGrid.columns).toBe(3);
          expect(badgeGrid.rows).toBe(2);
          expect(layout.scrollHeight, `${viewport.label}px treasures card overflows`)
            .toBeLessThanOrEqual(layout.clientHeight + 1);
        }
      }
    }
  });

  test('captures the merged Rhythm card and the site-wide banner at 390 and 1440', async ({ page, authToken }) => {
    test.skip(test.info().project.name !== 'chromium', 'round-7 screenshots are captured once on desktop Chromium');
    test.setTimeout(180000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    const inSeason = [11, 0].includes(new Date().getUTCMonth());
    const viewports = [
      { label: '390', width: 390, height: 844 },
      { label: '1440', width: 1440, height: 900 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      // ── Rhythm fills both halves with the longest-day block ──
      await openStory(page, authToken);
      await page.evaluate(() => document.fonts.ready);
      await goToStoryPage(page, 'Rhythm');
      await page.waitForTimeout(350);
      const rhythmFile = path.join(POSTER_DIR, `round7-rhythm-${viewport.label}.png`);
      await page.screenshot({ path: rhythmFile });
      const rhythmMeta = await sharp(rhythmFile).metadata();
      expect(rhythmMeta.width).toBe(viewport.width);
      expect(rhythmMeta.height).toBe(viewport.height);

      const rhythm = await page.locator('.yir-slide--active .yir-card').evaluate((card) => {
        const art = card.querySelector('.yir-art--strip');
        const day = card.querySelector('.yir-rhythm-day');
        return {
          scrollHeight: card.scrollHeight,
          clientHeight: card.clientHeight,
          artHeight: art?.getBoundingClientRect().height ?? 0,
          dayHeight: day?.getBoundingClientRect().height ?? 0,
        };
      });
      expect(rhythm.scrollHeight, `${viewport.label}px Rhythm card overflows`)
        .toBeLessThanOrEqual(rhythm.clientHeight + 1);
      expect(rhythm.artHeight, `${viewport.label}px Rhythm art strip is too small`).toBeGreaterThanOrEqual(120);
      expect(rhythm.dayHeight, `${viewport.label}px Rhythm lower half is empty`).toBeGreaterThan(150);

      // ── The banner is site-wide on a non-journey renderLayout page ──
      await navigateAuthenticated(page, authToken, '/stats');
      await expect(page.getByTestId('year-in-review-link')).toBeVisible({ timeout: 15000 });
      if (inSeason) {
        await expect(page.locator('.yir-banner')).toBeVisible({ timeout: 15000 });
        await expect(page.locator('.yir-banner-cta')).toHaveText('Open full screen');
        const bannerFile = path.join(POSTER_DIR, `round7-banner-stats-${viewport.label}.png`);
        await page.screenshot({ path: bannerFile });
        const bannerMeta = await sharp(bannerFile).metadata();
        expect(bannerMeta.width).toBe(viewport.width);
        expect(bannerMeta.height).toBe(viewport.height);
      } else {
        await expect(page.locator('.yir-banner')).toHaveCount(0);
      }

      // ── Never mounted on the minimal experience pages ──
      await navigateAuthenticated(page, authToken, STORY_URL);
      await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });
      await expect(page.locator('[data-island="YearInReviewBannerIsland"]')).toHaveCount(0);
      await expect(page.locator('.yir-banner')).toHaveCount(0);

      await navigateAuthenticated(page, authToken, SUMMARY_URL);
      await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });
      await expect(page.locator('[data-island="YearInReviewBannerIsland"]')).toHaveCount(0);
      await expect(page.locator('.yir-banner')).toHaveCount(0);

      // ── Exactly one mount on /journey, not one per renderer ──
      await navigateAuthenticated(page, authToken, '/journey');
      await expect(page.locator('[data-island="YearInReviewBannerIsland"]')).toHaveCount(1);
      await expect(page.locator('.yir-banner')).toHaveCount(inSeason ? 1 : 0);
    }
  });
});

/**
 * Round-8 owner review: long quotes must shrink to fit, paintings open full
 * screen, and the poster drops the "Return to the journey" action.
 */
const LONG_EXCERPT = [
  'The snow on Caradhras was not the worst of it — the mountain itself seemed to be listening.',
  'We climbed before dawn with the wind at our backs, and every step we took the drifts grew deeper.',
  'By noon the path had vanished beneath us and the company could only follow the sound of the horn.',
  'We turned back at last, humbled by a road that would not be walked, and made camp beneath the wall.',
  'That night the fire would not catch and the watch passed slowly, one pair of eyes to the dark.',
  'In the morning the pass was white and silent again, as if no one had ever tried to cross it.',
  'Gandalf said little, but I saw him look back more than once before we started down the mountain.',
  'The road below was soft with rain, and the horses were glad of it after the ice and the stone.',
  'We counted the miles by the sound of water and the shape of the hills, and said nothing of the cold.',
  'By the third day the Redhorn was only a pale line behind us, and the valley opened green and wide.',
].join(' ');

const LONG_VERSE = [
  'Sing hey! for the bath at close of day,',
  'that washes the weary mud away!',
  'A loon is he that will not sing:',
  'O! Water Hot is a noble thing!',
  'O! Sweet is the sound of falling rain,',
  'and the brook that leaps from hill to plain;',
  'but better than rain or rippling streams',
  'is Water Hot that smokes and steams.',
  '',
  'O! Water cold we may pour at need',
  'down a thirsty throat and be glad indeed;',
  'but better is Beer, if drink we lack,',
  'and Water Hot poured down the back.',
].join('\n');

/** Fitted quote geometry for the active card. */
async function quoteFit(page, selector) {
  return page.evaluate((quoteSelector) => {
    const card = document.querySelector('.yir-slide--active .yir-card');
    const outer = document.querySelector(`.yir-slide--active ${quoteSelector}`);
    const inner = outer?.querySelector('.yir-fit-inner');
    if (!card || !outer || !inner) throw new Error('fitted quote not found');
    return {
      cardScrollHeight: card.scrollHeight,
      cardClientHeight: card.clientHeight,
      cardScrollWidth: card.scrollWidth,
      cardClientWidth: card.clientWidth,
      fitScrollHeight: inner.scrollHeight,
      fitClientHeight: outer.clientHeight,
      fontSize: Number.parseFloat(getComputedStyle(inner).fontSize),
    };
  }, selector);
}

test.describe('year-in-review owner review round 8', () => {
  test('fits long quotes, opens paintings full screen and drops the poster CTA', async ({ page, authToken }) => {
    test.skip(test.info().project.name !== 'chromium', 'round-8 captures are taken once on desktop Chromium');
    test.setTimeout(240000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    const fixture = makeFixture((data) => {
      data.words.excerpt.body = LONG_EXCERPT;
      data.song.body = LONG_VERSE;
    });

    const viewports = [
      { label: '390', width: 390, height: 844 },
      { label: '1440', width: 1440, height: 900 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openStory(page, authToken, { fixture });
      await page.evaluate(() => document.fonts.ready);

      // ── The Year in Art: a painting opens the modal, the card does not advance ──
      await goToStoryPage(page, 'The Year in Art');
      await page.waitForTimeout(350);
      const artLabel = await activeLabel(page);
      const painting = page.locator('.yir-slide--active .yir-art-open').first();
      await painting.click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAttribute('aria-modal', 'true');
      await expect(page.getByRole('button', { name: 'Close painting' })).toBeFocused();
      await expect(page.locator('.yir-lightbox-image')).toBeVisible();
      expect(await activeLabel(page), 'opening a painting advanced the story').toBe(artLabel);

      const modalFile = path.join(POSTER_DIR, `round8-art-modal-${viewport.label}.png`);
      await page.screenshot({ path: modalFile });
      expect((await sharp(modalFile).metadata()).width).toBe(viewport.width);

      // A click on the painting (not a focusable control) must not strand
      // focus on <body>: Escape still closes and the dialog keeps focus.
      await page.locator('.yir-lightbox-image').click({ position: { x: 20, y: 20 } });
      await expect(dialog).toBeVisible();
      await expect(page.getByRole('button', { name: 'Close painting' })).toBeFocused();
      expect(await activeLabel(page)).toBe(artLabel);

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(painting).toBeFocused();
      expect(await activeLabel(page)).toBe(artLabel);

      // ── Words: long journal excerpt shrinks below the 23px design size ──
      await goToStoryPage(page, 'Words');
      await page.waitForTimeout(350);
      const words = await quoteFit(page, '.yir-quote');
      expect(words.fitScrollHeight, `${viewport.label}px Words quote still overflows`)
        .toBeLessThanOrEqual(words.fitClientHeight + 1);
      expect(words.fontSize, `${viewport.label}px Words quote did not shrink`)
        .toBeLessThan(23);
      expect(words.fontSize).toBeGreaterThanOrEqual(14);
      expect(words.cardScrollHeight, `${viewport.label}px Words card overflows`)
        .toBeLessThanOrEqual(words.cardClientHeight + 1);
      expect(words.cardScrollWidth).toBeLessThanOrEqual(words.cardClientWidth + 1);
      const wordsFile = path.join(POSTER_DIR, `round8-words-${viewport.label}.png`);
      await page.screenshot({ path: wordsFile });
      expect((await sharp(wordsFile).metadata()).width).toBe(viewport.width);

      // ── Song: long verse shrinks below the 32px dominant size ──
      await goToStoryPage(page, 'A Song for the Road');
      await page.waitForTimeout(350);
      const song = await quoteFit(page, '.yir-quote--dominant');
      expect(song.fitScrollHeight, `${viewport.label}px Song verse still overflows`)
        .toBeLessThanOrEqual(song.fitClientHeight + 1);
      expect(song.fontSize, `${viewport.label}px Song verse did not shrink`)
        .toBeLessThan(32);
      expect(song.fontSize).toBeGreaterThanOrEqual(14);
      expect(song.cardScrollHeight, `${viewport.label}px Song card overflows`)
        .toBeLessThanOrEqual(song.cardClientHeight + 1);
      await expect(page.locator('.yir-slide--active .yir-footer')).toBeVisible();
      const songFile = path.join(POSTER_DIR, `round8-song-${viewport.label}.png`);
      await page.screenshot({ path: songFile });
      expect((await sharp(songFile).metadata()).width).toBe(viewport.width);

      // ── Road Ahead: the poster drops the navigation CTA ──
      await goToStoryPage(page, 'The Road Ahead');
      await page.waitForTimeout(350);
      await expect(page.locator('.yir-slide--active .yir-state-cta'))
        .toHaveText('Return to the journey');
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        page.getByRole('button', { name: 'Share The Road Ahead' }).click(),
      ]);
      const posterFile = path.join(POSTER_DIR, `round8-road-ahead-poster-${viewport.label}.png`);
      await download.saveAs(posterFile);
      const posterMeta = await sharp(posterFile).metadata();
      expect(posterMeta.width).toBe(1080);
      expect(posterMeta.height).toBe(1920);
    }
  });
});

/**
 * Round-9 drawer evidence. The seasonal item only exists December–January, so
 * the test skips with a reason out of season instead of simulating a date.
 */
test.describe('year-in-review round 9 seasonal drawer', () => {
  test('links to the ending year immediately before Stats and captures the drawer', async ({ page, authToken }) => {
    const inSeason = [11, 0].includes(new Date().getUTCMonth());
    test.skip(
      !inSeason,
      'the Year in Review drawer item only renders during December–January; re-run in season to capture the round-9 evidence',
    );
    test.setTimeout(60000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    await navigateAuthenticated(page, authToken, '/journey');
    await page.locator('.menu-icon').click();
    await page.waitForSelector('body.drawer-open');
    await expect(page.locator('.side-drawer')).toHaveAttribute('aria-hidden', 'false');
    await page.evaluate(() => Promise.all(
      document.querySelector('.side-drawer').getAnimations().map((animation) => animation.finished),
    ));

    const links = page.locator('.drawer-nav a.drawer-link');
    const labels = (await links.allTextContents()).map((label) => label.trim());
    const entryIndex = labels.indexOf('Year in Review');
    expect(entryIndex, 'the seasonal Year in Review item is missing from the drawer')
      .toBeGreaterThanOrEqual(0);
    expect(labels[entryIndex + 1], 'Year in Review must sit immediately before Stats').toBe('Stats');

    const entry = page.locator('.drawer-nav a.drawer-link', { hasText: 'Year in Review' });
    await expect(entry).toBeVisible();
    await expect(entry).toHaveAttribute('href', `/year-in-review?year=${YEAR}`);
    await expect(entry).toHaveAttribute('aria-label', `Year in Review ${YEAR}`);

    if (test.info().project.name === 'chromium') {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.screenshot({ path: path.join(POSTER_DIR, 'round9-drawer-season.png') });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: path.join(POSTER_DIR, 'round9-drawer-season-390.png') });
    }
  });
});

/** Geometry of the active badge grid and the card content box. */
async function badgeGridFit(page, selector) {
  return page.evaluate((rowSelector) => {
    const card = document.querySelector('.yir-slide--active .yir-card');
    const row = document.querySelector(`.yir-slide--active ${rowSelector}`);
    if (!card || !row) throw new Error(`badge row not found: ${rowSelector}`);
    const badges = Array.from(row.querySelectorAll('.yir-badge'));
    const tops = new Set(badges.map((badge) => Math.round(badge.getBoundingClientRect().top)));
    const footer = card.querySelector('.yir-footer');
    const verse = card.querySelector('.yir-summary-verse');
    const cardRect = card.getBoundingClientRect();
    return {
      count: badges.length,
      discs: row.querySelectorAll('.yir-badge-disc').length,
      columns: getComputedStyle(row).gridTemplateColumns.split(' ').length,
      rows: tops.size,
      cardScrollHeight: card.scrollHeight,
      cardClientHeight: card.clientHeight,
      cardBottom: cardRect.bottom,
      footerBottom: footer?.getBoundingClientRect().bottom ?? null,
      verseBottom: verse?.getBoundingClientRect().bottom ?? null,
    };
  }, selector);
}

test.describe('year-in-review owner review round 11 six badges', () => {
  test('fits two rows of three on Treasures and the Summary at 390 and 1440', async ({ page, authToken }) => {
    test.skip(test.info().project.name !== 'chromium', 'round-11 captures are taken once on desktop Chromium');
    test.setTimeout(240000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    const viewports = [
      { label: '390', width: 390, height: 844 },
      { label: '1440', width: 1440, height: 900 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openStory(page, authToken);
      await page.evaluate(() => document.fonts.ready);

      // ── Treasures: six badge discs in two rows of three ──
      await goToStoryPage(page, 'Treasures');
      await page.waitForTimeout(350);
      const treasures = await badgeGridFit(page, '.yir-badge-row');
      expect(treasures.count).toBe(6);
      expect(treasures.discs).toBe(6);
      expect(treasures.columns).toBe(3);
      expect(treasures.rows).toBe(2);
      expect(treasures.cardScrollHeight, `${viewport.label}px Treasures card overflows`)
        .toBeLessThanOrEqual(treasures.cardClientHeight + 1);
      if (treasures.footerBottom !== null) {
        expect(treasures.footerBottom, `${viewport.label}px Treasures footer is clipped`)
          .toBeLessThanOrEqual(treasures.cardBottom + 1);
      }

      const treasuresFile = path.join(POSTER_DIR, `round11-treasures-${viewport.label}.png`);
      await page.screenshot({ path: treasuresFile });
      const treasuresMeta = await sharp(treasuresFile).metadata();
      expect(treasuresMeta.width).toBe(viewport.width);
      expect(treasuresMeta.height).toBe(viewport.height);

      // One 1080×1920 poster per six-badge card, saved beside the frames.
      if (viewport.label === '390') {
        const [treasuresDownload] = await Promise.all([
          page.waitForEvent('download', { timeout: 30000 }),
          page.getByRole('button', { name: 'Share Treasures' }).click(),
        ]);
        const treasuresPoster = path.join(POSTER_DIR, 'round11-treasures-poster.png');
        await treasuresDownload.saveAs(treasuresPoster);
        const treasuresPosterMeta = await sharp(treasuresPoster).metadata();
        expect(treasuresPosterMeta.width).toBe(1080);
        expect(treasuresPosterMeta.height).toBe(1920);
      }

      // ── Summary: the same six discs, without clipping the verse ──
      await goToStoryPage(page, 'The Year, Bound');
      await page.waitForTimeout(350);
      const summary = await badgeGridFit(page, '.yir-summary-badges .yir-badge-row');
      expect(summary.count).toBe(6);
      expect(summary.discs).toBe(6);
      expect(summary.columns).toBe(3);
      expect(summary.rows).toBe(2);
      expect(summary.cardScrollHeight, `${viewport.label}px Summary card overflows`)
        .toBeLessThanOrEqual(summary.cardClientHeight + 1);
      expect(summary.verseBottom, `${viewport.label}px Summary verse is clipped`)
        .toBeLessThanOrEqual(summary.cardBottom + 1);
      if (summary.footerBottom !== null) {
        expect(summary.footerBottom, `${viewport.label}px Summary footer is clipped`)
          .toBeLessThanOrEqual(summary.cardBottom + 1);
      }

      const summaryFile = path.join(POSTER_DIR, `round11-summary-${viewport.label}.png`);
      await page.screenshot({ path: summaryFile });
      const summaryMeta = await sharp(summaryFile).metadata();
      expect(summaryMeta.width).toBe(viewport.width);
      expect(summaryMeta.height).toBe(viewport.height);

      if (viewport.label === '390') {
        const [summaryDownload] = await Promise.all([
          page.waitForEvent('download', { timeout: 30000 }),
          page.getByRole('button', { name: 'Share The Year, Bound' }).click(),
        ]);
        const summaryPoster = path.join(POSTER_DIR, 'round11-summary-poster.png');
        await summaryDownload.saveAs(summaryPoster);
        const summaryPosterMeta = await sharp(summaryPoster).metadata();
        expect(summaryPosterMeta.width).toBe(1080);
        expect(summaryPosterMeta.height).toBe(1920);
      }
    }
  });

  test('returns Exit, Escape and the Road Ahead CTA to the saved default view', async ({ page, authToken }) => {
    test.setTimeout(120000);

    // Default preference: the journey list.
    await openStory(page, authToken);
    await goToStoryPage(page, 'The Road Ahead');
    await expect(page.locator('.yir-slide--active .yir-state-cta')).toHaveAttribute('href', '/journey');
    await expect(page.locator('.yir-slide--active .yir-state-cta')).toHaveText('Return to the journey');
    await expect(page.locator('.yir-stage .yir-topline .yir-control--icon')).toHaveAttribute('href', '/journey');
    await page.locator('.yir-stage').focus();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/journey$/);

    // Saved preference: the map. Override the session payload and reload.
    await page.route('**/api/session*', async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, defaultViewMap: true } });
    });
    await openStory(page, authToken);
    await goToStoryPage(page, 'The Road Ahead');
    await expect(page.locator('.yir-slide--active .yir-state-cta')).toHaveAttribute('href', '/map');
    await expect(page.locator('.yir-slide--active .yir-state-cta')).toHaveText('Return to the map');
    await expect(page.locator('.yir-stage .yir-topline .yir-control--icon')).toHaveAttribute('href', '/map');
    await page.locator('.yir-stage').focus();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/map$/);
  });
});

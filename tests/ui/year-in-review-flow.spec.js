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
          expect(layout.scrollHeight, `${viewport.label}px summary card needs scrolling`)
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

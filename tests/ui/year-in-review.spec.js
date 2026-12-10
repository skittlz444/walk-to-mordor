// @ts-check
const { test, expect, navigateAuthenticated } = require('./helpers/common');
const {
  POSTER_DIR,
  openStory,
  activeSlide,
  goToStoryPage,
  routeYearInReview,
} = require('./helpers/yearInReview');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const POSTER_WIDTH = 1080;
const POSTER_HEIGHT = 1920;

// The app registers a service worker; Playwright's page routes do not see
// requests a service worker handles, so block it to keep the API deterministic
// across the story → summary navigation.
test.use({ serviceWorkers: 'block' });

function posterPath(name) {
  return path.join(POSTER_DIR, name);
}

/** Read the downloaded PNG, assert 9:16 and that it is not a blank canvas. */
async function assertPoster(filePath) {
  const image = sharp(filePath);
  const metadata = await image.metadata();
  expect(metadata.width).toBe(POSTER_WIDTH);
  expect(metadata.height).toBe(POSTER_HEIGHT);

  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  let min = 255;
  let max = 0;
  let sum = 0;
  let sumSquares = 0;
  let samples = 0;
  const stride = Math.max(info.channels, Math.floor(info.channels * 97));
  for (let index = 0; index < data.length; index += stride) {
    const value = data[index];
    if (value < min) min = value;
    if (value > max) max = value;
    sum += value;
    sumSquares += value * value;
    samples += 1;
  }
  const mean = sum / samples;
  const variance = sumSquares / samples - mean * mean;
  expect(max - min).toBeGreaterThan(12);
  expect(variance).toBeGreaterThan(100);
}

async function shareAndSave(page, label, fileName) {
  await page.evaluate(() => {
    window.__yirFillText = [];
  });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.getByRole('button', { name: label }).click(),
  ]);

  const filePath = posterPath(fileName);
  await download.saveAs(filePath);
  await page.waitForFunction(() => (window.__yirFillText || []).length > 0, null, { timeout: 10000 });

  const drawn = await page.evaluate(() => window.__yirFillText.map((value) => String(value)));
  return { filePath, drawn };
}

function expectCopy(drawn, fragments) {
  const joined = drawn.join('\n');
  for (const fragment of fragments) {
    expect(joined, `poster is missing “${fragment}”`).toContain(fragment);
  }
}

test.describe('year-in-review share posters', () => {
  test('saves five 1080×1920 posters with the expected copy', async ({ page, authToken }) => {
    test.setTimeout(180000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    await openStory(page, authToken);

    // 01 — Title
    const title = await shareAndSave(page, 'Share The Red Book', '01-title.png');
    expectCopy(title.drawn, ['WALK TO MORDOR', 'The Red Book', 'Chapter 2026', 'Samwise', '2026']);
    await assertPoster(title.filePath);

    // 02 — The Road
    await goToStoryPage(page, 'The Road');
    await expect(page.locator('.yir-route-map svg')).toBeVisible();
    await expect(page.locator('polyline.yir-route-line')).toHaveCount(1);
    await expect(page.locator('.yir-art--map')).toHaveCount(0);
    const road = await shareAndSave(page, 'Share The Road', '02-road.png');
    expectCopy(road.drawn, [
      'The Road',
      '1,204.6',
      'You began at Weathertop',
      '24.8% of the full journey',
      '55.6% of the way to Mount Doom',
      '2026',
    ]);
    await assertPoster(road.filePath);

    // 03 — The Year in Art
    await goToStoryPage(page, 'The Year in Art');
    const art = await shareAndSave(page, 'Share The Year in Art', '03-year-in-art.png');
    expectCopy(art.drawn, ['The Year in Art', 'Mount Doom', '2026']);
    await assertPoster(art.filePath);

    // 04 — Words
    await goToStoryPage(page, 'Words');
    const words = await shareAndSave(page, 'Share Words', '04-words.png');
    expectCopy(words.drawn, [
      'Words',
      '7',
      'JOURNAL · THE REDHORN PASS',
      'mountain itself seemed to be listening',
      '2026',
    ]);
    await assertPoster(words.filePath);

    // 05 — The Year, Bound is the last story card before Road Ahead.
    await goToStoryPage(page, 'The Year, Bound');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '12 of 13: The Year, Bound');
    await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });

    const overflow = await page.evaluate(() => {
      const card = document.querySelector('.yir-slide--active .yir-card');
      if (!card) throw new Error('summary card not found');
      return { scrollHeight: card.scrollHeight, clientHeight: card.clientHeight };
    });
    expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);

    const summaryLayout = await page.evaluate(() => {
      const grid = document.querySelector('.yir-slide--active .yir-summary-metrics');
      if (!grid) throw new Error('summary metrics not found');
      return {
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      };
    });
    expect(summaryLayout.columns).toBe(2);

    const summary = await shareAndSave(page, 'Share The Year, Bound', '05-summary.png');
    expectCopy(summary.drawn, [
      'The Year, Bound',
      '1,204.6',
      '24.8% of the full journey',
      '142',
      '23',
      '32.4',
      '12',
      '14',
      'Strongest month · May · 214.3 km',
      'Sing hey! for the bath at close of day',
      'The road goes ever on',
      '2026',
    ]);
    const summaryCopy = summary.drawn.join('\n');
    expect(summaryCopy).not.toContain('mountain itself');
    expect(summaryCopy).not.toContain('Together');
    expect(summaryCopy).not.toContain('The Fellowship of the Ring');
    await assertPoster(summary.filePath);

    await page.locator('.yir-stage').focus();
    await page.keyboard.press('Home');
    await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });

    for (const fileName of [
      '01-title.png',
      '02-road.png',
      '03-year-in-art.png',
      '04-words.png',
      '05-summary.png',
    ]) {
      expect(fs.existsSync(posterPath(fileName)), `${fileName} was not saved`).toBe(true);
    }
  });

  test('opens the summary deep link as the active 9:16 card without overflow', async ({ page, authToken }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await routeYearInReview(page);
    await navigateAuthenticated(page, authToken, '/year-in-review/summary?year=2026');
    await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });

    const layout = await page.evaluate(() => {
      const card = document.querySelector('.yir-slide--active .yir-card');
      const grid = document.querySelector('.yir-slide--active .yir-summary-metrics');
      if (!card || !grid) throw new Error('summary card did not render');
      return {
        label: document.querySelector('.yir-slide--active')?.getAttribute('aria-label'),
        progress: document.querySelector('.yir-stage .yir-topline .yir-progress')?.textContent,
        radius: getComputedStyle(card).borderRadius,
        parchment: card.classList.contains('yir-card--parchment'),
        scrollHeight: card.scrollHeight,
        clientHeight: card.clientHeight,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        metrics: grid.children.length,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        shareActions: document.querySelectorAll('.yir-slide--active button.yir-share').length,
      };
    });

    expect(layout.label).toBe('12 of 13: The Year, Bound');
    expect(layout.progress).toBe('12 of 13');
    expect(layout.parchment).toBe(true);
    expect(layout.radius).toBe('0px');
    expect(layout.metrics).toBe(6);
    expect(layout.columns).toBe(2);
    expect(layout.shareActions).toBe(1);
    expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });
});

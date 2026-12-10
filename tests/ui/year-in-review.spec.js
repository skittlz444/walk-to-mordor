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
const CARD_WIDTH = 390;
const CARD_HEIGHT = (CARD_WIDTH * POSTER_HEIGHT) / POSTER_WIDTH;

// The app registers a service worker; Playwright's page routes do not see
// requests a service worker handles, so block it to keep the API deterministic
// across the story → summary navigation.
test.use({ serviceWorkers: 'block' });

function projectSlug() {
  return test.info().project.name.toLowerCase().replace(/\s+/g, '-');
}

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

  // A parchment-only poster passes the size/variance checks, so count ink
  // pixels (luminance below 90) and require a meaningful amount of dark copy.
  let ink = 0;
  for (let index = 0; index < data.length; index += info.channels) {
    const red = data[index];
    const green = info.channels > 1 ? data[index + 1] : red;
    const blue = info.channels > 2 ? data[index + 2] : red;
    if (0.2126 * red + 0.7152 * green + 0.0722 * blue < 90) ink += 1;
  }
  expect(
    ink,
    `${path.basename(filePath)} has almost no ink pixels (${ink}); the poster looks textless`,
  ).toBeGreaterThan(2000);
}

/** The copy currently visible on the active card. */
async function activeCardText(page) {
  return (await page.locator('.yir-slide--active .yir-card').innerText())
    .replace(/\s+/g, ' ')
    .trim();
}

async function expectCardCopy(page, fragments) {
  const text = (await activeCardText(page)).toLowerCase();
  for (const fragment of fragments) {
    expect(text, `the card is missing “${fragment}”`).toContain(fragment.toLowerCase());
  }
}

/**
 * Mirror the production poster frame (390 × 693.333) and prove the card fits
 * without scrolling. The clone also proves the share control is swapped for the
 * small URL before capture.
 */
async function measureCardFit(page) {
  return page.evaluate(async ({ width, height }) => {
    await document.fonts.ready;
    const card = document.querySelector('.yir-slide--active .yir-card');
    if (!card) throw new Error('active card not found');

    const frame = document.createElement('div');
    frame.className = 'yir yir-poster-frame';
    Object.assign(frame.style, {
      width: `${width}px`,
      height: `${height}px`,
      minHeight: '0',
      maxWidth: 'none',
      display: 'flex',
      overflow: 'hidden',
      margin: '0',
      padding: '0',
      position: 'absolute',
      left: '-10000px',
      top: '0',
    });

    const clone = card.cloneNode(true);
    clone.querySelectorAll('.yir-share').forEach((node) => node.remove());
    const topline = clone.querySelector('.yir-card-topline');
    if (topline) {
      const url = document.createElement('span');
      url.className = 'yir-poster-url';
      url.textContent = 'wtm.haydencarson.com';
      topline.appendChild(url);
    }
    clone.querySelectorAll('img').forEach((image) => {
      image.removeAttribute('loading');
      image.removeAttribute('decoding');
    });
    Object.assign(clone.style, {
      width: '100%',
      height: '100%',
      maxWidth: 'none',
      maxHeight: 'none',
      flex: '1 1 auto',
      overflow: 'hidden',
      overflowY: 'hidden',
    });

    frame.appendChild(clone);
    document.body.appendChild(frame);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const result = {
      scrollHeight: clone.scrollHeight,
      clientHeight: clone.clientHeight,
      width: frame.getBoundingClientRect().width,
      height: frame.getBoundingClientRect().height,
      text: clone.innerText.replace(/\s+/g, ' ').trim(),
      shareLeft: clone.querySelectorAll('.yir-share').length,
      urlCount: clone.querySelectorAll('.yir-poster-url').length,
    };
    frame.remove();
    return result;
  }, { width: CARD_WIDTH, height: CARD_HEIGHT });
}

async function shareAndSave(page, label, fileName) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.getByRole('button', { name: label }).click(),
  ]);
  const filePath = posterPath(fileName);
  await download.saveAs(filePath);
  return filePath;
}

async function capturePoster(page, { label, fileName, copy }) {
  const fit = await measureCardFit(page);
  expect(fit.width).toBe(CARD_WIDTH);
  expect(fit.height).toBeCloseTo(CARD_HEIGHT, 1);
  expect(fit.shareLeft).toBe(0);
  expect(fit.urlCount).toBe(1);
  expect(fit.text).toContain('wtm.haydencarson.com');
  expect(fit.scrollHeight, `${label} overflows the 390×693 poster card`)
    .toBeLessThanOrEqual(fit.clientHeight + 1);
  await expectCardCopy(page, copy);

  const filePath = await shareAndSave(page, label, fileName);
  await assertPoster(filePath);
  return filePath;
}

test.describe('year-in-review share posters', () => {
  test('saves seven 1080×1920 posters that rasterise the card DOM', async ({ page, authToken }) => {
    test.setTimeout(240000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });
    const slug = projectSlug();

    await openStory(page, authToken);

    // 01 — Title
    await capturePoster(page, {
      label: 'Share The Red Book',
      fileName: `${slug}-01-title.png`,
      copy: ['The Red Book', 'Chapter 2026', 'Samwise', '2026'],
    });

    // 02 — The Road
    await goToStoryPage(page, 'The Road');
    await expect(page.locator('.yir-route-map svg')).toBeVisible();
    await expect(page.locator('polyline.yir-route-line')).toHaveCount(1);
    await expect(page.locator('.yir-art--map')).toHaveCount(0);
    await capturePoster(page, {
      label: 'Share The Road',
      fileName: `${slug}-02-road.png`,
      copy: ['The year you walked', '1,204.6', 'Weathertop', 'The Anduin', '24.8', 'of the full journey', '2026'],
    });

    // 03 — Rhythm (the longest-day lower half must survive the raster)
    await goToStoryPage(page, 'Rhythm');
    await capturePoster(page, {
      label: 'Share Rhythm',
      fileName: `${slug}-03-rhythm.png`,
      copy: ['142 days on the road', 'Best streak', '32.4', '14 September 2026 · Longest day', 'Cerin Amroth', '2026'],
    });

    // 04 — The Year in Art
    await goToStoryPage(page, 'The Year in Art');
    await capturePoster(page, {
      label: 'Share The Year in Art',
      fileName: `${slug}-04-year-in-art.png`,
      copy: ['Places you passed.', '6 paintings from the road this year.', 'The Year in Art', '6 of 14'],
    });

    // 07 — Treasures: six badges fill two rows of three in the poster frame.
    await goToStoryPage(page, 'Treasures');
    await capturePoster(page, {
      label: 'Share Treasures',
      fileName: `${slug}-07-treasures.png`,
      copy: [
        'A year of small victories.',
        'Through Khazad-dûm',
        'Faithful Walker',
        'Nazgûl Outrun',
        'Weathertop Survivor',
        'Steady Month',
        'Good Company',
        'Badges',
        'Milestones',
        'Trials',
      ],
    });

    // 05 — Words
    await goToStoryPage(page, 'Words');
    await capturePoster(page, {
      label: 'Share Words',
      fileName: `${slug}-05-words.png`,
      copy: ['You left 7 entries in the margins.', 'mountain itself seemed to be listening', 'The Redhorn Pass', '2026'],
    });

    // 06 — The Year, Bound is the last story card before Road Ahead.
    await goToStoryPage(page, 'The Year, Bound');
    await expect(activeSlide(page)).toHaveAttribute('aria-label', '11 of 12: The Year, Bound');
    await page.locator('.yir-slide--active .yir-summary-title').waitFor({ state: 'visible', timeout: 15000 });

    const summaryLayout = await page.evaluate(() => {
      const grid = document.querySelector('.yir-slide--active .yir-summary-metrics');
      if (!grid) throw new Error('summary metrics not found');
      return { columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length };
    });
    expect(summaryLayout.columns).toBe(2);

    await capturePoster(page, {
      label: 'Share The Year, Bound',
      fileName: `${slug}-06-summary.png`,
      copy: [
        '1,204.6',
        '24.8% of the full journey',
        '142',
        '23',
        '32.4',
        'Through Khazad-dûm',
        'Good Company',
        'Strongest month · May · 214.3 km',
        'Sing hey! for the bath at close of day',
      ],
    });

    for (const fileName of [
      `${slug}-01-title.png`,
      `${slug}-02-road.png`,
      `${slug}-03-rhythm.png`,
      `${slug}-04-year-in-art.png`,
      `${slug}-05-words.png`,
      `${slug}-06-summary.png`,
      `${slug}-07-treasures.png`,
    ]) {
      expect(fs.existsSync(posterPath(fileName)), `${fileName} was not saved`).toBe(true);
    }
  });

  test('captures in-app cards beside their posters for parity review', async ({ page, authToken }) => {
    test.skip(test.info().project.name !== 'chromium', 'parity captures are taken once on desktop Chromium');
    test.setTimeout(180000);
    fs.mkdirSync(POSTER_DIR, { recursive: true });

    // 422px viewport − 2 × 16px stage padding = the poster's 390px card width.
    await page.setViewportSize({ width: 422, height: 852 });

    const targets = [
      { title: null, label: 'Share The Red Book', id: 'title', file: 'parity-title' },
      { title: 'Rhythm', label: 'Share Rhythm', id: 'rhythm', file: 'parity-rhythm' },
      { title: 'The Year, Bound', label: 'Share The Year, Bound', id: 'summary', file: 'parity-summary' },
    ];

    await openStory(page, authToken);
    for (const target of targets) {
      if (target.title) await goToStoryPage(page, target.title);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.yir-slide--active .yir-card').screenshot({
        path: posterPath(`${target.file}-card.png`),
      });
      const fileName = `${target.file}-poster.png`;
      await shareAndSave(page, target.label, fileName);
      await assertPoster(posterPath(fileName));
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

    expect(layout.label).toBe('11 of 12: The Year, Bound');
    expect(layout.progress).toBe('11 of 12');
    expect(layout.parchment).toBe(true);
    expect(layout.radius).toBe('0px');
    expect(layout.metrics).toBe(6);
    expect(layout.columns).toBe(2);
    expect(layout.shareActions).toBe(1);
    expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight + 1);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });
});

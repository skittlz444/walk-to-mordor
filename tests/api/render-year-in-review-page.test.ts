import { assetUrl } from '../../src/asset-url';
import {
  renderYearInReviewPage,
  renderYearInReviewSummaryPage,
} from '../../src/renderYearInReviewPage';

const GLOBAL_ONLY_MOUNTS = [
  'data-island="DrawerIsland"',
  'data-island="BadgeAwardModal"',
  'data-island="PwaInstallBanner"',
  'data-island="PushNudgeBanner"',
];

describe.each([
  {
    name: 'story',
    render: renderYearInReviewPage,
    title: 'The Red Book – Your Year in Review',
  },
  {
    name: 'summary',
    render: renderYearInReviewSummaryPage,
    title: 'The Year, Bound – Walk to Mordor',
  },
])('renderYearInReviewPage ($name)', ({ render, title }) => {
  const html = render();

  it('renders the page title', () => {
    expect(html).toContain(`<title>${title}</title>`);
  });

  it('loads the experience stylesheet', () => {
    const matches = html.match(/href="\/css\/year-in-review\.css[^"]*"/g) ?? [];

    expect(matches).toHaveLength(1);
  });

  it('mounts the experience island', () => {
    expect(html).toContain('data-island="YearInReviewIsland"');
  });

  it('uses the minimal shell without the global chrome', () => {
    expect(html).not.toContain('<header');

    for (const mount of GLOBAL_ONLY_MOUNTS) {
      expect(html).not.toContain(mount);
    }
  });

  it('still loads the islands bundle and main.js for the auth guard', () => {
    expect(html).toContain(`src="${assetUrl('/js/client/islands.js')}"`);
    expect(html).toContain(`href="${assetUrl('/js/client/islands.css')}"`);
    expect(html).toContain(`src="${assetUrl('/js/main.js')}"`);
  });
});

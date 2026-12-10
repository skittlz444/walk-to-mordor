import { renderLayout } from './renderLayout';

function renderShell(title: string, description: string): string {
    return renderLayout({
        title,
        description,
        minimal: true,
        mainContent: '<div data-island="YearInReviewIsland"></div>',
        // Resolved centrally by renderLayout; keeps the raw URL out of the module.
        stylesheets: ['/css/year-in-review.css'],
    });
}

export function renderYearInReviewPage(): string {
    return renderShell(
        'The Red Book – Your Year in Review',
        'Your walking year, bound in the Red Book',
    );
}

export function renderYearInReviewSummaryPage(): string {
    return renderShell(
        'The Year, Bound – Walk to Mordor',
        'The last page before the road ahead, bound as one Red Book page',
    );
}

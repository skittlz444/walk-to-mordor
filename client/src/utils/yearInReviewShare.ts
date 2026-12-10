/**
 * Poster export and share orchestration for the Red Book experience.
 *
 * The poster image is a raster of the in-app card DOM (see `cardPoster.ts`);
 * this module owns no layout. It turns a caller-supplied renderer into a file
 * and drives the native share sheet or the download fallback.
 */

/**
 * The only descriptor the share flow needs. The poster itself comes from the
 * card DOM, so layout text and visuals are never duplicated here.
 */
export interface YearInReviewShareDescriptor {
  id: string;
  title: string;
  /** Chapter year; included in the download filename when known. */
  year?: number;
}

export interface ShareYearInReviewOptions {
  /** Render the visible card to a PNG blob. The island passes the card DOM. */
  renderBlob: () => Promise<Blob>;
  shareNavigator?: Pick<Navigator, 'share' | 'canShare'> | null;
  documentRef?: Document;
  download?: (blob: Blob, fileName: string) => void;
}

/** Convert a rendered canvas to a PNG blob. */
export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas export is unavailable'));
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas export failed'));
    }, type);
  });
}

export function posterFileName(descriptor: YearInReviewShareDescriptor): string {
  const year = descriptor.year === undefined ? '' : `-${descriptor.year}`;
  return `the-red-book-${descriptor.id}${year}.png`;
}

export type YearInReviewShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export interface YearInReviewShareResult {
  outcome: YearInReviewShareOutcome;
  fileName: string;
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && (error as { name?: unknown }).name === 'AbortError';
}

/** Object-URL download fallback used whenever native file sharing is absent. */
export function downloadBlob(blob: Blob, fileName: string, documentRef: Document = document): void {
  const url = URL.createObjectURL(blob);
  const anchor = documentRef.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  documentRef.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoking on the next microtask keeps the click's blob reference alive.
  queueMicrotask(() => URL.revokeObjectURL(url));
}

/**
 * Share one poster via the device's native share sheet when it accepts files,
 * otherwise download it. A user cancelling the native sheet is not an error.
 */
export async function shareYearInReviewPoster(
  descriptor: YearInReviewShareDescriptor,
  options: ShareYearInReviewOptions,
): Promise<YearInReviewShareResult> {
  const blob = await options.renderBlob();
  const fileName = posterFileName(descriptor);

  const shareNavigator = options.shareNavigator === undefined
    ? (typeof navigator === 'undefined' ? null : navigator)
    : options.shareNavigator;
  const file = typeof File === 'undefined'
    ? null
    : new File([blob], fileName, { type: 'image/png' });

  if (file && shareNavigator?.share && shareNavigator.canShare?.({ files: [file] })) {
    try {
      // Rasterising the card is async: on iOS Safari the transient user
      // activation granted by the share tap can expire before this point, so
      // `share()` may reject. That surfaces as the retryable share error; the
      // flow is not restructured around a speculative activation workaround.
      await shareNavigator.share({ files: [file], title: descriptor.title });
      return { outcome: 'shared', fileName };
    } catch (error: unknown) {
      if (isAbortError(error)) return { outcome: 'cancelled', fileName };
      throw error;
    }
  }

  if (options.download) {
    options.download(blob, fileName);
  } else {
    downloadBlob(blob, fileName, options.documentRef);
  }
  return { outcome: 'downloaded', fileName };
}

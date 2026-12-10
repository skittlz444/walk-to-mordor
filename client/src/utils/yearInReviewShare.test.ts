import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canvasToBlob,
  downloadBlob,
  posterFileName,
  shareYearInReviewPoster,
  type YearInReviewShareDescriptor,
} from './yearInReviewShare';

function fakeCanvas(
  toBlob?: (callback: (blob: Blob | null) => void) => void,
): HTMLCanvasElement {
  return {
    width: 0,
    height: 0,
    getContext: () => ({}),
    toBlob,
  } as unknown as HTMLCanvasElement;
}

function descriptor(overrides: Partial<YearInReviewShareDescriptor> = {}): YearInReviewShareDescriptor {
  return { id: 'road', title: 'The Road', ...overrides };
}

function renderBlob(): () => Promise<Blob> {
  return vi.fn().mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('canvasToBlob', () => {
  it('resolves the PNG blob', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    const canvas = fakeCanvas((callback) => callback(blob));

    await expect(canvasToBlob(canvas)).resolves.toBe(blob);
  });

  it('rejects when the canvas cannot export', async () => {
    const canvas = fakeCanvas((callback) => callback(null));

    await expect(canvasToBlob(canvas)).rejects.toThrow('Canvas export failed');
  });
});

describe('posterFileName', () => {
  it('names the file after the card and its chapter year', () => {
    expect(posterFileName(descriptor({ year: 2026 }))).toBe('the-red-book-road-2026.png');
    expect(posterFileName(descriptor({ id: 'summary', year: 2026 })))
      .toBe('the-red-book-summary-2026.png');
  });

  it('omits the year when the descriptor does not carry one', () => {
    expect(posterFileName(descriptor())).toBe('the-red-book-road.png');
  });
});

describe('shareYearInReviewPoster', () => {
  it('uses native file sharing when the device supports it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    const render = renderBlob();

    const result = await shareYearInReviewPoster(descriptor(), {
      renderBlob: render,
      shareNavigator: { share, canShare },
    });

    expect(render).toHaveBeenCalledTimes(1);
    expect(result.outcome).toBe('shared');
    expect(result.fileName).toBe('the-red-book-road.png');
    expect(canShare).toHaveBeenCalledWith({ files: [expect.any(File)] });
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'The Road' }));
  });

  it('downloads when native sharing is unavailable', async () => {
    const download = vi.fn();

    const result = await shareYearInReviewPoster(descriptor(), {
      renderBlob: renderBlob(),
      shareNavigator: null,
      download,
    });

    expect(result.outcome).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'the-red-book-road.png');
  });

  it('treats a user cancellation as a cancelled result, not an error', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    const share = vi.fn().mockRejectedValue(abort);

    const result = await shareYearInReviewPoster(descriptor(), {
      renderBlob: renderBlob(),
      shareNavigator: { share, canShare: () => true },
    });

    expect(result.outcome).toBe('cancelled');
  });

  it('propagates a render failure so the island can offer retry', async () => {
    await expect(shareYearInReviewPoster(descriptor(), {
      renderBlob: vi.fn().mockRejectedValue(new Error('card capture failed')),
    })).rejects.toThrow('card capture failed');
  });

  it('downloadBlob clicks an object-URL anchor', () => {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi.fn();
    const createObjectURL = vi.fn().mockReturnValue('blob:test');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const documentRef = {
      createElement: () => ({ click, remove, href: '', download: '', rel: '' }),
      body: { appendChild },
    } as unknown as Document;

    downloadBlob(new Blob(['png']), 'poster.png', documentRef);

    expect(appendChild).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    expect(createObjectURL).toHaveBeenCalled();
  });
});

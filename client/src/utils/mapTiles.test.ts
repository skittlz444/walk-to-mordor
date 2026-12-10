import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAP_TILE_COLS,
  MAP_TILE_ROWS,
  getTileSetVersion,
  tileUrl,
} from './mapTiles';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('tileUrl', () => {
  it('appends the shared tile-set version to every tile URL', () => {
    expect(tileUrl(2, 3, 4, '82c61e0bcb82'))
      .toBe('/img/map/tiles/2/3_4.webp?v=82c61e0bcb82');
  });

  it('falls back to unversioned tile URLs when metadata has no version', () => {
    expect(tileUrl(0, 0, 0)).toBe('/img/map/tiles/0/0_0.webp');
    expect(tileUrl(0, 0, 0, undefined)).toBe('/img/map/tiles/0/0_0.webp');
  });
});

describe('getTileSetVersion', () => {
  it('resolves undefined when the metadata has no version', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ levels: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTileSetVersion()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/img/map/tiles/metadata.json');
  });

  it('falls back to undefined when the metadata request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    await expect(getTileSetVersion()).resolves.toBeUndefined();
  });

  it('reads the shared version once and reuses it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: '82c61e0bcb82' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTileSetVersion()).resolves.toBe('82c61e0bcb82');
    await expect(getTileSetVersion()).resolves.toBe('82c61e0bcb82');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('tile grid', () => {
  it('covers the full 10000×5455 map at 512 px per tile', () => {
    expect(MAP_TILE_COLS).toBe(20);
    expect(MAP_TILE_ROWS).toBe(11);
  });
});

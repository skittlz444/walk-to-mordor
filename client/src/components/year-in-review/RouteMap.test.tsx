import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteMap } from './RouteMap';
import {
  getRouteSegment,
  getRouteTiles,
  getRouteViewport,
} from './routeMap';

beforeEach(() => {
  // Keep the tile-metadata request inside the test environment.
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ version: '82c61e0bcb82' }),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function normalRoute(returnPhase = false) {
  return render(
    <RouteMap
      pathKey="fellowship"
      startKm={388}
      endKm={1592.6}
      startTitle="Weathertop"
      endTitle="The Anduin"
      returnPhase={returnPhase}
    />,
  );
}

describe('RouteMap', () => {
  it('draws the year segment over the intersecting map tiles', () => {
    const { container } = normalRoute();

    const wrapper = container.querySelector('.yir-route-map');
    expect(wrapper?.getAttribute('role')).toBe('img');
    expect(wrapper?.getAttribute('aria-label'))
      .toBe('Map of the walked route from Weathertop to The Anduin');
    expect(wrapper?.getAttribute('aria-label')).not.toContain('static');

    const points = getRouteSegment('fellowship', 388, 1592.6);
    const tiles = getRouteTiles(getRouteViewport(points));
    const images = container.querySelectorAll('svg image');
    expect(images).toHaveLength(tiles.length);
    expect(images.length).toBeGreaterThan(1);
    expect(images[0].getAttribute('href')).toMatch(/^\/img\/map\/tiles\/0\/\d+_\d+\.webp$/);

    const halos = container.querySelectorAll('polyline.yir-route-halo');
    const lines = container.querySelectorAll('polyline.yir-route-line');
    expect(halos).toHaveLength(1);
    expect(lines).toHaveLength(1);
    expect(lines[0].getAttribute('points')).toBe(points.map((point) => `${point.x},${point.y}`).join(' '));

    // A parchment backing sits under the tiles so a failed tile shows paper.
    expect(container.querySelector('svg > rect.yir-route-map-backing')).toBeTruthy();

    expect(container.querySelector('.yir-route-start')).toBeTruthy();
    expect(container.querySelector('.yir-route-end')).toBeTruthy();
    expect(container.querySelector('.yir-art--map')).toBeNull();
    expect(container.querySelector('.yir-art--map-return')).toBeNull();
  });

  it('versions tile URLs once the tile-set metadata resolves', async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: '82c61e0bcb82' }),
    }));
    const { RouteMap: FreshRouteMap } = await import('./RouteMap');

    const { container } = render(
      <FreshRouteMap
        pathKey="fellowship"
        startKm={388}
        endKm={1592.6}
        startTitle="Weathertop"
        endTitle="The Anduin"
      />,
    );

    await waitFor(() => {
      const images = container.querySelectorAll('svg image');
      expect(images.length).toBeGreaterThan(0);
      for (const image of images) {
        expect(image.getAttribute('href')).toMatch(/\?v=82c61e0bcb82$/);
      }
    });
  });

  it('labels a return-phase route as the road home', () => {
    const { container } = normalRoute(true);

    expect(container.querySelector('.yir-route-map--return')).toBeTruthy();
    expect(container.querySelector('.yir-route-map')?.getAttribute('aria-label'))
      .toBe('Map of the road home from Weathertop to The Anduin');
  });

  it('falls back to the static fragment when the range is empty', () => {
    const { container } = render(
      <RouteMap pathKey="fellowship" startKm={500} endKm={500} />,
    );

    const fallback = container.querySelector('.yir-art--map');
    expect(fallback).toBeTruthy();
    expect(fallback?.getAttribute('role')).toBe('img');
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src'))
      .toBe('/img/year-in-review/map-fragment.webp');
  });

  it('uses the return fragment when an empty return range falls back', () => {
    const { container } = render(
      <RouteMap pathKey="fellowship" startKm={500} endKm={500} returnPhase />,
    );

    expect(container.querySelector('.yir-art--map-return')).toBeTruthy();
    expect(container.querySelector('img')?.getAttribute('src'))
      .toBe('/img/year-in-review/map-fragment-return.webp');
  });

  it('keeps a generic label when goal titles are absent', () => {
    const { container } = render(
      <RouteMap pathKey="fellowship" startKm={388} endKm={1592.6} />,
    );

    expect(container.querySelector('.yir-route-map')?.getAttribute('aria-label'))
      .toBe('Map of the walked route this year');
  });
});

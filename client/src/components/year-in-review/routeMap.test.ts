import { describe, expect, it } from 'vitest';
import {
  getRouteSegment,
  getRouteTiles,
  getRouteViewport,
  ROUTE_VIEW_ASPECT,
} from './routeMap';

const MAP_WIDTH = 10000;
const MAP_HEIGHT = 5455;

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

describe('getRouteSegment', () => {
  it('starts and ends the year range exactly on the path', () => {
    const points = getRouteSegment('fellowship', 388, 1592.6);

    expect(points.length).toBeGreaterThan(2);
    // 388 km ≈ 241 miles, the Weathertop anchor.
    expect(distance(points[0], { x: 4056, y: 1477 })).toBeLessThan(5);
    // 1592.6 km ≈ 989.6 miles, between Gifts from Galadriel (930 mi) and
    // Flats N of Celebrant (1023 mi).
    const end = points[points.length - 1];
    expect(end.x).toBeGreaterThanOrEqual(5224);
    expect(end.x).toBeLessThanOrEqual(5379);
    expect(end.y).toBeGreaterThanOrEqual(2370);
    expect(end.y).toBeLessThanOrEqual(2541);
  });

  it('keeps the path start when the year began at zero', () => {
    const points = getRouteSegment('fellowship', 0, 100);

    expect(points[0]).toEqual({ x: 3165, y: 1529 });
    expect(points.length).toBeGreaterThan(2);
    expect(points[points.length - 1].x).toBeGreaterThan(3165);
  });

  it('returns an empty segment for inverted or collapsed ranges', () => {
    expect(getRouteSegment('fellowship', 500, 500)).toEqual([]);
    expect(getRouteSegment('fellowship', 800, 400)).toEqual([]);
    expect(getRouteSegment('fellowship', 0, 0)).toEqual([]);
    expect(getRouteSegment('fellowship', 0, Number.NaN)).toEqual([]);
  });

  it('clamps an end past the path to the final node', () => {
    const full = getRouteSegment('fellowship', 0, 999999);
    const beyond = getRouteSegment('fellowship', 388, 999999);

    expect(full[full.length - 1]).toEqual({ x: 3165, y: 1529 });
    expect(beyond.length).toBeGreaterThan(2);
    expect(beyond[beyond.length - 1]).toEqual({ x: 3165, y: 1529 });
    expect(getRouteSegment('fellowship', 999999, 999999)).toEqual([]);
  });

  it('falls back to the fellowship path for an unknown path key', () => {
    expect(getRouteSegment('frodo', 388, 1592.6))
      .toEqual(getRouteSegment('fellowship', 388, 1592.6));
  });
});

describe('getRouteViewport', () => {
  it('fits a 16:9 box around the segment inside the map', () => {
    const points = getRouteSegment('fellowship', 388, 1592.6);
    const viewport = getRouteViewport(points);

    expect(viewport.width / viewport.height).toBeCloseTo(ROUTE_VIEW_ASPECT, 5);
    expect(viewport.x).toBeGreaterThanOrEqual(0);
    expect(viewport.y).toBeGreaterThanOrEqual(0);
    expect(viewport.x + viewport.width).toBeLessThanOrEqual(MAP_WIDTH + 0.001);
    expect(viewport.y + viewport.height).toBeLessThanOrEqual(MAP_HEIGHT + 0.001);

    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(viewport.x);
      expect(point.x).toBeLessThanOrEqual(viewport.x + viewport.width);
      expect(point.y).toBeGreaterThanOrEqual(viewport.y);
      expect(point.y).toBeLessThanOrEqual(viewport.y + viewport.height);
    }
  });

  it('clamps a segment at the map corner without leaving the map', () => {
    const viewport = getRouteViewport([{ x: 0, y: 0 }, { x: 12, y: 8 }]);

    expect(viewport.x).toBe(0);
    expect(viewport.y).toBe(0);
    expect(viewport.width / viewport.height).toBeCloseTo(ROUTE_VIEW_ASPECT, 5);
    expect(viewport.x + viewport.width).toBeLessThanOrEqual(MAP_WIDTH + 0.001);
  });

  it('honours a caller aspect (the portrait share map box)', () => {
    const points = getRouteSegment('fellowship', 388, 1592.6);
    const viewport = getRouteViewport(points, 936 / 1080);

    expect(viewport.width / viewport.height).toBeCloseTo(936 / 1080, 5);
    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(viewport.x);
      expect(point.x).toBeLessThanOrEqual(viewport.x + viewport.width);
      expect(point.y).toBeGreaterThanOrEqual(viewport.y);
      expect(point.y).toBeLessThanOrEqual(viewport.y + viewport.height);
    }
  });

  it('returns a whole-map 16:9 fallback for an empty segment', () => {
    const viewport = getRouteViewport([]);

    expect(viewport.width / viewport.height).toBeCloseTo(ROUTE_VIEW_ASPECT, 5);
    expect(viewport.x).toBeGreaterThanOrEqual(0);
    expect(viewport.y).toBe(0);
    expect(viewport.y + viewport.height).toBeLessThanOrEqual(MAP_HEIGHT + 0.001);
  });
});

describe('getRouteTiles', () => {
  it('selects every z0 tile intersecting the viewport', () => {
    const tiles = getRouteTiles({ x: 1000, y: 1000, width: 1024, height: 576 });

    expect(tiles).toEqual([
      { col: 1, row: 1 }, { col: 2, row: 1 }, { col: 3, row: 1 },
      { col: 1, row: 2 }, { col: 2, row: 2 }, { col: 3, row: 2 },
      { col: 1, row: 3 }, { col: 2, row: 3 }, { col: 3, row: 3 },
    ]);
  });

  it('clamps tile indices to the 20×11 grid at the map edge', () => {
    const tiles = getRouteTiles({ x: 9728, y: 5200, width: 512, height: 512 });

    expect(tiles).toEqual([
      { col: 19, row: 10 },
    ]);
    expect(getRouteTiles({ x: 0, y: 0, width: 10000, height: 5455 }))
      .toHaveLength(20 * 11);
  });

  it('does not add an extra column when the box ends on a tile boundary', () => {
    const tiles = getRouteTiles({ x: 0, y: 0, width: 1024, height: 512 });

    expect(tiles.map((tile) => tile.col)).toEqual([0, 1]);
    expect(tiles.map((tile) => tile.row)).toEqual([0, 0]);
  });
});

/**
 * Geometry for the Red Book's Road map.
 *
 * The year's walked range is stored as cumulative kilometres on a storyline.
 * Path data is anchored in miles on the 10000×5455 map, so this module
 * converts the year's range to miles, slices the finished portion of the path
 * with `calculateCutoffPoint`, and fits the result into a 16:9 viewport that
 * can be drawn from the existing z0 tiles.
 *
 * Only the year's segment is ever returned: never the whole route.
 */
import { getPathByKey } from '../../data/paths/registry';
import {
  calculateCutoffPoint,
  clamp,
  getPathTotalDistance,
  KM_TO_MILES,
  type Point,
} from '../../utils/map-utils';
import {
  MAP_HEIGHT,
  MAP_TILE_COLS,
  MAP_TILE_ROWS,
  MAP_TILE_SIZE,
  MAP_WIDTH,
} from '../../utils/mapTiles';

/** Poster/card aspect used for the route viewport. */
export const ROUTE_VIEW_ASPECT = 16 / 9;

/** Smallest viewport span (map units) so a short year does not zoom to a dot. */
const MIN_VIEW_SPAN = 300;

/** Padding around the year's segment, as a fraction of its largest side. */
const VIEW_PADDING_RATIO = 0.08;

/** Minimum padding on every side, in map units. */
const MIN_VIEW_PADDING = 80;

export interface MapViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MapTile {
  col: number;
  row: number;
}

function pointsFromFlat(points: number[]): Point[] {
  const result: Point[] = [];
  for (let index = 0; index + 1 < points.length; index += 2) {
    result.push({ x: points[index], y: points[index + 1] });
  }
  return result;
}

function samePoint(a: Point, b: Point): boolean {
  // Map units are pixels; sub-pixel coincidence is a duplicate for our purposes.
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

/**
 * The walked polyline for one year's cumulative range on a storyline.
 *
 * `startKm`/`endKm` are absolute distances from Bag End (the same scale as
 * `route.startKm`/`route.endKm`). A range that starts at or before zero keeps
 * the path's own first point; an end past the path is clamped to its last
 * anchor. A collapsed or inverted range returns an empty segment.
 */
export function getRouteSegment(
  pathKey: string | null | undefined,
  startKm: number,
  endKm: number,
): Point[] {
  if (!Number.isFinite(startKm) || !Number.isFinite(endKm)) return [];

  const path = getPathByKey(pathKey);
  if (path.length === 0) return [];

  const totalMiles = getPathTotalDistance(path);
  if (totalMiles <= 0) return [];

  const startMiles = clamp(startKm * KM_TO_MILES, 0, totalMiles);
  const endMiles = clamp(endKm * KM_TO_MILES, 0, totalMiles);
  if (endMiles <= startMiles) return [];

  const endPoints = pointsFromFlat(calculateCutoffPoint(path, endMiles).completedPoints);
  if (startMiles <= 0) return endPoints;

  const startSplit = calculateCutoffPoint(path, startMiles);
  const startPoints = pointsFromFlat(startSplit.completedPoints);
  // Below the first anchor there are no completed nodes to slice against; the
  // exact start position is still the right first point.
  if (startPoints.length === 0) return [startSplit.userPosition, ...endPoints];

  // The completed arrays share the same prefix. Skip every point up to and
  // including the node just before the start cut, then prepend the exact start
  // position so the segment begins precisely where the year began.
  const tail = endPoints.slice(Math.max(0, startPoints.length - 1));
  if (tail.length > 0 && samePoint(tail[0], startSplit.userPosition)) {
    tail.shift();
  }
  return [startSplit.userPosition, ...tail];
}

function wholeMapViewport(): MapViewport {
  const height = MAP_HEIGHT;
  const width = height * ROUTE_VIEW_ASPECT;
  return { x: (MAP_WIDTH - width) / 2, y: 0, width, height };
}

/**
 * A 16:9 box containing the walked segment, with breathing room.
 *
 * `aspect` defaults to the card's 16:9. The share poster passes its own map
 * box aspect so a tall poster frame shows the whole year without cropping
 * either end of the route.
 *
 * The box is always inside the 10000×5455 map. An empty segment falls back to
 * a 16:9 view of the whole map (the card uses the static fragment instead).
 */
export function getRouteViewport(
  points: Point[],
  aspect: number = ROUTE_VIEW_ASPECT,
): MapViewport {
  if (points.length === 0) return wholeMapViewport();

  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : ROUTE_VIEW_ASPECT;

  let minX = points[0].x;
  let maxX = points[0].x;
  let minY = points[0].y;
  let maxY = points[0].y;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.y > maxY) maxY = point.y;
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const contentWidth = Math.max(maxX - minX, MIN_VIEW_SPAN);
  const contentHeight = Math.max(maxY - minY, MIN_VIEW_SPAN);
  const padding = Math.max(
    MIN_VIEW_PADDING,
    Math.max(contentWidth, contentHeight) * VIEW_PADDING_RATIO,
  );

  let width = contentWidth + padding * 2;
  let height = contentHeight + padding * 2;
  if (width / height < safeAspect) {
    width = height * safeAspect;
  } else {
    height = width / safeAspect;
  }

  // A segment near the map edge can push the padded box past the map bounds.
  // Shrink proportionally (preserving 16:9) rather than cropping the route.
  const fit = Math.min(1, MAP_WIDTH / width, MAP_HEIGHT / height);
  width *= fit;
  height *= fit;

  return {
    x: clamp(centerX - width / 2, 0, MAP_WIDTH - width),
    y: clamp(centerY - height / 2, 0, MAP_HEIGHT - height),
    width,
    height,
  };
}

/** z0 tiles intersecting a viewport, clamped to the tile grid. */
export function getRouteTiles(viewport: MapViewport): MapTile[] {
  const colStart = clamp(Math.floor(viewport.x / MAP_TILE_SIZE), 0, MAP_TILE_COLS - 1);
  const colEnd = clamp(
    Math.floor((viewport.x + viewport.width - 0.001) / MAP_TILE_SIZE),
    0,
    MAP_TILE_COLS - 1,
  );
  const rowStart = clamp(Math.floor(viewport.y / MAP_TILE_SIZE), 0, MAP_TILE_ROWS - 1);
  const rowEnd = clamp(
    Math.floor((viewport.y + viewport.height - 0.001) / MAP_TILE_SIZE),
    0,
    MAP_TILE_ROWS - 1,
  );

  const tiles: MapTile[] = [];
  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let col = colStart; col <= colEnd; col += 1) {
      tiles.push({ col, row });
    }
  }
  return tiles;
}

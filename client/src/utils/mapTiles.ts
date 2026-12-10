/**
 * Map tile helpers shared by the interactive map and the Red Book route map.
 *
 * Tiles are 512 px squares on a 20×11 grid covering the full 10000×5455 map
 * (`public/img/map/tiles/metadata.json`). Tile URLs are excluded from the
 * runtime image map, so callers may pass the tile-set version explicitly;
 * without it the URL stays unversioned and the tile still loads.
 */
import { assetUrl } from './assetUrl';

export const MAP_TILE_SIZE = 512;
export const MAP_WIDTH = 10000;
export const MAP_HEIGHT = 5455;
export const MAP_TILE_COLS = Math.ceil(MAP_WIDTH / MAP_TILE_SIZE);
export const MAP_TILE_ROWS = Math.ceil(MAP_HEIGHT / MAP_TILE_SIZE);

/** URL for one map tile. */
export function tileUrl(z: number, col: number, row: number, version?: string): string {
  return assetUrl(`/img/map/tiles/${z}/${col}_${row}.webp`, version);
}

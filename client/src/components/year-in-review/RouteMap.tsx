/**
 * The Road card's map fragment: the year's actual walked line, drawn over the
 * real map tiles. Only the segment between the year's start and end is shown.
 *
 * With no usable segment the component falls back to the static map fragment
 * art, so a missing path or a collapsed range never breaks the card.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { assetUrl } from '../../utils/assetUrl';
import { getTileSetVersion, MAP_TILE_SIZE, tileUrl } from '../../utils/mapTiles';
import { getRouteSegment, getRouteTiles, getRouteViewport } from './routeMap';

export interface RouteMapProps {
  pathKey: string;
  startKm: number;
  endKm: number;
  startTitle?: string | null;
  endTitle?: string | null;
  /** Return leg after Mount Doom, used for the fallback art and label. */
  returnPhase?: boolean;
}

const OUTBOUND_FALLBACK = 'year-in-review/map-fragment.webp';
const RETURN_FALLBACK = 'year-in-review/map-fragment-return.webp';

function routeLabel(
  returnPhase: boolean,
  startTitle?: string | null,
  endTitle?: string | null,
): string {
  const from = startTitle ?? null;
  const to = endTitle ?? null;
  if (from && to) {
    return returnPhase
      ? `Map of the road home from ${from} to ${to}`
      : `Map of the walked route from ${from} to ${to}`;
  }
  return returnPhase ? 'Map of the road home' : 'Map of the walked route this year';
}

export function RouteMap({
  pathKey,
  startKm,
  endKm,
  startTitle,
  endTitle,
  returnPhase = false,
}: RouteMapProps) {
  const label = routeLabel(returnPhase, startTitle, endTitle);
  const points = useMemo(
    () => getRouteSegment(pathKey, startKm, endKm),
    [pathKey, startKm, endKm],
  );

  // The first paint may use unversioned tiles; the card updates in place once
  // the generated metadata arrives rather than blocking on it.
  const [tileVersion, setTileVersion] = useState<string | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void getTileSetVersion().then((version) => {
      if (!cancelled && version !== undefined) setTileVersion(version);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (points.length < 2) {
    return (
      <div
        class={`yir-art ${returnPhase ? 'yir-art--map-return' : 'yir-art--map'} yir-map`}
        role="img"
        aria-label={label}
      >
        <img
          src={assetUrl(`/img/${returnPhase ? RETURN_FALLBACK : OUTBOUND_FALLBACK}`)}
          alt=""
        />
      </div>
    );
  }

  const viewport = getRouteViewport(points);
  const tiles = getRouteTiles(viewport);
  const routePoints = points.map((point) => `${point.x},${point.y}`).join(' ');
  const start = points[0];
  const end = points[points.length - 1];
  const markerRadius = Math.max(24, viewport.width * 0.022);

  return (
    <div
      class={`yir-map yir-route-map${returnPhase ? ' yir-route-map--return' : ''}`}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox={`${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          class="yir-route-map-backing"
          x={viewport.x}
          y={viewport.y}
          width={viewport.width}
          height={viewport.height}
        />
        {tiles.map(({ col, row }) => (
          <image
            key={`${col}-${row}`}
            href={tileUrl(0, col, row, tileVersion)}
            x={col * MAP_TILE_SIZE}
            y={row * MAP_TILE_SIZE}
            width={MAP_TILE_SIZE}
            height={MAP_TILE_SIZE}
            preserveAspectRatio="none"
          />
        ))}
        <polyline class="yir-route-halo" points={routePoints} />
        <polyline class="yir-route-line" points={routePoints} />
        <circle
          class="yir-route-start"
          cx={start.x}
          cy={start.y}
          r={markerRadius}
        />
        <circle
          class="yir-route-end"
          cx={end.x}
          cy={end.y}
          r={markerRadius}
        />
      </svg>
    </div>
  );
}

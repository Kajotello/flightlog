export interface TrajectoryPoint {
  lng: number;
  lat: number;
  time?: Date;
}

export interface ParsedTrajectory {
  points: TrajectoryPoint[];
  /** MobilityDB-compatible string for create payload */
  trajectoryString: string;
  /** [lat, lng] pairs for map preview */
  previewPath: [number, number][];
  startTime: Date | null;
  endTime: Date | null;
  hasTimestamps: boolean;
}

function parseDate(value: unknown): Date | undefined {
  if (value == null || value === '') return undefined;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toIsoForMobilityDb(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, '+00');
}

export function serializeTrajectory(points: TrajectoryPoint[]): string {
  if (points.length === 0) {
    throw new Error('Trajectory has no points');
  }

  const withTimes = points.every((p) => p.time instanceof Date && !Number.isNaN(p.time.getTime()));
  if (withTimes) {
    const parts = points.map(
      (p) => `POINT(${p.lng} ${p.lat})@${toIsoForMobilityDb(p.time as Date)}`
    );
    return `[${parts.join(', ')}]`;
  }

  return `LINESTRING(${points.map((p) => `${p.lng} ${p.lat}`).join(', ')})`;
}

export function buildParsedTrajectory(points: TrajectoryPoint[]): ParsedTrajectory {
  if (points.length < 2) {
    throw new Error('Trajectory needs at least 2 points');
  }

  const timed = points.filter((p) => p.time instanceof Date && !Number.isNaN(p.time.getTime()));
  const hasTimestamps = timed.length === points.length;
  const startTime = hasTimestamps ? (points[0].time as Date) : null;
  const endTime = hasTimestamps ? (points[points.length - 1].time as Date) : null;

  return {
    points,
    trajectoryString: serializeTrajectory(points),
    previewPath: points.map((p) => [p.lat, p.lng]),
    startTime,
    endTime,
    hasTimestamps,
  };
}

function parseCsv(text: string): TrajectoryPoint[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length < 2) {
    throw new Error('CSV must include a header and at least one data row');
  }

  const headers = lines[0].split(/[,;\t]/).map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));
  const latIdx = headers.findIndex((h) => ['lat', 'latitude', 'y'].includes(h));
  const lngIdx = headers.findIndex((h) => ['lng', 'lon', 'long', 'longitude', 'x'].includes(h));
  const timeIdx = headers.findIndex((h) =>
    ['time', 'timestamp', 'datetime', 'date', 'utc'].includes(h)
  );

  if (latIdx < 0 || lngIdx < 0) {
    throw new Error('CSV must include lat/latitude and lng/lon/longitude columns');
  }

  const points: TrajectoryPoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    const lat = Number(cols[latIdx]);
    const lng = Number(cols[lngIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const time = timeIdx >= 0 ? parseDate(cols[timeIdx]) : undefined;
    points.push({ lat, lng, time });
  }

  return points;
}

interface GeoJsonGeometry {
  type: string;
  coordinates: unknown;
}

interface GeoJsonFeature {
  type: 'Feature';
  geometry: GeoJsonGeometry | null;
  properties?: { times?: unknown[]; timestamps?: unknown[] } | null;
}

interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

function extractCoordsFromGeoJsonGeometry(
  geometry: GeoJsonGeometry,
  times?: unknown[]
): TrajectoryPoint[] {
  const points: TrajectoryPoint[] = [];

  const pushCoords = (coords: number[][], offset = 0) => {
    coords.forEach((coord, i) => {
      const [lng, lat] = coord;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      points.push({
        lng,
        lat,
        time: times ? parseDate(times[offset + i]) : undefined,
      });
    });
  };

  if (geometry.type === 'LineString') {
    pushCoords(geometry.coordinates as number[][]);
  } else if (geometry.type === 'MultiLineString') {
    let offset = 0;
    for (const line of geometry.coordinates as number[][][]) {
      pushCoords(line, offset);
      offset += line.length;
    }
  } else if (geometry.type === 'Point') {
    const [lng, lat] = geometry.coordinates as number[];
    points.push({ lng, lat, time: times ? parseDate(times[0]) : undefined });
  } else {
    throw new Error(`Unsupported GeoJSON geometry: ${geometry.type}`);
  }

  return points;
}

function parseGeoJson(text: string): TrajectoryPoint[] {
  const data = JSON.parse(text) as
    | GeoJsonFeature
    | GeoJsonFeatureCollection
    | GeoJsonGeometry;

  if (data.type === 'Feature') {
    const feature = data as GeoJsonFeature;
    const times = feature.properties?.times ?? feature.properties?.timestamps;
    if (!feature.geometry) {
      throw new Error('GeoJSON Feature has no geometry');
    }
    return extractCoordsFromGeoJsonGeometry(feature.geometry, times);
  }

  if (data.type === 'FeatureCollection') {
    const collection = data as GeoJsonFeatureCollection;
    const points: TrajectoryPoint[] = [];
    for (const feature of collection.features) {
      if (!feature.geometry) continue;
      const times = feature.properties?.times ?? feature.properties?.timestamps;
      points.push(...extractCoordsFromGeoJsonGeometry(feature.geometry, times));
    }
    return points;
  }

  if (
    data.type === 'LineString' ||
    data.type === 'MultiLineString' ||
    data.type === 'Point'
  ) {
    return extractCoordsFromGeoJsonGeometry(data as GeoJsonGeometry);
  }

  throw new Error(`Unsupported GeoJSON type: ${data.type}`);
}

function parseGpx(text: string): TrajectoryPoint[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid GPX XML');
  }

  const trackPoints = Array.from(doc.getElementsByTagName('trkpt'));
  const routePoints = Array.from(doc.getElementsByTagName('rtept'));
  const nodes = trackPoints.length > 0 ? trackPoints : routePoints;

  if (nodes.length === 0) {
    throw new Error('GPX has no track or route points');
  }

  return nodes.map((node) => {
    const lat = Number(node.getAttribute('lat'));
    const lng = Number(node.getAttribute('lon'));
    const timeText = node.getElementsByTagName('time')[0]?.textContent ?? undefined;
    return {
      lat,
      lng,
      time: parseDate(timeText),
    };
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

/** Parse plain LINESTRING or temporal MobilityDB-style `[POINT(...)@time, ...]` */
function parseWkt(text: string): TrajectoryPoint[] {
  const trimmed = text.trim();

  const temporalMatch = trimmed.match(/^\[([\s\S]+)\]$/);
  if (temporalMatch) {
    const parts = temporalMatch[1].split(/,\s*(?=POINT)/i);
    const points: TrajectoryPoint[] = [];
    for (const part of parts) {
      const m = part.trim().match(/^POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)\s*@\s*(.+)$/i);
      if (!m) continue;
      const lng = Number(m[1]);
      const lat = Number(m[2]);
      const time = parseDate(m[3].trim());
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      points.push({ lng, lat, time });
    }
    return points;
  }

  const lineMatch = trimmed.match(/^LINESTRING\s*\((.+)\)$/is);
  if (lineMatch) {
    return lineMatch[1]
      .split(',')
      .map((pair) => {
        const [lngStr, latStr] = pair.trim().split(/\s+/);
        return { lng: Number(lngStr), lat: Number(latStr) };
      })
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  }

  // Fallback: try wellknown-style coordinate pairs without wrapper
  throw new Error('Unsupported WKT. Expected LINESTRING(...) or [POINT(...)@time, ...]');
}

function detectFormat(filename: string, text: string): 'wkt' | 'csv' | 'geojson' | 'gpx' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.gpx')) return 'gpx';
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.geojson') || lower.endsWith('.json')) return 'geojson';
  if (lower.endsWith('.wkt') || lower.endsWith('.txt')) return 'wkt';

  const trimmed = text.trim();
  if (trimmed.startsWith('<') || trimmed.includes('<gpx')) return 'gpx';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && 'type' in parsed) return 'geojson';
    } catch {
      // fall through
    }
  }
  if (/^LINESTRING/i.test(trimmed) || /^\[[\s\S]*POINT/i.test(trimmed)) return 'wkt';
  if (trimmed.includes(',') && /lat|lng|lon|longitude/i.test(trimmed.split('\n')[0] ?? '')) {
    return 'csv';
  }
  return 'wkt';
}

export function parseTrajectoryText(text: string, filename = ''): ParsedTrajectory {
  const format = detectFormat(filename, text);
  let points: TrajectoryPoint[];

  switch (format) {
    case 'csv':
      points = parseCsv(text);
      break;
    case 'geojson':
      points = parseGeoJson(text);
      break;
    case 'gpx':
      points = parseGpx(text);
      break;
    case 'wkt':
    default:
      points = parseWkt(text);
      break;
  }

  return buildParsedTrajectory(points);
}

export async function parseTrajectoryFile(file: File): Promise<ParsedTrajectory> {
  const text = await file.text();
  return parseTrajectoryText(text, file.name);
}

/** Build a simple timed straight-line path between two airports (for FR24 mock / fallback). */
export function buildStraightTrajectory(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  startTime: Date,
  endTime: Date,
  numPoints = 20
): ParsedTrajectory {
  const points: TrajectoryPoint[] = [];
  const startMs = startTime.getTime();
  const endMs = endTime.getTime();

  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints;
    points.push({
      lat: origin.lat + (destination.lat - origin.lat) * t,
      lng: origin.lng + (destination.lng - origin.lng) * t,
      time: new Date(startMs + (endMs - startMs) * t),
    });
  }

  return buildParsedTrajectory(points);
}

export function toDatetimeLocalValue(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toIsoOrNull(date: Date | null | undefined): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

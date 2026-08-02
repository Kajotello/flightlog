export interface AircraftPhoto {
  thumbnailUrl: string;
  link: string;
  photographer: string;
}

interface PlanespottersPhotoResponse {
  photos?: Array<{
    id?: string;
    thumbnail?: { src?: string };
    thumbnail_large?: { src?: string };
    link?: string;
    photographer?: string;
  }>;
  error?: string;
}

const CACHE_PREFIX = 'planespotters-photo:';

function cacheKey(registration: string): string {
  return `${CACHE_PREFIX}${registration.trim().toUpperCase()}`;
}

function readCache(registration: string): AircraftPhoto | null | undefined {
  try {
    const raw = sessionStorage.getItem(cacheKey(registration));
    if (raw === null) return undefined;
    if (raw === 'null') return null;
    return JSON.parse(raw) as AircraftPhoto;
  } catch {
    return undefined;
  }
}

function writeCache(registration: string, photo: AircraftPhoto | null): void {
  try {
    sessionStorage.setItem(cacheKey(registration), JSON.stringify(photo));
  } catch {
    // sessionStorage may be unavailable; ignore
  }
}

/**
 * Fetch latest aircraft photo by registration from Planespotters Photo API.
 * Returns null when no photo / error. Images must be displayed with photographer credit
 * and a plain link to the returned `link` URL (API Terms of Use).
 */
export async function fetchAircraftPhoto(registration: string): Promise<AircraftPhoto | null> {
  const reg = registration.trim();
  if (!reg) return null;

  const cached = readCache(reg);
  if (cached !== undefined) return cached;

  try {
    const response = await fetch(
      `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(reg)}`
    );
    if (!response.ok) {
      writeCache(reg, null);
      return null;
    }

    const data = (await response.json()) as PlanespottersPhotoResponse;
    if (data.error || !data.photos?.length) {
      writeCache(reg, null);
      return null;
    }

    const photo = data.photos[0];
    const thumbnailUrl = photo.thumbnail_large?.src || photo.thumbnail?.src;
    const link = photo.link;
    const photographer = photo.photographer?.trim();

    if (!thumbnailUrl || !link || !photographer) {
      writeCache(reg, null);
      return null;
    }

    const result: AircraftPhoto = { thumbnailUrl, link, photographer };
    writeCache(reg, result);
    return result;
  } catch {
    writeCache(reg, null);
    return null;
  }
}

import { Coordinates } from '../../types';

export interface PlaceSuggestion {
  id: string;
  name: string;
  address: string;
  coords: Coordinates;
}

const DEFAULT_BIAS_LAT = 10.876;
const DEFAULT_BIAS_LON = 106.794;
const REQUEST_TIMEOUT_MS = 5000;

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    name?: string;
    housenumber?: string;
    street?: string;
    suburb?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

const formatPhotonAddress = (
  props: PhotonFeature['properties']
): { name: string; address: string } => {
  const streetLine = [props?.housenumber, props?.street]
    .filter(Boolean)
    .join(' ')
    .trim();

  const rawParts = [
    props?.name,
    streetLine,
    props?.suburb,
    props?.district,
    props?.city || props?.state,
  ].filter((part): part is string => Boolean(part && part.trim()));

  const uniqueParts: string[] = [];
  for (const part of rawParts) {
    const normalized = part.trim().toLowerCase();
    if (!uniqueParts.some((item) => item.toLowerCase() === normalized)) {
      uniqueParts.push(part.trim());
    }
  }

  const name = uniqueParts[0] || 'Địa điểm chưa đặt tên';
  const address = uniqueParts.join(', ');
  return { name, address };
};

export const searchPlacesByPhoton = async (
  query: string,
  limit = 5,
  bias: Coordinates = { latitude: DEFAULT_BIAS_LAT, longitude: DEFAULT_BIAS_LON }
): Promise<PlaceSuggestion[]> => {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url =
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}` +
      `&lat=${bias.latitude}&lon=${bias.longitude}&limit=${limit}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return [];
    }

    const data = (await response.json()) as { features?: PhotonFeature[] };
    const features = Array.isArray(data?.features) ? data.features : [];

    const results: PlaceSuggestion[] = [];
    for (let i = 0; i < features.length; i++) {
      const feature = features[i];
      const coords = feature?.geometry?.coordinates;
      if (
        !Array.isArray(coords) ||
        coords.length < 2 ||
        typeof coords[0] !== 'number' ||
        typeof coords[1] !== 'number'
      ) {
        continue;
      }

      const { name, address } = formatPhotonAddress(feature.properties);
      results.push({
        id: `photon-${feature.properties?.osm_id ?? i}-${coords[1].toFixed(5)}-${coords[0].toFixed(5)}`,
        name,
        address,
        coords: {
          latitude: coords[1],
          longitude: coords[0],
        },
      });
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
};

export const geocodeAddressByPhoton = async (
  addressText: string,
  bias?: Coordinates
): Promise<PlaceSuggestion | null> => {
  const results = await searchPlacesByPhoton(addressText, 1, bias);
  return results.length > 0 ? results[0] : null;
};
import { reserve, type Command } from "./allowance.ts";
import { getNeighborhood, type SpotId } from "./neighborhoods.ts";

/**
 * Finds real places near a midpoint with Google's search tool for AI apps.
 * Its terms let an AI write about the results, as long as each place links to Google Maps.
 */

const URL = "https://mapstools.googleapis.com/v1:searchText";
/** Asking for more than 5 places costs more and has a smaller free allowance. */
const PLACES_PER_SEARCH = 5;
/** Google's free allowance is 10,000 searches a month. */
export const MONTHLY_SEARCHES = 9900;
/** About a 20 minute walk. Google only leans toward an area, so we drop anything farther ourselves. */
export const MAX_MILES_AWAY = 1;
const METERS_TO_SEARCH = 1200;

export type Place = { ref: string; name: string; url: string };
/** `about` is Google's own description, with ratings and prices. It can mention places we dropped. */
export type SearchResult = { query: string; about: string; places: Place[] };

export class GoogleSearchError extends Error {}

type Answer = {
  summary?: string;
  places?: {
    location?: { latitude?: number; longitude?: number };
    googleMapsLinks?: { placeUrl?: string };
    attribution?: { title?: string };
  }[];
};

const isGoogleLink = (link: string) => /^https:\/\/(www\.|maps\.)?google\.com\/|^https:\/\/maps\.app\.goo\.gl\//.test(link);

/** Keeps places that are near the midpoint and have a name and a link. Refs look like "A0". */
export function readPlaces(answer: Answer, spot: SpotId, query: string, letter: string): SearchResult {
  const center = getNeighborhood(spot);
  const places = (answer.places ?? []).flatMap((p, i) => {
    const { latitude: lat, longitude: lng } = p.location ?? {};
    const name = p.attribution?.title?.trim();
    const url = p.googleMapsLinks?.placeUrl;
    if (lat === undefined || lng === undefined || !name || !url || !isGoogleLink(url)) return [];
    const miles = Math.hypot((lat - center.lat) * 69, (lng - center.lng) * 52.3);
    return miles <= MAX_MILES_AWAY ? [{ ref: `${letter}${i}`, name, url }] : [];
  });
  return { query, about: answer.summary ?? "", places };
}

/** Null when the month's free searches are used up. */
export async function searchPlaces(queries: string[], spot: SpotId, apiKey: string, db: Command): Promise<SearchResult[] | null> {
  if (!(await reserve(queries.length, db, new Date(), { name: "google-places", limit: MONTHLY_SEARCHES }))) return null;
  const { lat, lng } = getNeighborhood(spot);
  return Promise.all(
    queries.map(async (query, i) => {
      const response = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey },
        body: JSON.stringify({
          textQuery: query,
          locationBias: { circle: { center: { latitude: lat, longitude: lng }, radiusMeters: METERS_TO_SEARCH } },
          pageSize: PLACES_PER_SEARCH,
          languageCode: "en",
          regionCode: "US",
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      }).catch(() => {
        throw new GoogleSearchError("Google's place search didn't answer.");
      });
      if (!response.ok) throw new GoogleSearchError(`Google's place search answered with error ${response.status}.`);
      return readPlaces((await response.json()) as Answer, spot, query, String.fromCharCode(65 + i));
    }),
  );
}

import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";

/** SAMPLE DATA. These places are made up. */

export type Activity = "drinks" | "restaurant" | "activity";

export const ACTIVITIES: { id: Activity; label: string }[] = [
  { id: "drinks", label: "Grab drinks" },
  { id: "restaurant", label: "Eat at a restaurant" },
  { id: "activity", label: "Do an activity" },
];

const KINDS: Record<Activity, string[]> = {
  drinks: ["Cocktail bar", "Wine bar", "Pub", "Beer garden", "Rooftop bar", "Jazz bar"],
  restaurant: ["Italian restaurant", "Ramen restaurant", "Mexican restaurant", "Indian restaurant", "Pizza restaurant", "Thai restaurant"],
  activity: ["Bowling alley", "Art gallery", "Arcade", "Comedy club", "Karaoke bar", "Pottery class"],
};

const NAMES: Record<Activity, string[]> = {
  drinks: ["Paper Lantern", "Second Stoop", "Tin Ceiling", "Late Transfer", "Copper Finch", "Night Heron", "Corner Hour", "Velvet Token", "Low Tide"],
  restaurant: ["Fig & Ladder", "Table Nine and a Half", "Little Harbor", "Blue Enamel", "Marigold Counter", "Salt Avenue", "Aunt Junie's", "Long Spoon", "Brick & Basil"],
  activity: ["Spare Parts", "The Loud Room", "Odd Saturday", "Bright Side Studio", "Extra Lives", "Group Project", "Plan B", "Rainy Day Club", "Third Floor"],
};

const DISTANCES = [0.1, 0.2, 0.2, 0.3, 0.4, 0.5];

export type Place = { name: string; kind: string; miles: number; mapsUrl: string };

export function getPlaces(spot: NeighborhoodId, activity: Activity): Place[] {
  const shift = NEIGHBORHOODS.findIndex((n) => n.id === spot);
  const kinds = KINDS[activity];
  const names = NAMES[activity];
  return DISTANCES.map((miles, i) => {
    const kind = kinds[(i + shift) % kinds.length];
    const query = `${kind} in ${getNeighborhood(spot).name}, New York`;
    return {
      name: names[(i + shift) % names.length],
      kind,
      miles,
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    };
  });
}

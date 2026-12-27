export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MapsPlace {
  placeId: string;
  name: string;
  address: string;
  phone: string | null;
  mapsUrl: string | null;
  location: GeoPoint | null;
}

/** Google's terms only allow storing the place ID; every other field must be read live. */
export abstract class MapsClient {
  abstract findPlaceId(name: string, address: string): Promise<string | null>;
  abstract getPlace(placeId: string): Promise<MapsPlace>;
}

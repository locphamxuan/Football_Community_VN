import { HttpStatus, Logger } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { MapsClient, type MapsPlace } from './maps.client.js';

const BASE_URL = 'https://places.googleapis.com/v1';
const TIMEOUT_MS = 5_000;

interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  googleMapsUri?: string;
  location?: { latitude: number; longitude: number };
}

/** Places API (New): https://developers.google.com/maps/documentation/places/web-service */
export class GoogleMapsClient extends MapsClient {
  private readonly logger = new Logger(GoogleMapsClient.name);

  constructor(private readonly apiKey: string) {
    super();
  }

  async findPlaceId(name: string, address: string): Promise<string | null> {
    const result = await this.call<{ places?: GooglePlace[] }>('/places:searchText', 'places.id', {
      textQuery: `${name}, ${address}`,
      languageCode: 'vi',
      regionCode: 'VN',
      pageSize: 1,
    });
    return result.places?.[0]?.id ?? null;
  }

  async getPlace(placeId: string): Promise<MapsPlace> {
    const place = await this.call<GooglePlace>(
      `/places/${encodeURIComponent(placeId)}?languageCode=vi`,
      'id,displayName,formattedAddress,nationalPhoneNumber,googleMapsUri,location',
    );
    return {
      placeId: place.id,
      name: place.displayName?.text ?? '',
      address: place.formattedAddress ?? '',
      phone: place.nationalPhoneNumber ?? null,
      mapsUrl: place.googleMapsUri ?? null,
      location: place.location
        ? { lat: place.location.latitude, lng: place.location.longitude }
        : null,
    };
  }

  private async call<T>(path: string, fields: string, body?: object): Promise<T> {
    try {
      const response = await fetch(BASE_URL + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': this.apiKey,
          'X-Goog-FieldMask': fields,
        },
        ...(body && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
      return (await response.json()) as T;
    } catch (error) {
      this.logger.error(`Google Maps request failed: ${String(error)}`);
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'MAPS_UNAVAILABLE',
        'Chưa kiểm tra được sân trên Google Maps, vui lòng thử lại sau',
      );
    }
  }
}

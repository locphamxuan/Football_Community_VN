import { Injectable } from '@nestjs/common';
import { MapsClient, type MapsPlace } from './maps.client.js';

/** Finds every venue except those whose name contains "không tồn tại". */
@Injectable()
export class FakeMapsClient extends MapsClient {
  findPlaceId(name: string, address: string): Promise<string | null> {
    if (name.toLowerCase().includes('không tồn tại')) return Promise.resolve(null);
    const key = JSON.stringify([name, address]);
    return Promise.resolve(`fake-${Buffer.from(key).toString('base64url')}`);
  }

  getPlace(placeId: string): Promise<MapsPlace> {
    const key = Buffer.from(placeId.replace('fake-', ''), 'base64url').toString();
    const [name, address] = JSON.parse(key) as [string, string];
    return Promise.resolve({
      placeId,
      name,
      address,
      phone: '028 3812 3456',
      mapsUrl: null,
      // Unknown location: owners can pin their venue anywhere during development.
      location: null,
    });
  }
}

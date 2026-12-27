import { afterEach, describe, expect, it, vi } from 'vitest';
import { GoogleMapsClient } from '../../src/integrations/maps/google-maps.client.js';

const maps = new GoogleMapsClient('test-key');

function reply(body: object, status = 200) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('GoogleMapsClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the place ID, or null when nothing matches', async () => {
    const fetchMock = reply({ places: [{ id: 'abc' }] });
    expect(await maps.findPlaceId('Sân A', 'Quận 1')).toBe('abc');
    expect(fetchMock.mock.calls[0]?.[1]?.body).toContain('Sân A, Quận 1');
    reply({});
    expect(await maps.findPlaceId('Sân A', 'Quận 1')).toBeNull();
  });

  it('reads the phone the admin must call', async () => {
    reply({
      id: 'abc',
      displayName: { text: 'Sân A' },
      nationalPhoneNumber: '028 1234 5678',
      location: { latitude: 10.7, longitude: 106.6 },
    });
    expect(await maps.getPlace('abc')).toEqual({
      placeId: 'abc',
      name: 'Sân A',
      address: '',
      phone: '028 1234 5678',
      mapsUrl: null,
      location: { lat: 10.7, lng: 106.6 },
    });
  });

  it('reports an outage instead of "not found"', async () => {
    reply({}, 500);
    await expect(maps.findPlaceId('Sân A', 'Quận 1')).rejects.toMatchObject({
      body: { code: 'MAPS_UNAVAILABLE' },
    });
  });
});

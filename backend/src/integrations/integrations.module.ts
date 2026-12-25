import { Global, Module } from '@nestjs/common';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { FakeMapsClient } from './maps/fake-maps.client.js';
import { GoogleMapsClient } from './maps/google-maps.client.js';
import { MapsClient } from './maps/maps.client.js';
import { FakeSmsSender } from './sms/fake-sms.sender.js';
import { SmsSender } from './sms/sms.sender.js';
import { FileStorage } from './storage/file.storage.js';
import { LocalFileStorage } from './storage/local-file.storage.js';

function createMapsClient(env: Env): MapsClient {
  // parseEnv guarantees the key when the provider is google.
  return env.MAPS_PROVIDER === 'google'
    ? new GoogleMapsClient(env.GOOGLE_MAPS_API_KEY ?? '')
    : new FakeMapsClient();
}

@Global()
@Module({
  providers: [
    { provide: SmsSender, useClass: FakeSmsSender },
    { provide: MapsClient, inject: [ENV], useFactory: createMapsClient },
    {
      provide: FileStorage,
      inject: [ENV],
      useFactory: (env: Env) => new LocalFileStorage(env.UPLOAD_DIR, env.APP_PUBLIC_URL),
    },
  ],
  exports: [SmsSender, MapsClient, FileStorage],
})
export class IntegrationsModule {}

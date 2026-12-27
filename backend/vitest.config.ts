import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          setupFiles: ['test/integration/env.ts'],
          // `npm run check` keeps the machine busy, so the default 5 seconds is too short.
          testTimeout: 20_000,
          globalSetup: ['test/integration/global-setup.ts'],
        },
      },
    ],
  },
});

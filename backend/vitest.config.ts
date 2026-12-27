import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // `npm run check` also runs the type check and lint, so tests leave them half of the CPU.
    maxWorkers: '50%',
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          setupFiles: ['test/integration/env.ts'],
          // `npm run check` keeps the machine busy, so the default timeouts are too short.
          testTimeout: 20_000,
          hookTimeout: 20_000,
          globalSetup: ['test/integration/global-setup.ts'],
        },
      },
    ],
  },
});

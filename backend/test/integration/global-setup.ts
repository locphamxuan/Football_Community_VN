import { execSync } from 'node:child_process';
import { TEST_ENV } from '../test-env.js';

/** Creates the test database when missing and applies every migration. */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, ...TEST_ENV },
    stdio: 'pipe',
  });
}

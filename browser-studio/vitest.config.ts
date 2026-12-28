import { defineConfig } from 'vitest/config';

/** The runner uses node --test instead, because it must work with nothing installed. Run it with npm run test:runner. */
export default defineConfig({ test: { include: ['packages/*/test/**/*.test.{ts,tsx}', 'apps/web/src/**/*.test.{ts,tsx}'] } });

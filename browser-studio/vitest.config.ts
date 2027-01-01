import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/** The runner uses node --test instead, because it must work with nothing installed. Run it with npm run test:runner. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./vendor/freecut/src', import.meta.url)) } },
  test: { include: ['packages/*/test/**/*.test.{ts,tsx}', 'apps/web/src/**/*.test.{ts,tsx}', 'vendor/freecut/src/**/*.test.{ts,tsx}'] },
});

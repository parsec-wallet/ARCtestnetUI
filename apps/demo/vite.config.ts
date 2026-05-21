import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/**
 * The demo bundles the workspace packages straight from their TypeScript
 * source, so `npm run dev` works without a prior build of wallet-core/shared.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@arc-faucet/widget': fileURLToPath(
        new URL('../../packages/widget/src/arc-faucet.ts', import.meta.url),
      ),
      '@arc-faucet/wallet-core': fileURLToPath(
        new URL('../../packages/wallet-core/src/index.ts', import.meta.url),
      ),
      '@arc-faucet/shared': fileURLToPath(
        new URL('../../packages/shared/src/index.ts', import.meta.url),
      ),
    },
  },
  server: { port: 5173 },
});

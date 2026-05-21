import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Library build of the <arc-faucet> web component. Produces a self-contained
 * ESM bundle and a single-file IIFE for plain `<script>` inclusion — wallet-core,
 * ethers, and viem are all bundled in so the widget drops into any project.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@arc-faucet/wallet-core': fileURLToPath(
        new URL('../wallet-core/src/index.ts', import.meta.url),
      ),
      '@arc-faucet/shared': fileURLToPath(
        new URL('../shared/src/index.ts', import.meta.url),
      ),
    },
  },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/arc-faucet.ts', import.meta.url)),
      name: 'ArcFaucet',
      formats: ['es', 'iife'],
      fileName: (format) => (format === 'es' ? 'arc-faucet.js' : 'arc-faucet.iife.js'),
    },
    emptyOutDir: true,
  },
});

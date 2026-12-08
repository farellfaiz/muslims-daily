import { defineConfig } from 'vitest/config';

// Tes logika murni (src/lib/*.test.ts, server push di push/) tidak butuh plugin SvelteKit/PWA.
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'push/**/*.test.ts', 'account/**/*.test.ts'], environment: 'node' } });

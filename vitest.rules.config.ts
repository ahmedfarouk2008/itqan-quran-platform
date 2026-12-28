import { defineConfig } from 'vitest/config';

// Runs against the local Firestore emulator only — see `npm run test:rules`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['firestore-tests/**/*.test.ts'],
    // The files share one emulator database and clear it between tests.
    fileParallelism: false,
  },
});

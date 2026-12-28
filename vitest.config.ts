import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    css: true,
    include: ['tests/unit/**/*.test.ts'],
    clearMocks: true,
  },
});

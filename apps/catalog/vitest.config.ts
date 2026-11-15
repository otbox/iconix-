import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default defineConfig((configEnv) =>
  mergeConfig(
    viteConfig(configEnv),
    defineConfig({
      test: {
        environment: 'jsdom',
        setupFiles: ['./src/setupTests.ts'],
        // lcov.info é o que o SonarQube lê (ver scripts/sonar-merge-lcov.mjs).
        coverage: { reporter: ['text', 'lcov'] },
      },
    }),
  ),
);

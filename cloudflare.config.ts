import { defineConfig, defineWorker, bindings } from 'cf/config';

export default defineConfig(({ isPreview }) => ({
  worker: defineWorker({
    name: 'cokegolf',
    entrypoint: './src/worker.js',
    compatibilityDate: '2026-12-08',
    placement: { mode: 'smart' },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      // Previews run without the live database, so test rounds can't reach the leaderboard
      DB: isPreview
        ? undefined
        : bindings.d1({
            id: '8a7ed235-eb95-463b-9049-c9d33be9551b',
            name: 'cokegolf-db',
          }),
    },
  }),
}));

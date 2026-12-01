import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'cokegolf',
    compatibilityDate: '2026-12-02',
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
});

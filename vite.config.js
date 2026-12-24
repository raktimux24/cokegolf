import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';

// Link previews need a full address for the picture. Change this one line if the game moves
const LIVE_URL = 'https://cokegolf.meetslimshady07.workers.dev';

// Branch previews live at <branch>-cokegolf.…, and should show their own picture
function siteUrl() {
  const branch = process.env.WORKERS_CI_BRANCH;
  if (!branch || branch === 'main') return LIVE_URL;
  return LIVE_URL.replace('https://', `https://${branch.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-`);
}

export default defineConfig({
  plugins: [
    cloudflare(),
    {
      name: 'site-url',
      transformIndexHtml: {
        order: 'pre', // Before Vite looks for the picture as a local file
        handler: (html) => html.replaceAll('%SITE_URL%', siteUrl()),
      },
    },
  ],
});

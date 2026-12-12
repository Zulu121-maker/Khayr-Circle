import fs from 'fs';
import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const SITE_ORIGIN = 'https://khayr-circle.replit.app';

interface SocialRouteMeta {
  route: string;
  title: string;
  description: string;
}

const SOCIAL_ROUTE_PAGES: SocialRouteMeta[] = [
  {
    route: 'demo',
    title: 'Judge Guided Tour — KhayrCircle',
    description:
      'Walk through six interactive stories showing how KhayrCircle coordinates quiet, dignified community care — no sign-in required.',
  },
  {
    route: 'dashboard',
    title: 'Explore the Full Platform — KhayrCircle',
    description:
      'A digital infrastructure for the Ummah to look after one another. Explore community support, recurring pledges, care circles, professional giving, and community table without signing in.',
  },
  {
    route: 'explore',
    title: 'Explore the Full Platform — KhayrCircle',
    description:
      'A digital infrastructure for the Ummah to look after one another. Explore community support, recurring pledges, care circles, professional giving, and community table without signing in.',
  },
];

function socialMetaPagesPlugin(): Plugin {
  let outDir = '';
  return {
    name: 'khayrcircle-social-meta-pages',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;
      const baseHtml = fs.readFileSync(indexPath, 'utf-8');
      for (const page of SOCIAL_ROUTE_PAGES) {
        const pageUrl = `${SITE_ORIGIN}/${page.route}`;
        const html = baseHtml
          .replace(/<title>[^<]*<\/title>/, `<title>${page.title}</title>`)
          .replace(
            /<meta name="description" content="[^"]*" \/>/,
            `<meta name="description" content="${page.description}" />`,
          )
          .replace(
            /<link rel="canonical" href="[^"]*" \/>/,
            `<link rel="canonical" href="${pageUrl}" />`,
          )
          .replace(
            /<meta property="og:url" content="[^"]*" \/>/,
            `<meta property="og:url" content="${pageUrl}" />`,
          )
          .replace(
            /<meta property="og:title" content="[^"]*" \/>/,
            `<meta property="og:title" content="${page.title}" />`,
          )
          .replace(
            /<meta property="og:description" content="[^"]*" \/>/,
            `<meta property="og:description" content="${page.description}" />`,
          )
          .replace(
            /<meta name="twitter:title" content="[^"]*" \/>/,
            `<meta name="twitter:title" content="${page.title}" />`,
          )
          .replace(
            /<meta name="twitter:description" content="[^"]*" \/>/,
            `<meta name="twitter:description" content="${page.description}" />`,
          );
        const routeDir = path.join(outDir, page.route);
        fs.mkdirSync(routeDir, { recursive: true });
        fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf-8');
      }
    },
  };
}

const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss({ optimize: false }),
    runtimeErrorOverlay(),
    socialMetaPagesPlugin(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const CATEGORY_PATHS = ['/storefront', '/doors', '/turkish-furniture', '/ceilings-and-decor'];

function categoryRewriteMiddleware() {
  return {
    name: 'jotra-category-mpa-rewrite',
    configureServer(server: any) {
      server.middlewares.use((req: any, _res: any, next: any) => {
        if (!req.url) return next();
        const [pathname, query] = req.url.split('?');
        const clean = pathname.replace(/\/+$/, '');
        if (CATEGORY_PATHS.includes(clean)) {
          req.url = `${clean}/index.html${query ? `?${query}` : ''}`;
        }
        next();
      });
    },
    configurePreviewServer(server: any) {
      server.middlewares.use((req: any, _res: any, next: any) => {
        if (!req.url) return next();
        const [pathname, query] = req.url.split('?');
        const clean = pathname.replace(/\/+$/, '');
        if (CATEGORY_PATHS.includes(clean)) {
          req.url = `${clean}/index.html${query ? `?${query}` : ''}`;
        }
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), categoryRewriteMiddleware()],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          storefront: path.resolve(__dirname, 'storefront/index.html'),
          doors: path.resolve(__dirname, 'doors/index.html'),
          'turkish-furniture': path.resolve(__dirname, 'turkish-furniture/index.html'),
          'ceilings-and-decor': path.resolve(__dirname, 'ceilings-and-decor/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâ€”file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

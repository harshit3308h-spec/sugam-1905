import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Inject strict script-src CSP in production builds only so Vite dev server HMR keeps working.
function productionCspPlugin() {
  return {
    name: 'sugam-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https://*.supabase.co",
        "media-src 'self' data: blob: https://*.supabase.co",
        "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');
      return html.replace(
        '<meta name="referrer"',
        `<meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer"`
      );
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/sugam-1905/',
  plugins: [react(), productionCspPlugin()],
  server: {
    port: 5173,
    open: !process.env.CI,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-qrcode': ['qrcode'],
          'i18n-data': ['./src/data/translations.js', './src/data/voiceTranslations.js'],
        },
      },
    },
  },
  test: {
    environment: 'happy-dom',
    setupFiles: './src/test/setup.js',
    globals: true,
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_PUBLISHABLE_KEY: '',
    },
  },
});

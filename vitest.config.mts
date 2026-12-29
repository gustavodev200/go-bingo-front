import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: [...configDefaults.exclude, 'e2e/**'],
    setupFiles: ['./vitest.setup.ts'],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.local',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      NEXT_PUBLIC_API_URL: 'http://api.test',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/contracts/**', 'src/components/ui/**', 'src/test/**', 'src/app/pwa-icons/**', 'src/app/sw.ts', 'src/app/serwist/**', 'src/app/global-error.tsx', 'src/features/game/scene3d/**/*.tsx', 'src/features/bomber/media/**', 'src/features/botao/media/**', 'src/features/snake/media/**', 'src/features/arena-brawl/media/**', 'src/app/**/layout.tsx', 'src/app/**/page.tsx', '**/*.test.{ts,tsx}', '**/*.d.ts', 'instrumentation*.ts', 'sentry.*.ts'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});

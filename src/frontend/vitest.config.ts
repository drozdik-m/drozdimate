import path from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import viteConfig from './vite.config.ts';

// Vitest ignores vite.config.ts once this file exists, so merge it to share the alias and SCSS load paths
export default mergeConfig(
  viteConfig,
  defineConfig({
    // keycloakTheme.test.ts reads the Keycloak theme CSS, which lives outside the frontend folder
    server: { fs: { allow: ['.', '../Drozdimate.AppHost/keycloak/themes'] } },
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'jsdom',
            setupFiles: ['src/test/setup.ts'],
            include: ['src/**/*.test.{ts,tsx}'],
            // Vitest blanks CSS outside this list: modules need real class names, token tests read ?raw sources
            css: {
              include: [/\.module\.scss$/, /\/styles\/tokens\/.+\.scss/, /\/keycloak\/themes\/.+\.css/],
            },
          },
        },
        {
          extends: true,
          // The plugin applies the preview and addon annotations itself; a second setProjectAnnotations call throws
          plugins: [storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') })],
          // Pre-bundled up front: a dependency discovered mid-run makes Vite reload the browser and fail that run
          optimizeDeps: {
            include: [
              '@base-ui/react/button',
              '@base-ui/react/checkbox',
              '@base-ui/react/field',
              '@base-ui/react/input',
              '@base-ui/react/menu',
              '@base-ui/react/merge-props',
              '@base-ui/react/number-field',
              '@base-ui/react/popover',
              '@base-ui/react/switch',
              '@base-ui/react/toast',
              '@base-ui/react/tooltip',
              '@base-ui/react/use-render',
              '@dnd-kit/dom',
              '@dnd-kit/helpers',
              '@dnd-kit/react',
              '@dnd-kit/react/sortable',
              'lucide-react',
              'storybook/test',
              'storybook/theming',
            ],
          },
          test: {
            name: 'storybook',
            browser: {
              enabled: true,
              headless: true,
              provider: playwright({}),
              instances: [{ browser: 'chromium' }],
            },
          },
        },
      ],
    },
  }),
);

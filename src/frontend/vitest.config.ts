import path from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import viteConfig from './vite.config.ts';

// Vitest ignores vite.config.ts once this file exists, so merge it to share the alias and SCSS load paths
export default mergeConfig(
  viteConfig,
  defineConfig({
    // keycloakTheme.test.ts reads the Keycloak theme CSS and texts.test.tsx, riskTexts.test.tsx, notes.test.tsx and todos.test.ts the texts of their specs; all live outside the frontend folder
    server: { fs: { allow: ['.', '../Drozdimate.AppHost/keycloak/themes', '../../specs/008-pert-estimates', '../../specs/012-project-risks', '../../specs/015-project-summary', '../../specs/016-readable-summary', '../../specs/018-modules-variants'] } },
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'jsdom',
            setupFiles: ['src/test/setup.ts'],
            // Page tests take seconds when every core is busy; the default of 5 s failed them at random
            testTimeout: 20_000,
            include: ['src/**/*.test.{ts,tsx}', 'eslint/**/*.test.ts'],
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
              '@base-ui/react/collapsible',
              '@base-ui/react/combobox',
              '@base-ui/react/field',
              '@base-ui/react/fieldset',
              '@base-ui/react/input',
              '@base-ui/react/menu',
              '@base-ui/react/merge-props',
              '@base-ui/react/popover',
              '@base-ui/react/radio',
              '@base-ui/react/radio-group',
              '@base-ui/react/select',
              '@base-ui/react/switch',
              '@base-ui/react/toast',
              '@base-ui/react/tooltip',
              '@base-ui/react/use-render',
              '@dnd-kit/dom',
              '@dnd-kit/helpers',
              '@dnd-kit/react',
              '@dnd-kit/react/sortable',
              '@tanstack/react-router',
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

import { glob, rm } from 'node:fs/promises';
import path from 'node:path';

import posthogRollupPlugin from '@posthog/rollup-plugin';
import babel from '@rolldown/plugin-babel';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { devtools as tanstackDevtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig, loadEnv, lazyPlugins, type Plugin } from 'vite-plus';

/**
 * Deletes all source maps from the build output after every plugin has written its bundle, so uploaded maps are never
 * served.
 *
 * @returns The plugin.
 */
function deleteSourceMaps(): Plugin {
  return {
    name: 'kijk:delete-source-maps',
    enforce: 'post',
    async closeBundle() {
      for (const directory of ['dist', '.output']) {
        for await (const file of glob('**/*.map', { cwd: directory })) {
          await rm(path.join(directory, file), { force: true });
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const sentryUpload = env.SENTRY_ENABLE === 'true';
  const posthogUpload = env.POSTHOG_ENABLE === 'true';
  return {
    build: {
      sourcemap: sentryUpload || posthogUpload ? 'hidden' : false,
    },
    optimizeDeps: {
      include: [
        '@clerk/tanstack-react-start',
        '@clerk/tanstack-react-start/legacy',
        '@clerk/tanstack-react-start > @clerk/react/internal',
        '@tanstack/charts',
        '@tanstack/charts/react',
        '@tanstack/charts/scales/band',
        '@tanstack/charts/scales/linear',
        '@tanstack/charts/tooltip',
        'd3-shape',
      ],
    },
    plugins: lazyPlugins(() => [
      // ViteDevTools({ builtinDevTools: false }),
      tanstackDevtools({
        removeDevtoolsOnBuild: true,
      }),
      nitro({ plugins: ['./src/server/railway-tracing.ts'] }),
      tanstackStart({
        router: {
          routeFileIgnorePattern: String.raw`\.(test|spec)\.[cm]?[jt]sx?$`,
        },
      }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      // Both tools upload the same source maps in `writeBundle`, and neither deletes them: Sentry's plugin is
      // `enforce: 'pre'` and runs before PostHog, so a deletion there would leave PostHog without maps.
      // `deleteSourceMaps` removes every map once all uploads are done.
      posthogRollupPlugin({
        host: env.POSTHOG_HOST,
        personalApiKey: env.POSTHOG_API_KEY ?? '',
        projectId: env.POSTHOG_PROJECT_ID,
        sourcemaps: { deleteAfterUpload: false, enabled: posthogUpload },
      }),
      sentryVitePlugin({
        authToken: env.SENTRY_AUTH_TOKEN,
        disable: env.SENTRY_ENABLE !== 'true',
        org: 'maxstue',
        project: 'kijk-client',
        telemetry: env.SENTRY_ENABLE_TELEMETRY === 'true',
      }),
      sentryUpload || posthogUpload ? deleteSourceMaps() : null,
    ]),
    resolve: {
      dedupe: ['react', 'react-dom', '@clerk/shared'],
      tsconfigPaths: true,
    },
    server: {
      port: 5004,
    },
  };
});

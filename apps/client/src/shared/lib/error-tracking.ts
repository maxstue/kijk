import * as Sentry from '@sentry/react';
import { posthog } from 'posthog-js';
import type { PostHog } from 'posthog-js';

import type { AppRouter } from '@/router';
import { config } from '@/shared/config/env';
import { getCookieConsent } from '@/shared/lib/cookie-consent';
import { sanitizeRouteName, scrubErrorEvent, scrubPosthogEvent } from '@/shared/lib/error-event-scrubber';

/** Name of the PostHog instance that only reports errors; analytics starts separately after consent. */
const ERRORS_INSTANCE = 'errors';

/**
 * Provider-neutral entry point for privacy-preserving error reporting. Sentry and PostHog are set up the same way: both
 * capture unhandled errors and rejections on their own, both receive manual captures from here, and both reduce every
 * error to technical diagnostics before it leaves the browser. Device details require analytics consent.
 */
class ErrorTrackingService {
  private posthogErrors?: PostHog;

  captureException(error: unknown) {
    Sentry.captureException(error);
    this.posthogErrors?.captureException(error);
  }

  init(router?: AppRouter) {
    const route = () => sanitizeRouteName(router?.state.matches.at(-1)?.fullPath);
    // Device details come from the SDKs themselves and are kept only with analytics consent.
    const withDevice = () => typeof window !== 'undefined' && getCookieConsent() === 'accepted';

    Sentry.init({
      dsn: config.SentryDsn,
      environment: config.Mode,
      integrations: (defaults) => defaults.filter((integration) => integration.name !== 'BrowserSession'),
      attachStacktrace: false,
      maxBreadcrumbs: 0,
      beforeBreadcrumb: () => null,
      release: config.Version,
      beforeSend: (event) => ({ ...scrubErrorEvent(event, withDevice()), tags: { route: route() } }),
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: {
          request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
          response: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
        },
        httpBodies: [],
        urlQueryParams: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user', '__clerk'] },
        genAI: { inputs: false, outputs: false },
        databaseQueryData: false,
        graphQL: { document: false, variables: false },
      },
    });

    this.initPosthog(route, withDevice);
  }

  private initPosthog(route: () => string, withDevice: () => boolean) {
    if (!config.PosthogKey || !config.PosthogUrl) {
      return;
    }

    this.posthogErrors = posthog.init(
      config.PosthogKey,
      {
        api_host: config.PosthogUrl,
        autocapture: false,
        before_send: (event) => {
          const clean = scrubPosthogEvent(event, withDevice());
          if (clean) {
            Object.assign(clean.properties, { route: route(), environment: config.Mode, release: config.Version });
          }
          return clean;
        },
        capture_exceptions: {
          capture_console_errors: false,
          capture_unhandled_errors: true,
          capture_unhandled_rejections: true,
        },
        capture_pageleave: false,
        capture_pageview: false,
        capture_performance: false,
        capture_heatmaps: false,
        capture_dead_clicks: false,
        // The default consent key is shared by project token, even between named instances.
        consent_persistence_name: 'kijk_errors_consent',
        disable_persistence: true,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_flags: true,
        person_profiles: 'never',
      },
      ERRORS_INSTANCE,
    );
  }
}

/** Provider-neutral entry point for privacy-preserving error reporting. */
const ErrorService = new ErrorTrackingService();

export { ErrorService };

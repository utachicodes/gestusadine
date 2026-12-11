import posthog from 'posthog-js';

// Env-only on purpose (#95): no secret fallback in source. The previously
// committed fallback key must be treated as exposed and rotated in PostHog;
// set VITE_POSTHOG_KEY in Vercel/local env to re-enable analytics.
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';

export function initPostHog() {
  if (typeof window === 'undefined') return;
  if (!POSTHOG_KEY) return;
  if (posthog.__loaded) return;

  const hasSecureContext = window.isSecureContext || location.hostname === 'localhost';

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    capture_pageview: false,
    capture_pageleave: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask]',
    },
    autocapture: true,
    opt_out_capturing_by_default: false,
    loaded: (ph) => {
      ph.register({ app: 'xamsadine' });
    },
  });

  if (!hasSecureContext) {
    posthog.opt_out_capturing();
    console.warn('[PostHog] Disabled: session recording requires a secure context (HTTPS).');
  }
}

export function capturePageView() {
  if (!POSTHOG_KEY) return;
  posthog.capture('$pageview');
}

export function identifyUser(userId: string, traits?: Record<string, unknown>) {
  if (!POSTHOG_KEY) return;
  posthog.identify(userId, traits);
}

export function resetUser() {
  if (!POSTHOG_KEY) return;
  posthog.reset();
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  if (!POSTHOG_KEY) return;
  posthog.capture('$exception', {
    $exception_message: error.message,
    $exception_type: error.name,
    $exception_stack: error.stack,
    ...context,
  });
}

export function captureEvent(event: string, properties?: Record<string, unknown>) {
  if (!POSTHOG_KEY) return;
  posthog.capture(event, properties);
}

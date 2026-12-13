import { definePlugin } from 'nitro';

/** Flushes the preloaded OpenTelemetry SDK (`instrumentation.mjs`) once Nitro has drained its HTTP requests. */
export default definePlugin((app) => {
  app.hooks.hook('close', async () => {
    const shutdown = Reflect.get(globalThis, Symbol.for('kijk.telemetry.shutdown')) as
      | (() => Promise<void>)
      | undefined;
    await shutdown?.();
  });
});

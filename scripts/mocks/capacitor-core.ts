// Fake @capacitor/core for scripts/test-cloud.mjs: pretends to be an iPhone and hands out fake plugins.
export type PluginListenerHandle = { remove: () => Promise<void> };

type Fakes = Record<string, unknown>;
const g = globalThis as unknown as { __fakes: Fakes };
g.__fakes ??= {};

export const Capacitor = {
  getPlatform: () => 'ios',
  isNativePlatform: () => true,
  isPluginAvailable: (name: string) => name in g.__fakes,
};

export function registerPlugin<T>(name: string): T {
  // Look the fake up on every call, so tests can swap it.
  return new Proxy({}, { get: (_t, k) => (g.__fakes[name] as Record<string | symbol, unknown>)[k] }) as T;
}

export const Haptics = { vibrate: async () => {} };

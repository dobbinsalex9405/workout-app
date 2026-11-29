import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type Mode = 'dark' | 'light' | 'system';
export type Accent = 'blue' | 'ember' | 'crimson' | 'emerald' | 'violet' | 'pink';

/** Swatch colors for the picker (each preset's main accent, as defined in styles.css). */
export const ACCENTS: { id: Accent; name: string; color: string }[] = [
  { id: 'blue', name: 'Electric', color: '#2f7bff' },
  { id: 'ember', name: 'Ember', color: '#ff6a1f' },
  { id: 'crimson', name: 'Crimson', color: '#f0334f' },
  { id: 'emerald', name: 'Emerald', color: '#16b67a' },
  { id: 'violet', name: 'Violet', color: '#8b5cff' },
  { id: 'pink', name: 'Pink', color: '#ff4fa3' },
];

const BG = { dark: '#030509', light: '#eef2f8' };

const systemLight = () => window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false;

/** Apply mode + accent to the page and the phone's status bar. Default: dark, Electric blue. */
export function applyTheme(mode: Mode, accent: Accent) {
  const light = mode === 'light' || (mode === 'system' && systemLight());
  const root = document.documentElement;
  if (light) root.dataset.mode = 'light';
  else delete root.dataset.mode;
  if (accent !== 'blue') root.dataset.accent = accent;
  else delete root.dataset.accent;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? BG.light : BG.dark);
  if (Capacitor.isNativePlatform()) {
    // Style.Dark = light text (for dark backgrounds); Style.Light = dark text.
    void StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') void StatusBar.setBackgroundColor({ color: light ? BG.light : BG.dark }).catch(() => {});
  }
}

/** Follow the phone's light/dark switch while "System" is picked. */
export function watchSystem(cb: () => void) {
  const mq = window.matchMedia?.('(prefers-color-scheme: light)');
  mq?.addEventListener?.('change', cb);
  return () => mq?.removeEventListener?.('change', cb);
}

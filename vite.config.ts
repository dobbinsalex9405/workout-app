import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BUILD_NUMBER is set by the cloud build (GitHub run number) so the app can check for newer releases.
// APP_STORE=1 marks the App Store / TestFlight build: updates come from the App Store there, so the
// GitHub/AltStore update checker is switched off (Apple doesn't allow pointing users to other installs).
export default defineConfig({
  plugins: [react()],
  // The laptop's web copy is shared through Tailscale Funnel (https://<laptop>.ts.net:10000).
  preview: { allowedHosts: ['.ts.net'] },
  define: {
    __BUILD__: JSON.stringify(Number(process.env.BUILD_NUMBER ?? 0)),
    __STORE__: JSON.stringify(process.env.APP_STORE === '1'),
  },
});

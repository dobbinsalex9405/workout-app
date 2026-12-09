// Tests the iCloud backup rules (src/cloudBackup.ts) and the rest-timer alert (src/restAlert.ts)
// in a real browser (IndexedDB), with the native iCloud / notification plugins replaced by fakes.
//   node scripts/test-cloud.mjs        (needs Microsoft Edge and the playwright npx cache)
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const PW = process.env.PLAYWRIGHT_DIR ?? 'C:/Users/dobbi/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright';
const { chromium } = createRequire(import.meta.url)(PW);

const dir = mkdtempSync(join(tmpdir(), 'cloud-test-'));
const out = join(dir, 'harness.js');
const mock = (name) => resolve(`scripts/mocks/${name}.ts`);
await build({
  entryPoints: ['scripts/mocks/harness.ts'],
  bundle: true,
  format: 'iife',
  outfile: out,
  logLevel: 'error',
  plugins: [
    {
      name: 'native-fakes',
      setup(b) {
        b.onResolve({ filter: /^@capacitor\/core$/ }, () => ({ path: mock('capacitor-core') }));
        b.onResolve({ filter: /^@capacitor\/local-notifications$/ }, () => ({ path: mock('local-notifications') }));
        b.onResolve({ filter: /^@capacitor\/haptics$/ }, () => ({ path: mock('capacitor-core') }));
      },
    },
  ],
});
const code = readFileSync(out, 'utf8');
rmSync(dir, { recursive: true, force: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.route('http://myoforge.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>test</title>' }));
await page.goto('http://myoforge.test/');
page.on('console', (m) => m.type() === 'error' && console.log('  [page]', m.text()));
await page.addScriptTag({ content: code });
const results = await page.evaluate(() => window.runTests());
await browser.close();

let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `  -> ${r.detail}`}`);
  if (!r.ok) failed++;
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

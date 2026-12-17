// Smoke test of the built app (CI, before deploy): serves dist/ under the path GitHub Pages uses, opens every example
// sketch in src/test/fixtures through the file picker (as a person would, not through the storage format), and for
// each variant shows the plan, 3D, Tilbud and Arbeidsordre. Fails on any page error or console error, and saves a
// screenshot of where it failed in smoke-failures/.
//
//   node scripts/smoke.mjs [dist] [base]      base defaults to BASE_PATH or /
import { mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { serve } from './lib/serve.mjs';

const dist = resolve(process.argv[2] ?? 'dist');
const base = process.argv[3] ?? process.env.BASE_PATH ?? '/';
const FIXTURES = resolve('src/test/fixtures');
const OUT = resolve('smoke-failures');

const server = await serve(dist, base);
const url = `http://127.0.0.1:${server.address().port}${base}`;
// Software WebGL, so the 3D view draws without a GPU
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const files = readdirSync(FIXTURES)
  .filter((f) => f.endsWith('.json'))
  .sort();
let failed = 0;

for (const file of files) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`sidefeil: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`konsoll: ${m.text()}`));
  let step = 'last';
  try {
    await page.goto(url);
    await page.waitForSelector('.band', { timeout: 15000 });
    step = 'åpne fil';
    const chooser = page.waitForEvent('filechooser');
    await page.getByTitle('Åpne fil').click();
    await (await chooser).setFiles(join(FIXTURES, file));
    await page
      .getByRole('status')
      .filter({ hasText: `Åpnet ${file}` })
      .waitFor({ timeout: 10000 });
    const tabs = page.getByRole('tablist', { name: 'Varianter' }).first().getByRole('tab');
    const n = Math.max(1, await tabs.count());
    for (let i = 0; i < n; i++) {
      step = `variant ${i + 1}: plan`;
      await page.locator('.navb', { hasText: 'Standskisse' }).click();
      if ((await tabs.count()) > 1) await tabs.nth(i).click();
      await page.waitForSelector('svg');
      step = `variant ${i + 1}: 3D`;
      await page.getByText('3D', { exact: true }).first().click();
      await page.waitForSelector('canvas', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.getByText('Plan', { exact: true }).first().click();
      for (const name of ['Tilbud', 'Arbeidsordre']) {
        step = `variant ${i + 1}: ${name}`;
        await page.locator('.navb', { hasText: name }).click();
        await page.waitForTimeout(300);
      }
    }
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(`ok   ${file}`);
  } catch (e) {
    failed++;
    console.log(`FEIL ${file} (${step}): ${e.message}`);
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, `${file}.png`) }).catch(() => {});
  }
  await page.close();
}
await browser.close();
server.close();
console.log(failed ? `${failed} av ${files.length} skisser feilet` : `alle ${files.length} skisser ok`);
process.exit(failed ? 1 : 0);

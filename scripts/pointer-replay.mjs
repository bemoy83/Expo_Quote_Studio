// Pointer proof for refactoring the plan (docs/kodekart.md). Run by hand against main on a PR that touches the plan's
// pointer handling (plan/pointer/). CI plays it on every push (job replay), so a step that no longer does what it says
// (CHANGES, SAME: a tool renamed or moved under the script) turns CI red at once.
//
//   node scripts/pointer-replay.mjs run <dist> <out.json>   play the presses and drags on a built app
//   node scripts/pointer-replay.mjs compare <a.json> <b.json>
//
// Each scenario loads an example sketch from src/test/fixtures, picks tools in the dock and quick picks, and clicks
// and drags in the plan in model coordinates: walls, doors, inner beams, rooms, furniture, tiles, engangsteppe (the
// brush), the textile brush, motifs, drag and drop from Profilering, and press, hold and release (or Escape) for
// doors, decals and furniture. After each step it records a hash of the
// sketch stored in localStorage, the open drawer, what is selected (the plan's data-selection), the cursor, the pen in
// the dock, where the last piece of furniture stands, the last door's swing and hinge, the selection pill, the drawer's
// height, and the toast. Compare checks all but the toast (and the selection, pill and height only when both runs have
// them: older builds do not show them);
// the toast only depends on timing (it times out), so a toast difference is listed but does not fail.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { serve } from './lib/serve.mjs';
const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'compare') {
  const [a, b] = args.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  let bad = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? {},
      y = b[i] ?? {};
    const late = ['sel', 'pill', 'frame'];
    const off = ['step', 'sketch', 'changed', 'drawer', 'frame', 'sel', 'pill', 'cursor', 'pen', 'last', 'door'].filter(
      (k) => x[k] !== y[k] && (!late.includes(k) || (x[k] != null && y[k] != null)),
    );
    if (off.length) {
      bad++;
      console.log(`AVVIK ${x.step ?? y.step}: ${off.map((k) => `${k} ${x[k]} ≠ ${y[k]}`).join(', ')}`);
    } else if (x.toast !== y.toast) console.log(`(toast ulik i tid) ${x.step}`);
  }
  console.log(bad ? `${bad} av ${a.length} steg avviker` : `Alle ${a.length} steg er like`);
  process.exit(bad ? 1 : 0);
}
if (cmd !== 'run' || args.length < 2) {
  console.log('Bruk: node scripts/pointer-replay.mjs run <dist> <out.json> | compare <a.json> <b.json>');
  process.exit(1);
}
const dist = resolve(args[0]);
const repo = resolve(new URL('..', import.meta.url).pathname);
// The path the app is built for: / by hand, /<repo>/ in CI (BASE_PATH, as smoke.mjs)
const base = process.env.BASE_PATH ?? '/';
const server = await serve(dist, base);
const url = `http://127.0.0.1:${server.address().port}${base}`;
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const hash = (s) =>
  createHash('sha1')
    .update(s ?? '')
    .digest('hex')
    .slice(0, 10);
const out = [];
/** Steps that must change the stored sketch, and steps that must leave it as it is; steps in neither are not checked. */
const CHANGES = new Set([
  'tegn vegg',
  'tegn vegg 2',
  'dra vegg',
  'visk vegg',
  'dør på åpen side',
  'dra dør',
  'dra takdrager øy',
  'tegn takdrager',
  'dra takdrager',
  'visk takdrager',
  'flytt rom',
  'dra romside',
  'dra romside 2',
  'grep romhjørne',
  'grep romside Shift 250',
  'vegg-penn romhjørne',
  'vegg-penn flyttegrep rom',
  'dørgrep Shift 250',
  'dørpenn Shift 250',
  'dra romvegg',
  'dra møbel',
  'sett møbel',
  'fliser',
  'visk fliser',
  'fyll område',
  'fyll stand',
  'kost ny farge på bane',
  'tekstil på vegg',
  'tekstil fritt',
  'tekstil klikk setter 1 m',
  'flytt frittstående',
  'visk frittstående',
  'motiv på vegg',
  'dra motiv inn',
  'visk motiv',
  'dør klikk etter Esc',
  'dør trykk dra til motsatt side slipp',
  'dør trykk i andre halvdel dra ut slipp',
  'møbel trykk flytt slipp',
  'tast slett møbel',
  'tast angre',
  'tast gjør om',
  'tast M og sett møbel',
  'tast E og visk',
  'tast slett dør',
  'tast slett fyll',
  'tast slett frittstående',
  'tast slett tekstil på vegg',
  'tast slett rom',
  'tast slett takdrager',
  'tast R roterer møbel',
  'pille bytt variant møbel',
  'tast R roterer frittstående',
  'pille roter frittstående',
  'vegg farger plate',
  'vegg dra farger plater',
  'endegrep vegg ut',
  'endegrep vegg Shift 250',
  'endegrep tekstil inn',
  'rotergrep 90',
  'rotergrep Shift 45',
  'rotergrep disk 90',
  'grep side ut',
  'grep side inn',
  'grep hjørne',
  'grep Shift 250',
  'flyttegrep med pensel',
]);
const SAME = new Set([
  'klikk vegg',
  'klikk tomt gulv',
  'visk standvegg',
  'dør i standvegg',
  'klikk dør',
  'klikk takdrager',
  'klikk rom',
  'klikk L-rom',
  'grep velg rom',
  'vegg-penn beholder valgt rom',
  'velg dør i rom',
  'klikk romvegg',
  'klikk møbel',
  'velg fyll i stand',
  'velg fyll',
  'tekstil klikk på vegg med tekstil',
  'klikk frittstående',
  'tast slett standvegg',
  'motiv tomt',
  'dra motiv tomt',
  'dør trykk dra bort slipp',
  'dør trykk Esc slipp',
  'dør trykk dra 1,2 m ut slipp',
  'dekal trykk dra bort slipp',
  'dekal trykk Esc slipp',
  'møbel trykk Esc slipp',
  'tast Escape og klikk møbel',
  'tast Escape fra dør',
  'tast Escape fra fyll',
  'vegg dra farger plater Esc avbryter',
  'endegrep velg vegg',
  'endegrep velg tekstil',
  'rotergrep velg ståbord',
  'grep velg disk',
  'grep velg L-disk',
  'pensel velger disk',
  'klikk flyttegrep',
]);
const wrong = [];
let page, name, prev;
async function open(fixture) {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  name = fixture;
  const text = readFileSync(join(repo, 'src/test/fixtures', fixture + '.json'), 'utf8');
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('r')) {
      localStorage.clear();
      localStorage.setItem('expo-quote-studio.sketch', s);
      sessionStorage.setItem('r', '1');
    }
  }, text);
  // Whether the selection pill was on screen at any moment since the flag was last cleared (a double click shows it too: it is two clicks)
  await page.addInitScript(() => {
    window.__pillSeen = false;
    new MutationObserver(() => {
      if (document.querySelector('.sel-pill')) window.__pillSeen = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(url);
  await page.getByRole('radio', { name: 'Plan' }).click();
  await page.locator('svg.plan-svg').first().waitFor();
  await page.waitForTimeout(1200);
  prev = await page.evaluate(() => localStorage.getItem('expo-quote-studio.sketch'));
}
const at = (x, y) =>
  page
    .locator('svg.plan-svg')
    .first()
    .evaluate(
      (svg, [x, y]) => {
        const p = svg.createSVGPoint();
        p.x = x;
        p.y = y;
        const s = p.matrixTransform(svg.getScreenCTM());
        return { x: s.x, y: s.y };
      },
      [x, y],
    );
async function press(x, y) {
  const a = await at(x, y);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(250);
}
async function drag(x0, y0, x1, y1, steps = 10) {
  const a = await at(x0, y0),
    b = await at(x1, y1);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let k = 1; k <= steps; k++) await page.mouse.move(a.x + ((b.x - a.x) * k) / steps, a.y + ((b.y - a.y) * k) / steps);
  await page.mouse.up();
  await page.waitForTimeout(250);
}
/** Press at x0, y0 and hold while moving to x1, y1; then release, or Escape first and then release. */
async function hold(x0, y0, x1, y1, end = 'up') {
  const a = await at(x0, y0),
    b = await at(x1, y1);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(a.x + ((b.x - a.x) * k) / 8, a.y + ((b.y - a.y) * k) / 8);
  if (end === 'escape') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
  await page.mouse.up();
  await page.waitForTimeout(250);
}
const tool = async (n) => {
  await page.locator(`.dock-tools [aria-label="${n}"]`).click();
  await page.waitForTimeout(150);
};
async function record(step) {
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => localStorage.getItem('expo-quote-studio.sketch'));
  const drawer = await page.evaluate(() =>
    [...document.querySelectorAll('section.wall-drawer')]
      .map((e) => e.getAttribute('aria-label') + ':' + (e.querySelector('.wd-head')?.textContent ?? ''))
      .join('|'),
  );
  const toast = await page.evaluate(() => document.querySelector('.toast')?.textContent ?? '');
  const cursor = await page.evaluate(() => document.querySelector('svg.plan-svg').style.cursor);
  const sel = await page.evaluate(() => document.querySelector('svg.plan-svg').getAttribute('data-selection'));
  const frame = await page.evaluate(() => document.querySelector('.drawer-frame')?.className.replace('drawer-frame', '').trim() ?? null);
  const pill = await page.evaluate(() => (document.querySelector('.sel-pill') ? document.querySelector('.sel-pill').getAttribute('aria-label') : null));
  const pen = await page.evaluate(() => document.querySelector('.dock-tools [aria-pressed=true]')?.getAttribute('aria-label') ?? '');
  // The last piece of furniture, to see where a release put it
  const o = JSON.parse(s ?? '{}').varianter?.[0]?.objects?.at(-1);
  const last = o ? `${o.product}@${o.x.toFixed(2)},${o.y.toFixed(2)}` : '';
  // The last door or curtain: where it stands, swing and hinge as stored (empty = the default)
  const d = JSON.parse(s ?? '{}').varianter?.[0]?.doors?.at(-1);
  const door = d ? `${d.from}–${d.to} swing ${d.swing ?? ''} hinge ${d.hinge ?? ''}` : '';
  out.push({ step: `${name} ${step}`, sketch: hash(s), changed: s !== prev, drawer, frame, sel, pill, toast, cursor, pen, last, door });
  // A step that should change the sketch and does not (or the other way) no longer tries what it says: the app has
  // moved on under the script. Said at the end, and the run fails
  const want = CHANGES.has(step) ? true : SAME.has(step) ? false : null;
  if (want !== null && want !== (s !== prev)) wrong.push(`${name} ${step}: ${want ? 'endret ikke skissen' : 'endret skissen'}`);
  prev = s;
}
const close = () => page.close();

// Walls: draw, drag, click, erase (also the locked stand wall), door
await open('01-hjorne-arrangor');
await tool('Flex');
await page.locator('.q-sw').first().click();
await drag(2, 1, 2, 3);
await record('tegn vegg');
await drag(4, 1, 4, 3);
await record('tegn vegg 2');
await tool('Velg');
await drag(2, 2, 3.2, 2);
await record('dra vegg');
await press(3, 1.5);
await record('klikk vegg');
await press(5, 3.5);
await record('klikk tomt gulv');
await tool('Tøm');
await drag(4, 1, 4, 3);
await record('visk vegg');
await drag(0, 1, 0, 3);
await record('visk standvegg');
await tool('Flex');
await page.locator('.q-btn[aria-label="Dør"]').click();
await press(3, 4);
await record('dør på åpen side');
await press(0, 1.5);
await record('dør i standvegg');
await tool('Velg');
await press(3, 4);
await record('klikk dør');
await drag(3, 4, 4.2, 4);
await record('dra dør');
await close();

// Inner beams: draw, drag, click, erase
await open('04-oy-takdrager');
await tool('Velg');
await drag(4, 3, 4, 4.1);
await record('dra takdrager øy');
await tool('Flex');
await page.locator('.q-btn[aria-label="Takdrager"]').click();
await drag(1, 1, 7, 1);
await record('tegn takdrager');
await tool('Velg');
await press(3, 1);
await record('klikk takdrager');
await drag(3, 1, 3, 2.1);
await record('dra takdrager');
await tool('Tøm');
await drag(1, 2, 7, 2);
await record('visk takdrager');
await close();

// Rooms: move by the floor, resize a side, click a side
await open('03-rom');
await tool('Velg');
await press(7, 1);
await record('klikk rom');
await drag(7, 1, 6, 2.2);
await record('flytt rom');
await press(1, 2);
await record('klikk L-rom');
await drag(2, 2, 2.9, 2);
await record('dra romside');
await drag(3, 0.5, 4.1, 0.5);
await record('dra romside 2');
// Grips on the selected room (R5, the shared grip system): a box corner, a side grip with Shift
await press(7, 1);
await record('grep velg rom');
await drag(6, 2, 5, 3.1);
await record('grep romhjørne');
await page.keyboard.down('Shift');
await drag(5.5, 3, 5.5, 3.6);
await page.keyboard.up('Shift');
await record('grep romside Shift 250');
await close();
// The chosen room keeps its grips with the Flex pen (R8, Bjørn 15.11.2026: as on a counter), its move grip under its name
await open('03-rom');
await tool('Velg');
await press(7, 1);
await tool('Flex');
await record('vegg-penn beholder valgt rom');
await drag(6, 2, 5, 3.1);
await record('vegg-penn romhjørne');
await drag(6.5, 2, 6.5, 3.1);
await record('vegg-penn flyttegrep rom');
await close();
// The grip of a chosen door moves it along its wall, in 250 with Shift (D8): the wall is laid out round it
await open('03-rom');
await tool('Velg');
await press(2, 1.5);
await record('velg dør i rom');
await page.keyboard.down('Shift');
await drag(2, 1.5, 2, 1.8);
await page.keyboard.up('Shift');
await record('dørgrep Shift 250');
await drag(2, 1.75, 2, 2.6);
await record('dørgrep forbi enden');
// The door pen with Shift puts a new door in 250 along a wall (D8)
await tool('Flex');
await page.locator('.q-btn[aria-label="Dør"]').click();
await page.keyboard.down('Shift');
await press(6.05, 1.2);
await page.keyboard.up('Shift');
await record('dørpenn Shift 250');
await close();
await open('02-hjorne-utstiller');
await tool('Velg');
await drag(4, 1, 3, 1);
await record('dra romvegg');
await press(5, 2);
await record('klikk romvegg');
await close();

// Furniture: drag, place, erase
await open('10-mobler-utstyr');
await tool('Velg');
await drag(1, 1, 2, 1.6);
await record('dra møbel');
await press(2.5, 1.5);
await record('klikk møbel');
await tool('Møbel');
await page.locator('.q-obj').first().click();
await press(3, 0.6);
await record('sett møbel');
await press(0.2, 0.2);
await record('sett møbel trangt');
await close();

// Floor: tiles, then the engangsteppe brush (one brush since #162: drag fills an area, a click on free floor fills all
// free floor, a click on a lane of another colour recolours it)
await open('01-hjorne-arrangor');
await tool('Gulv');
await page.locator('.q-btn:has(.q-floor)').nth(0).click();
await page.locator('.q-sw').nth(1).click();
await drag(0.5, 0.5, 3.5, 2.5);
await record('fliser');
await tool('Tøm');
await drag(1, 1, 2, 1);
await record('visk fliser');
await close();
// The engangsteppe brush on a stand without floor (01 is covered in tiles, so it has no free floor to fill)
await open('09-dekor');
await tool('Gulv');
await page.locator('.q-btn:has(.q-floor)').nth(1).click();
await page.locator('.q-sw').nth(0).click();
await drag(0.5, 0.5, 3.5, 2);
await record('fyll område');
await press(4.5, 2.5);
await record('fyll stand');
await page.locator('.q-sw').nth(1).click();
await press(1, 1);
await record('kost ny farge på bane');
await tool('Velg');
await press(1, 1);
await record('velg fyll i stand');
await close();
await open('07-engangsteppe');
await tool('Velg');
await press(1, 1);
await record('velg fyll');
await close();

// Textile (the Fabric pen): a stroke along a free stretch of wall, a free stroke, a click (1 m from the point), a click
// on a face that has textile; move a free one, click it, erase it. Then motif click and drag from Profilering
await open('08-tekstil');
await tool('Fabric');
await drag(0.15, 3.2, 0.15, 4.8);
await record('tekstil på vegg');
await drag(1, 2, 1, 4);
await record('tekstil fritt');
await press(4, 4);
await record('tekstil klikk setter 1 m');
await press(1.5, 0.15);
await record('tekstil klikk på vegg med tekstil');
await tool('Velg');
await drag(1, 3, 1.5, 3);
await record('flytt frittstående');
await press(1.5, 3);
await record('klikk frittstående');
await tool('Tøm');
await press(1.5, 3);
await record('visk frittstående');
await close();
await open('09-dekor');
await tool('Profilering');
await page.locator('.q-motif').first().click();
await press(1.5, 0.1);
await record('motiv på vegg');
await press(3, 2);
await record('motiv tomt');
async function dropOn(src, x, y) {
  const svg = page.locator('svg.plan-svg').first();
  const q = await at(x, y);
  const pos = await svg.evaluate((el, p) => {
    const r = el.getBoundingClientRect();
    return { x: p.x - r.left, y: p.y - r.top };
  }, q);
  await src.dragTo(svg, { targetPosition: pos });
  await page.waitForTimeout(300);
}
await page.locator('nav [aria-label="Profilering"], button', { hasText: 'Profilering' }).first().click();
await page.waitForTimeout(300);
await dropOn(page.locator('.gfx-grid .gfx').nth(1), 3.5, 0.15);
await record('dra motiv inn');
await dropOn(page.locator('.gfx-grid .gfx').nth(2), 4, 2);
await record('dra motiv tomt');
// Dropping a textile from Profilering is left out: the Tekstil pen's row (#214) lies under the selection pill here
await tool('Tøm');
await press(1.5, 0.1);
await record('visk motiv');
await close();

// Press shows, release stores (pointer/place.ts, docs/forhandsvisning.md): dragged off the target or Escape stores
// nothing and keeps the pen; furniture follows the pointer and lands where it is released
await open('01-hjorne-arrangor');
await tool('Flex');
await page.locator('.q-btn[aria-label="Dør"]').click();
await hold(3, 1.5, 5, 3.5);
await record('dør trykk dra bort slipp');
await hold(3, 1.5, 3, 1.5, 'escape');
await record('dør trykk Esc slipp');
await press(3, 1.5);
await record('dør klikk etter Esc');
await close();
// A door turns toward the pointer before release: swing side and hinge end; dragged past the leaf's reach, nothing
await open('01-hjorne-arrangor');
await tool('Flex');
await page.locator('.q-btn[aria-label="Dør"]').click();
await hold(3, 1.3, 3.5, 1.3);
await record('dør trykk dra til motsatt side slipp');
await hold(3, 1.8, 2.5, 1.8);
await record('dør trykk i andre halvdel dra ut slipp');
await hold(3, 1.5, 4.2, 1.5);
await record('dør trykk dra 1,2 m ut slipp');
await close();
await open('09-dekor');
await tool('Profilering');
await page.locator('.q-motif').first().click();
await hold(1.5, 0.1, 3, 2);
await record('dekal trykk dra bort slipp');
await hold(1.5, 0.1, 1.5, 0.1, 'escape');
await record('dekal trykk Esc slipp');
await close();
await open('10-mobler-utstyr');
await tool('Møbel');
await page.locator('.q-obj').first().click();
await hold(3, 0.6, 2, 2.6);
await record('møbel trykk flytt slipp');
await hold(3, 0.6, 3, 0.6, 'escape');
await record('møbel trykk Esc slipp');
await close();

// Keyboard (useShortcuts): Delete on each kind of selection, Escape from a door, R on a lane, undo and redo, dock keys and P
const key = async (k) => {
  await page.keyboard.press(k);
  await page.waitForTimeout(150);
};
await open('10-mobler-utstyr');
await tool('Velg');
await press(2.5, 1.5);
await key('Delete');
await record('tast slett møbel');
await key('Control+z');
await record('tast angre');
await key('Control+Shift+z');
await record('tast gjør om');
await key('m');
await press(3, 0.6);
await record('tast M og sett møbel');
await key('Escape');
await press(1, 1);
await record('tast Escape og klikk møbel');
await key('s');
await key('v');
await key('p');
await press(2, 2.6);
await record('tast S V P og sett');
await key('e');
await press(1, 1);
await record('tast E og visk');
await close();
await open('01-hjorne-arrangor');
await tool('Flex');
await page.locator('.q-btn[aria-label="Dør"]').click();
await press(3, 4);
await tool('Velg');
await press(3, 4);
await record('tast klikk dør');
await key('Escape');
await record('tast Escape fra dør');
await press(3, 4);
await key('Backspace');
await record('tast slett dør');
await close();
await open('07-engangsteppe');
await tool('Velg');
await press(1, 1);
await key('Delete');
await record('tast slett fyll');
await close();
await open('07-engangsteppe');
await tool('Velg');
await press(1, 1);
await key('Escape');
await record('tast Escape fra fyll');
await close();
await open('08-tekstil');
await tool('Velg');
await press(4.5, 3);
await key('Delete');
await record('tast slett frittstående');
await press(3, 0.08);
await key('Delete');
await record('tast slett tekstil på vegg');
await close();
await open('09-dekor');
await tool('Velg');
// A decal is chosen in the drawer, not in the plan: Delete on the chosen stand wall removes nothing (it is locked)
await press(0, 2.5);
await key('Delete');
await record('tast slett standvegg');
await close();
await open('03-rom');
await tool('Velg');
await press(7, 1);
await key('Delete');
await record('tast slett rom');
await close();
await open('04-oy-takdrager');
await tool('Velg');
await press(2, 3);
await key('Delete');
await record('tast slett takdrager');
await close();

// Click rules (docs/pille-og-skuff.md): a click selects without the drawer and shows the pill at once, a second click
// keeps it, a double click is just two clicks; Detaljer in the pill opens the drawer; with the drawer open a click on another
// wall switches it, on furniture or empty floor closes it
async function dbl(x, y) {
  const a = await at(x, y);
  await page.mouse.dblclick(a.x, a.y);
  await page.waitForTimeout(250);
}
async function more(x, y) {
  await press(x, y);
  const m = page.locator('.sel-pill [aria-label="Detaljer"]');
  if (await m.count()) await m.click();
  await page.waitForTimeout(250);
}
await open('10-mobler-utstyr');
await tool('Velg');
await press(2.5, 1.5);
await record('regel klikk møbel');
await press(2.5, 1.5);
await record('regel klikk møbel igjen');
await press(2.5, 1.5);
await press(-0.5, -0.5);
await record('regel klikk utenfor standen');
await close();
await open('02-hjorne-utstiller');
await tool('Velg');
await press(2, 0);
await record('regel klikk standvegg');
await press(2, 0);
await record('regel klikk standvegg igjen');
await press(2, 0);
await press(1.5, 3.5);
await record('regel klikk tomt gulv');
await more(2, 0);
await record('regel Mer vegg');
await press(6, 3);
await record('regel skuff åpen klikk annen vegg');
await press(6, 3);
await record('regel skuff åpen klikk samme vegg');
await press(1.5, 3.5);
await record('regel skuff åpen klikk tomt gulv');
await more(2, 0);
await key('Escape');
await record('regel skuff åpen Esc');
await close();
// The pill: Detaljer opens the drawer; a double click only selects, and the pill shows
await open('02-hjorne-utstiller');
await tool('Velg');
await press(2, 0);
await page.waitForTimeout(300);
await record('pille vegg');
const mer = page.locator('.sel-pill [aria-label="Detaljer"]');
if (await mer.count()) await mer.click();
await page.waitForTimeout(250);
await record('pille Mer åpner skuffen');
await key('Escape');
await page.evaluate(() => {
  window.__pillSeen = false;
});
await dbl(6, 3);
await record(`regel dobbeltklikk vegg er to klikk (velg og slipp), pillen sett ${await page.evaluate(() => window.__pillSeen)}`);
await close();
// The drawer in two heights: Detaljer opens it in detail; the edge switches by a click or a drag
await open('09-dekor');
await tool('Velg');
await more(2.5, 0);
await record('skuff Mer åpner i detalj');
const edge = page.locator('.drawer-handle');
if (await edge.count()) await edge.click();
await page.waitForTimeout(250);
await record('skuff klikk kanten gir kompakt');
if (await edge.count()) {
  const h = await edge.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + 7);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2, h.y - 60, { steps: 5 });
  await page.mouse.up();
}
await page.waitForTimeout(250);
await record('skuff dra kanten opp gir detalj');
await press(0, 2.5);
await record('skuff klikk annen vegg i kartet bytter, samme høyde');
await key('Escape');
await press(2.5, 0);
await page.waitForTimeout(300);
const mer2 = page.locator('.sel-pill [aria-label="Detaljer"]');
if (await mer2.count()) await mer2.click();
await page.waitForTimeout(250);
await record('skuff Mer åpner i detalj');
await close();

// Turning (R and the pill) and swapping a variant of furniture; turning a frittstående tekstilvegg
await open('10-mobler-utstyr');
await tool('Velg');
await press(3, 2.2);
await key('r');
await record('tast R roterer møbel');
await press(1, 1);
await page.waitForTimeout(300);
const white = page.locator('.sel-pill .q-sw').nth(1);
if (await white.count()) await white.click();
await page.waitForTimeout(250);
await record('pille bytt variant møbel');
await close();
await open('08-tekstil');
await tool('Velg');
await press(4.5, 3);
await key('r');
await record('tast R roterer frittstående');
await page.waitForTimeout(300);
const rot = page.locator('.sel-pill [aria-label="Roter"]');
if (await rot.count()) await rot.click();
await page.waitForTimeout(250);
await record('pille roter frittstående');
await close();
await open('10-mobler-utstyr');
await tool('Velg');
await more(2.5, 1.5);
await record('regel Mer møbel');
await more(2, 0);
await press(2.5, 1.5);
await record('regel skuff åpen klikk møbel');
await close();
await open('08-tekstil');
await tool('Velg');
await press(4.5, 3);
await record('regel klikk frittstående');
await press(4.5, 3);
await record('regel klikk frittstående igjen');
await more(4.5, 3);
await record('regel Mer frittstående');
await press(1.5, 2);
await record('regel skuff åpen klikk tomt gulv');
await close();

// The wall pen on walls that stand: a click colours one plate, a drag along the wall several, Esc cancels the drag
await open('01-hjorne-arrangor');
await tool('Flex');
await page.locator('.q-sw').nth(2).click();
await press(1.5, 0);
await record('vegg farger plate');
await drag(0.5, 0, 2.5, 0);
await record('vegg dra farger plater');
await page.locator('.q-sw').nth(3).click();
await hold(0.5, 0, 2.5, 0, 'escape');
await record('vegg dra farger plater Esc avbryter');
await close();

// End grips on a free inner wall and a free textile wall (V13, X12): out a metre, in 250 with Shift, a textile shortened
await open('05-takdrager-av');
await tool('Velg');
await press(2, 2);
await record('endegrep velg vegg');
await drag(2, 3, 2, 3.7);
await record('endegrep vegg ut');
await page.keyboard.down('Shift');
await drag(2, 1, 2, 1.3);
await page.keyboard.up('Shift');
await record('endegrep vegg Shift 250');
await close();
await open('08-tekstil');
await tool('Velg');
await press(4.5, 3);
await record('endegrep velg tekstil');
await drag(5.5, 3, 4.4, 3);
await record('endegrep tekstil inn');
await close();

// The turn grip out from the bottom right corner (Bjørn 15.11.2026): 90° a step, 15° with Shift; a counter by quarters
await open('10-mobler-utstyr');
await tool('Velg');
await press(3, 2.2);
await record('rotergrep velg ståbord');
await drag(3.6, 2.8, 2.15, 2.8);
await record('rotergrep 90');
await page.keyboard.down('Shift');
await drag(3.6, 2.8, 3, 3.05);
await page.keyboard.up('Shift');
await record('rotergrep Shift 45');
await press(1.2, 2.5);
await drag(1.95, 3, 0.7, 3.25);
await record('rotergrep disk 90');
await close();

// Grips of a chosen counter of Disker og podier (K14, the shared grip system): side out, side in, a box corner, Shift
await open('13-disker-og-podier');
await tool('Velg');
await press(1.5, 1.5);
await record('grep velg disk');
await drag(2.01, 1.5, 2.6, 1.5);
await record('grep side ut');
await drag(1.5, 0.99, 1.5, 1.3);
await record('grep side inn');
await press(3.5, 1.5);
await record('grep velg L-disk');
await drag(4.76, 0.74, 5.3, 0.3);
await record('grep hjørne');
await page.keyboard.down('Shift');
await drag(3.24, 1.25, 2.9, 1.25);
await page.keyboard.up('Shift');
await record('grep Shift 250');
// The move grip in the middle of the first section, also with the pen of Disker og podier (Bjørn 15.11.2026)
await tool('Disker og podier');
await press(6.5, 3);
await record('pensel velger disk');
await drag(6.5, 3.75, 6.5, 2.75);
await record('flyttegrep med pensel');
await press(6.5, 2.75);
await record('klikk flyttegrep');
await close();

writeFileSync(args[1], JSON.stringify(out, null, 1) + '\n');
console.log(`${out.length} steg skrevet til ${args[1]}`);
await browser.close();
server.close();
if (wrong.length) {
  console.log(`${wrong.length} steg prøver ikke lenger det de sier:\n${wrong.map((w) => '  ' + w).join('\n')}`);
  process.exit(1);
}

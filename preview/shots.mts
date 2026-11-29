import { chromium } from '/workspace/cognizant-agenticweb/reloop/node_modules/playwright/index.mjs';
import { solve, generate } from '../src/shared/puzzle.ts';

const out = process.argv[2] ?? '/workspace/reddit-gotd/shots';
const date = process.argv[3] ?? '2026-12-07';
const base = 'http://127.0.0.1:5199';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 400, height: 720 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(`${base}/splash.html?date=${date}`);
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/01-splash.png` });

await page.goto(`${base}/game.html?date=${date}`);
await page.waitForSelector('.board');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/02-start-hint.png` });

const p = generate(date);
const sol = solve(p, p.par)!;
const entries = Object.entries(sol);
const tiles = page.locator('g.tile');
for (const [k, [i, m]] of entries.entries()) {
  await tiles.nth(Number(i)).click();
  if (m === '\\') await tiles.nth(Number(i)).click();
  await page.waitForTimeout(350);
  if (k === entries.length - 2) await page.screenshot({ path: `${out}/03-mid.png` });
}
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/04-lit.png` });
await page.waitForSelector('.result', { timeout: 8000 });
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/05-result.png`, fullPage: true });

await page.getByRole('button', { name: 'Past harbors' }).click();
await page.waitForSelector('.logbook li');
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/07-archive.png` });
await page.locator('.logbook li button').nth(1).click();
await page.waitForSelector('.board');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/08-replay.png` });

await page.goto(`${base}/game.html?mode=workshop&date=${date}`);
await page.waitForSelector('.workshop');
const wt = page.locator('g.tile');
for (const i of [10, 24, 40]) await wt.nth(i).click();
await page.locator('button.tool', { hasText: 'Rock' }).click();
for (const i of [12, 30, 33]) await wt.nth(i).click();
await page.locator('input.titleInput').fill('Foggy Cove');
await page.locator('button', { hasText: 'Check par' }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/06-workshop.png` });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();

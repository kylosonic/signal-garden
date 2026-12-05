import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const baseUrl = process.env.DEMO_URL ?? 'http://localhost:4180/game.html';
const outputDirectory = resolve('docs/evidence');
const frameDirectory = resolve('tmp/demo-frames');
const browserExecutable = [
  process.env.CHROME_PATH,
  chromium.executablePath(),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((candidate) => candidate && existsSync(candidate));
if (!browserExecutable) throw new Error('No Chrome executable was found.');

await mkdir(outputDirectory, { recursive: true });
await rm(frameDirectory, { recursive: true, force: true });
await mkdir(frameDirectory, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: browserExecutable,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const frames = [];

async function capture(label, duration = 0.9) {
  const filename = `${String(frames.length + 1).padStart(2, '0')}-${label}.png`;
  const path = resolve(frameDirectory, filename);
  await page.screenshot({ path });
  frames.push({ path, duration });
}

try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Choose your next shoot' }).waitFor();
  await capture('title', 2.2);

  const board = page.locator('.garden-board');
  await board.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await capture('board', 1.4);
  await page.screenshot({
    path: resolve(outputDirectory, 'signal-garden-board.png'),
  });

  const cells = await page.locator('.garden-cell').evaluateAll((elements) =>
    elements.map((element) => ({
      energy: Number.parseInt(
        element.querySelector('.cell-energy')?.textContent ?? '0',
        10
      ),
      dew: element.classList.contains('has-dew'),
    }))
  );

  let best = { score: -1, path: [] };
  function visit(row, col, path, score) {
    const index = row * 5 + col;
    const cell = cells[index];
    const nextScore = score + (cell?.energy ?? 0) + (cell?.dew ? 8 : 0);
    const nextPath = [...path, index];
    if (row === 0 && col === 4) {
      if (nextScore > best.score) best = { score: nextScore, path: nextPath };
      return;
    }
    if (col < 4) visit(row, col + 1, nextPath, nextScore);
    if (row > 0) visit(row - 1, col, nextPath, nextScore);
  }
  visit(5, 0, [], 0);

  const grid = page.locator('.garden-board [role="gridcell"]');
  for (const [step, index] of best.path.slice(1).entries()) {
    await grid.nth(index).click();
    await page.waitForTimeout(220);
    await capture(`path-${step + 1}`);
  }

  await capture('route-ready', 1.5);
  await page.locator('.primary-button').click();
  await page.locator('#result-title').waitFor();
  await page.locator('#result-title').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await capture('result', 4);
  await page.screenshot({
    path: resolve(outputDirectory, 'signal-garden-result.png'),
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Choose your next shoot' }).waitFor();
  await page.screenshot({
    path: resolve(outputDirectory, 'signal-garden-mobile.png'),
  });
} finally {
  await browser.close();
}

const concatPath = resolve(frameDirectory, 'frames.txt');
const concat = frames
  .flatMap(({ path, duration }) => [`file '${path}'`, `duration ${duration}`])
  .concat([`file '${frames.at(-1)?.path}'`])
  .join('\n');
await writeFile(concatPath, concat);

const videoPath = resolve(outputDirectory, 'signal-garden-demo.mp4');
const result = spawnSync(
  'ffmpeg',
  [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatPath,
    '-vf',
    'fps=30,format=yuv420p',
    '-c:v',
    'libopenh264',
    '-b:v',
    '3M',
    '-movflags',
    '+faststart',
    videoPath,
  ],
  { stdio: 'inherit' }
);
if (result.status !== 0)
  throw new Error('ffmpeg could not create the demo video.');
console.log(videoPath);

/**
 * Records the AI's saved dive as a video. It needs ffmpeg and Chrome:
 *
 *   node demos/fathom/film.mjs <video.mp4>
 *
 * Set CHROME_PATH to use another Chrome or Chromium.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) throw new Error('Pass the name of the video to make');
const destination = resolve(process.argv[2]);
const scratch = mkdtempSync(join(tmpdir(), 'fathom-film-'));
const bundle = await build({
    entryPoints: [join(here, 'film.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
});
const browser = await chromium.launch(
    process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: 'chrome' },
);
try {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error.message));
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const { fps, rate, frames } = await page.evaluate(() => window.film);
    const track = join(scratch, 'sound.raw');
    const samples = await page.evaluate(() => window.film.sound());
    writeFileSync(track, Buffer.from(samples, 'base64'));
    const encoder = spawn(
        'ffmpeg',
        [
            ...['-y', '-loglevel', 'error'],
            ...[
                '-f',
                'image2pipe',
                '-c:v',
                'mjpeg',
                '-framerate',
                fps,
                '-i',
                '-',
            ],
            ...['-f', 's16le', '-ar', rate, '-ac', 1, '-i', track],
            ...['-c:v', 'libx264', '-preset', 'medium', '-crf', 19],
            ...['-vf', 'scale=out_range=tv:out_color_matrix=bt709'],
            ...['-colorspace', 'bt709', '-color_primaries', 'bt709'],
            ...['-color_trc', 'bt709', '-pix_fmt', 'yuv420p'],
            ...['-c:a', 'aac', '-b:a', '160k', '-shortest'],
            ...['-movflags', '+faststart', destination],
        ].map(String),
        { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const done = once(encoder, 'close');
    for (let index = 0; index < frames; index++) {
        const frame = await page.evaluate((i) => window.film.frame(i), index);
        if (!encoder.stdin.write(Buffer.from(frame, 'base64')))
            await once(encoder.stdin, 'drain');
        if (index % 600 === 0) console.log(`frame ${index} of ${frames}`);
    }
    encoder.stdin.end();
    const [code] = await done;
    if (code !== 0) throw new Error(`ffmpeg stopped with ${code}`);
    console.log(destination);
} finally {
    await browser.close();
    rmSync(scratch, { recursive: true });
}

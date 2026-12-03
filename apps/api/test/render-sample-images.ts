import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Renders the sample images once per run, as `build` does, so every booted API can store them. */
export default function renderSampleImages(): void {
  execFileSync(process.execPath, ['scripts/render-sample-images.mjs'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: 'inherit',
  });
}

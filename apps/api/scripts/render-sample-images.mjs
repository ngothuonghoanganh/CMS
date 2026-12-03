// Renders the sample images of the system templates (ADR-038, TP8) from their SVG to WebP with
// sharp. The SVG stays in the repository and is never served (ADR-012); the API puts the WebP into
// the storage under public/system/samples/ when it starts. Run by `build`, `dev` and the
// integration tests' global setup.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sampleImages } from '@plp/sections/schema';
import sharp from 'sharp';

const SOURCE = fileURLToPath(new URL('../sample-images/', import.meta.url));
const TARGET = fileURLToPath(new URL('../generated/sample-images/', import.meta.url));
const QUALITY = 82;

const sources = (await readdir(SOURCE)).filter((name) => name.endsWith('.svg'));
const keys = new Set(sampleImages.map((image) => image.key));
const strays = sources.filter((name) => !keys.has(name.slice(0, -'.svg'.length)));
if (strays.length > 0) {
  throw new Error(`SVG without a sample image in the catalog: ${strays.join(', ')}`);
}

await mkdir(TARGET, { recursive: true });
for (const image of sampleImages) {
  const svg = await readFile(`${SOURCE}${image.key}.svg`).catch((error) => {
    throw new Error(`Sample image "${image.key}" has no SVG in ${SOURCE}`, { cause: error });
  });
  const webp = await sharp(svg)
    .resize(image.width, image.height, { fit: 'fill' })
    .webp({ quality: QUALITY })
    .toBuffer();
  await writeFile(`${TARGET}${image.key}.webp`, webp);
}
console.log(`Rendered ${sampleImages.length} sample images to ${TARGET}`);

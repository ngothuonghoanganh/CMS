import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleInit,
} from '@nestjs/common';
import type { PublicImage } from '@plp/contracts';
import { sampleImages } from '@plp/sections/schema';
import { ASSET_STORAGE, type AssetStorage } from '../assets/asset-storage.js';
import type { TemplateAssetRecord } from './template.schema.js';

/** `apps/api/generated/sample-images/`, from `src/modules/templates` and `dist/modules/templates`. */
const RENDERED = fileURLToPath(new URL('../../../generated/sample-images/', import.meta.url));
const MIME_TYPE = 'image/webp';

/**
 * `public/system/samples/{key}-{hash}.webp`: outside every workspace's prefix (`system` is no
 * ObjectId), and named by its content, so a redrawn image gets a new key and objects never change.
 */
export function sampleImageStorageKey(key: string, body: Buffer): string {
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 12);
  return `public/system/samples/${key}-${hash}.webp`;
}

interface LoadedSample {
  record: TemplateAssetRecord;
  body: Buffer;
}

/**
 * The sample images of the system templates (ADR-038, TP8), as `pnpm samples` rendered them. They
 * are put into the storage when the API starts, if not there yet; previews load them from there,
 * and a page made from a template gets a copy as an asset of its site (`TemplateAssets.toSite`),
 * as from a workspace template.
 */
@Injectable()
export class SampleImageLibrary implements OnModuleInit, OnApplicationBootstrap {
  private readonly logger = new Logger(SampleImageLibrary.name);
  private samples = new Map<string, LoadedSample>();

  constructor(@Inject(ASSET_STORAGE) private readonly storage: AssetStorage) {}

  /** A missing file is a build that skipped `pnpm samples`: the API does not start without it. */
  async onModuleInit(): Promise<void> {
    const loaded = await Promise.all(
      sampleImages.map(async (image): Promise<[string, LoadedSample]> => {
        const file = `${RENDERED}${image.key}.webp`;
        const body = await readFile(file).catch((error: unknown) => {
          throw new Error(
            `Sample image "${image.key}" is not rendered at ${file}: run pnpm --filter @plp/api samples`,
            { cause: error },
          );
        });
        const record: TemplateAssetRecord = {
          assetId: image.assetId,
          storageKey: sampleImageStorageKey(image.key, body),
          mimeType: MIME_TYPE,
          bytes: body.length,
          width: image.width,
          height: image.height,
          alt: image.alt,
          decorative: false,
        };
        return [image.assetId, { record, body }];
      }),
    );
    this.samples = new Map(loaded);
  }

  /**
   * Stores the images the storage does not hold yet. A failure is logged, not thrown: the API
   * still serves pages, and previews and pages made from a template fail on the missing object,
   * with this log saying why.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      for (const { record, body } of this.samples.values()) {
        if (!(await this.storage.exists(record.storageKey))) {
          await this.storage.put(record.storageKey, body, record.mimeType);
        }
      }
    } catch (error) {
      this.logger.error({ err: error }, 'Sample images of the system templates not stored');
    }
  }

  /** The images, named by their fixed asset ids, to copy into a site like a template's own. */
  records(): TemplateAssetRecord[] {
    return [...this.samples.values()].map(({ record }) => record);
  }

  /** Where a browser loads the sample image with this asset id; undefined for any other id. */
  publicImage(assetId: string): PublicImage | undefined {
    const sample = this.samples.get(assetId);
    if (sample === undefined) {
      return undefined;
    }
    const { record } = sample;
    return {
      url: this.storage.publicUrl(record.storageKey),
      width: record.width,
      height: record.height,
    };
  }
}

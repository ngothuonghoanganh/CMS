import { Injectable } from '@nestjs/common';
import type { Composition, PageGoal, TemplateRef } from '@plp/contracts';
import { parseComposition, withFreshSectionIds } from '@plp/sections/schema';
import { AppError, notFound } from '../../shared/errors.js';
import { type ObjectId, toObjectId } from '../../shared/persistence/object-id.js';
import type { Tx } from '../../shared/persistence/transaction.js';
import type { AssetRecord } from '../assets/asset.schema.js';
import type { CreateAssetInput } from '../assets/assets.repository.js';
import { MarketplaceLicences } from '../marketplace/marketplace-licences.js';
import type { PageCreatedFromRecord } from '../pages/page.schema.js';
import { newSectionId } from '../pages/section-id.js';
import type { WorkspaceScope } from '../workspaces/workspace-scope.js';
import { templateUsableIn } from './domain/template-scope.js';
import { marketplaceComposition, marketplaceTemplateForRef } from './marketplace-templates.js';
import { SampleImageLibrary } from './sample-image-library.js';
import { TemplateAssets } from './template-assets.js';
import {
  systemTemplateForRef,
  TEMPLATE_NOT_FOUND,
  templateChanged,
  templateComposition,
} from './template-catalog.js';
import { TemplateVersionsRepository } from './template-versions.repository.js';
import { TemplatesRepository } from './templates.repository.js';

/** A template made ready for one site: what a new page or a draft takes from it. */
export interface MaterializedTemplate {
  /** The template's name and version then, for the activity. */
  name: string;
  version: number;
  goal: PageGoal | null;
  createdFrom: PageCreatedFromRecord;
  /** Fresh section ids, parsed by the registry, naming only the site's own assets. */
  composition: Composition;
  /**
   * The images copied into the site, to insert with the page's write: a workspace template's own,
   * a system template's sample images (ADR-038); none for a marketplace template, whose image
   * frames are empty.
   */
  assets: CreateAssetInput[];
}

/**
 * Makes a template of the library into a site's content (ADR-030): a new page, a draft that takes
 * it (board 18) or the editor's "Áp dụng mẫu…". It checks the template the member asked for, at the
 * version they previewed, then copies its images into the site. The page gets a copy: a later
 * version of the template, or of a marketplace licence, never changes it (ADR-036).
 */
@Injectable()
export class TemplateMaterializer {
  constructor(
    private readonly templates: TemplatesRepository,
    private readonly versions: TemplateVersionsRepository,
    private readonly assets: TemplateAssets,
    private readonly marketplace: MarketplaceLicences,
    private readonly samples: SampleImageLibrary,
  ) {}

  /**
   * The template for the site. A system template is in code; a workspace template must be one the
   * member sees and the site may use (404 otherwise, as any resource), not archived (409
   * `template_archived`), at the version given (409 `template_changed`); a marketplace item needs
   * the workspace's licence, which covers every site (404 otherwise), at its version (409
   * `template_changed`). The site's access was checked by the caller. The images are copied now:
   * `insert` records them in the caller's transaction, and `discard` deletes them when it fails.
   */
  async materialize(
    scope: WorkspaceScope,
    siteId: ObjectId,
    ref: TemplateRef,
  ): Promise<MaterializedTemplate> {
    switch (ref.source) {
      case 'system':
        return this.systemTemplate(scope, siteId, ref);
      case 'marketplace':
        return this.marketplaceTemplate(scope, ref);
      case 'workspace':
        return this.workspaceTemplate(scope, siteId, ref);
    }
  }

  /**
   * A system template at its current version, its sample images copied into the site. They stay
   * marked as sample content until the user picks other images (ADR-038).
   */
  private async systemTemplate(
    scope: WorkspaceScope,
    siteId: ObjectId,
    ref: TemplateRef,
  ): Promise<MaterializedTemplate> {
    const template = systemTemplateForRef(ref);
    // Fresh section ids for every page: two pages from one template never share one.
    const composition = templateComposition(template, newSectionId);
    const images = await this.assets.toSite(scope, siteId, composition, this.samples.records());
    return {
      name: template.name,
      version: template.version,
      goal: template.goal,
      createdFrom: {
        kind: 'template',
        source: 'system',
        templateId: template.id,
        version: template.version,
      },
      composition: images.composition,
      assets: images.assets,
    };
  }

  /**
   * A marketplace item at the version of the workspace's licence (ADR-036). The licence is in the
   * master DB and never taken back, so it still holds when the page is written; one updated
   * meanwhile leaves the page at the version the member previewed.
   */
  private async marketplaceTemplate(
    scope: WorkspaceScope,
    ref: TemplateRef,
  ): Promise<MaterializedTemplate> {
    const held = marketplaceTemplateForRef(
      await this.marketplace.heldItem(scope, ref.templateId),
      ref,
    );
    return {
      name: held.item.name,
      version: held.licence.version,
      goal: held.item.goal,
      createdFrom: {
        kind: 'template',
        source: 'marketplace',
        templateId: held.item.id,
        version: held.licence.version,
      },
      composition: marketplaceComposition(held, newSectionId),
      assets: [],
    };
  }

  private async workspaceTemplate(
    scope: WorkspaceScope,
    siteId: ObjectId,
    ref: TemplateRef,
  ): Promise<MaterializedTemplate> {
    const id = toObjectId(ref.templateId, TEMPLATE_NOT_FOUND);
    const template = await this.templates.findVisible(scope, id);
    if (template === null || !templateUsableIn(template.scope, siteId)) {
      throw notFound(TEMPLATE_NOT_FOUND);
    }
    if (template.archivedAt !== null) {
      throw new AppError(409, 'template_archived', `Mẫu “${template.name}” đã được lưu trữ`, {
        detail: 'Khôi phục mẫu ở “Template của workspace” để dùng lại.',
      });
    }
    if (template.currentVersion !== ref.version) {
      throw templateChanged(template.name, template.currentVersion);
    }
    const version = await this.versions.find(scope, id, ref.version);
    if (version === null) {
      throw new Error(
        `Template ${id.toHexString()} has no version ${ref.version}, its current one`,
      );
    }
    const images = await this.assets.toSite(scope, siteId, version.composition, version.assets);
    const parsed = parseComposition(withFreshSectionIds(images.composition, newSectionId));
    if (!parsed.success) {
      await this.assets.discard(
        images.assets.map((asset) => asset.storageKey),
        siteId,
      );
      throw new Error(
        `Template ${id.toHexString()} v${ref.version} no longer parses: ${JSON.stringify(parsed.issues)}`,
      );
    }
    return {
      name: template.name,
      version: template.currentVersion,
      goal: template.goal,
      createdFrom: {
        kind: 'template',
        source: 'workspace',
        templateId: id.toHexString(),
        version: template.currentVersion,
      },
      composition: parsed.composition,
      assets: images.assets,
    };
  }

  /** Records the copied images as the site's assets, in the transaction that writes the page. */
  insertImages(
    scope: WorkspaceScope,
    template: MaterializedTemplate,
    tx: Tx,
  ): Promise<AssetRecord[]> {
    return this.assets.insert(scope, template.assets, tx);
  }

  /** Deletes the copied images after the page's write failed; a failure is only logged. */
  discardImages(template: MaterializedTemplate, siteId: ObjectId): Promise<void> {
    return this.assets.discard(
      template.assets.map((asset) => asset.storageKey),
      siteId,
    );
  }
}

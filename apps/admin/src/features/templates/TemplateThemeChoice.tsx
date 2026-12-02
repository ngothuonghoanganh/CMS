'use client';

import {
  type Access,
  can,
  endpoints,
  holdersOf,
  type Site,
  type ThemePresetId,
} from '@plp/contracts';
import { themePresets } from '@plp/sections/schema';
import { Checkbox } from '@plp/ui';
import { api } from '../../lib/api';
import styles from './TemplateThemeChoice.module.css';

/**
 * The theme a template would bring to the site (ADR-038): its own, when it has one and the site
 * uses another. Null when there is nothing to offer.
 */
export function themeOffer(
  templateTheme: ThemePresetId | null,
  site: Pick<Site, 'themePresetId'> | undefined,
): ThemePresetId | null {
  return templateTheme !== null && site !== undefined && site.themePresetId !== templateTheme
    ? templateTheme
    : null;
}

/**
 * The page was made, or the template applied, but the site kept its theme: the page is there to
 * open, and the site settings change the theme.
 */
export class ThemeNotApplied extends Error {
  constructor(
    readonly pageId: string,
    options: { cause: unknown },
  ) {
    super('The page was saved, but the site theme did not change', options);
    this.name = 'ThemeNotApplied';
  }
}

/** Sets the site's theme once the page is saved; a failure keeps the page and says so. */
export async function applySiteTheme(
  siteId: string,
  themePresetId: ThemePresetId,
  pageId: string,
): Promise<void> {
  try {
    await api(endpoints.updateSite, [siteId], { body: { themePresetId } });
  } catch (cause) {
    throw new ThemeNotApplied(pageId, { cause });
  }
}

export interface TemplateThemeChoiceProps {
  /** From `themeOffer`: the template's theme, different from the site's. */
  offer: ThemePresetId;
  site: Pick<Site, 'themePresetId'>;
  role: Access;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * "Dùng màu và chữ của mẫu cho cả site" (ADR-038): the theme belongs to the site (ADR-004), so
 * only who may change site settings sees the choice, on by default; anyone else is told who can.
 */
export function TemplateThemeChoice({
  offer,
  site,
  role,
  checked,
  onChange,
}: TemplateThemeChoiceProps) {
  const theirs = themePresets[offer].label;
  const current = themePresets[site.themePresetId].label;
  if (!can(role, 'sites.manage')) {
    return (
      <p className={styles.note}>
        Mẫu được thiết kế với theme “{theirs}”, site đang dùng “{current}”.{' '}
        {holdersOf('sites.manage')} có thể đổi theme của site trong Cài đặt site.
      </p>
    );
  }
  return (
    <Checkbox
      checked={checked}
      onChange={(event) => {
        onChange(event.target.checked);
      }}
      label={`Dùng màu và chữ của mẫu cho cả site: “${theirs}” thay cho “${current}”`}
      description="Các trang khác của site đổi theo khi bạn xuất bản lại; trang đang live giữ giao diện cũ tới lúc đó."
    />
  );
}

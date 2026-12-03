import type { ColorSchemeId, LinkKind, MotionAccent, SectionType } from '@plp/contracts';
import type { z } from 'zod';

interface FieldBase {
  /** Key inside the content object (or inside a list item for item fields). */
  key: string;
  label: string;
  help?: string;
  /** An empty value blocks publishing (`required_field_empty`). Drafts may stay empty. */
  required?: boolean;
  /**
   * Required only while the sibling field with this key holds a value: a rating needs its source
   * (ADR-038). Like `required`, it blocks publishing, never saving.
   */
  requiredWith?: string;
}

export interface TextField extends FieldBase {
  kind: 'text';
  maxLength: number;
  multiline: boolean;
  placeholder?: string;
}

/** A button: a short label plus where it leads ("Chữ trên nút" / "Khi bấm, đưa tới"). */
export interface CtaField extends FieldBase {
  kind: 'cta';
  labelMaxLength: number;
  /**
   * Where the button may lead, when not everywhere: the quick contact's call button only calls.
   * The content schema enforces it; the panel offers only these.
   */
  linkKinds?: readonly Exclude<LinkKind, 'none'>[];
  /**
   * The only addresses a `url` link may hold, when not every http(s) one: "Chỉ đường" leads to
   * Google Maps (ADR-038). The content schema enforces it; the panel checks it before saving.
   */
  urlRule?: 'google_maps';
  /** The label a button gets when its link is set while it has none, e.g. "Chỉ đường". */
  defaultLabel?: string;
}

export interface ImageField extends FieldBase {
  kind: 'image';
  /** Shown as guidance, e.g. "1200 × 800 px". */
  recommendedSize?: string;
  /** What the description says for this image, when more precise: a logo's is the partner name. */
  altLabel?: string;
  altPlaceholder?: string;
}

export interface SelectField extends FieldBase {
  kind: 'select';
  options: readonly { value: string; label: string }[];
}

export interface BooleanField extends FieldBase {
  kind: 'boolean';
}

/** A calendar day, "YYYY-MM-DD", empty while not chosen (ADR-038). */
export interface DateField extends FieldBase {
  kind: 'date';
  /**
   * The content ends after this day (an offer's deadline): publishing past it warns
   * (`offer_expired`), and the live page shows the content as ended.
   */
  ends?: true;
}

/** A whole number between `min` and `max`, null while not entered (ADR-038). */
export interface NumberField extends FieldBase {
  kind: 'number';
  min: number;
  max: number;
  placeholder?: string;
}

export type LeafField =
  TextField | CtaField | ImageField | SelectField | BooleanField | DateField | NumberField;

export interface ListField extends FieldBase {
  kind: 'list';
  /** Singular label for one item, e.g. "Lợi ích". */
  itemLabel: string;
  min: number;
  max: number;
  itemFields: readonly LeafField[];
  /** Key of the item field used as the item's title in the panel. */
  itemTitleKey: string;
  /** A fresh item with sample text for a variant, used by "Thêm" in the panel. */
  newItem(variantId: string): Record<string, unknown>;
}

export type FieldDescriptor = LeafField | ListField;

/** What a list and one of its items are called: "Các lợi ích" and "Lợi ích". */
export interface ListLabels {
  label: string;
  itemLabel: string;
}

export interface SectionVariant {
  id: string;
  label: string;
  description: string;
  /**
   * The variant shows an image beside its text, which stack on mobile, so the mobile order setting
   * applies (§2.1 rule 1). False for images behind the text (Hero "Ảnh nền") or that are the
   * content itself (Logo đối tác, Trước & sau): nothing to reorder.
   */
  hasMedia: boolean;
  /** Field keys this variant does not use; they are hidden in the panel and skipped by checks. */
  hiddenFields?: readonly string[];
  /**
   * Item minimums of list fields that are higher in this variant than the field's own `min`,
   * by list key: a grid needs at least 3 items, while the alternating layout works with 2.
   */
  listMin?: Readonly<Record<string, number>>;
  /** Item maximums of list fields that are lower in this variant: at most 5 steps. */
  listMax?: Readonly<Record<string, number>>;
  /**
   * Names of list fields and their items in this variant, by list key, when the field's own do not
   * fit: a process lists steps, not benefits.
   */
  listLabels?: Readonly<Record<string, ListLabels>>;
  /**
   * What the variant can show of the motion presets (ADR-032): whether its parts sit in rows
   * ("Theo hàng") and which accents have matching content. Absent: no rows, no accents.
   */
  motion?: { grid?: boolean; accents?: readonly MotionAccent[] };
}

export type SectionCategory =
  | 'navigation'
  | 'hero'
  | 'benefits'
  | 'social'
  | 'team'
  | 'gallery'
  | 'offer'
  | 'faq'
  | 'form'
  | 'cta'
  | 'footer';

export const sectionCategoryLabels: Record<SectionCategory, string> = {
  navigation: 'Thanh điều hướng',
  hero: 'Hero',
  benefits: 'Lợi ích & tính năng',
  social: 'Bằng chứng xã hội',
  team: 'Đội ngũ & uy tín',
  gallery: 'Hình ảnh',
  offer: 'Ưu đãi & bảng giá',
  faq: 'Câu hỏi thường gặp',
  form: 'Form & liên hệ',
  cta: 'Kêu gọi hành động',
  footer: 'Chân trang',
};

/**
 * Everything the platform knows about one section type: content schema, variants, limits and the
 * fields of the properties panel. The React component lives next to it in `@plp/sections/react`.
 */
export interface SectionDefinition<C extends Record<string, unknown> = Record<string, unknown>> {
  type: SectionType;
  label: string;
  description: string;
  category: SectionCategory;
  contentSchema: z.ZodType<C>;
  variants: readonly SectionVariant[];
  defaultVariant: string;
  defaultColorScheme: ColorSchemeId;
  fields: readonly FieldDescriptor[];
  /** At most one per page (navigation, footer). */
  singleton: boolean;
  /**
   * Fixed place on the page: the navigation bar is always first and the footer always last, so
   * every page keeps valid header/main/footer landmarks. Editors cannot move these sections.
   */
  position?: 'first' | 'last';
  /**
   * The section collects personal data (the lead form): a page holding it needs the site's consent
   * settings, and its releases snapshot them (ADR-016, ADR-017).
   */
  capturesLeads?: true;
  /**
   * Keys of button fields of which at least one must be in use before publishing: the quick
   * contact needs a call or a Zalo button, either one will do.
   */
  oneButtonRequired?: readonly string[];
  /** Fresh sample content for a newly added section in a variant (a process has steps). */
  sampleContent(variantId: string): C;
  /** One line for the page structure list, e.g. the heading or "3 nhận xét" ("3 bước"). */
  summarize(content: C, variantId: string): string;
}

export type AnySectionDefinition = SectionDefinition;

export function defineSection<C extends Record<string, unknown>>(
  definition: SectionDefinition<C>,
): SectionDefinition<C> {
  return definition;
}

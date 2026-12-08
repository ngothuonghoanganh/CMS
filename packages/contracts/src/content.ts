import { z } from 'zod';
import { idSchema } from './common.js';

/**
 * Building blocks for section content. Drafts may hold empty values while the user is editing;
 * whether a field must be filled is decided by publish checks, not by these schemas. Formats that
 * could be unsafe (URLs, phone numbers) are always enforced.
 */
export function textSchema(maxLength: number) {
  return z.string().max(maxLength, `Tối đa ${maxLength} ký tự`);
}

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) {
    return false;
  }
  return URL.canParse(value);
}

/** A required absolute http(s) address, e.g. the privacy policy link (ADR-017). */
export const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Nhập đường dẫn')
  .max(2000, 'Đường dẫn tối đa 2000 ký tự')
  .refine(isHttpUrl, 'Đường dẫn phải bắt đầu bằng http:// hoặc https://');

export const phoneSchema = z
  .string()
  .trim()
  .max(20)
  .regex(/^[0-9+ ]*$/, 'Số điện thoại chỉ gồm chữ số, dấu + và khoảng trắng');

/** Hosts of a Google Maps link, with the path a host needs, if any (ADR-038). */
const GOOGLE_MAPS_HOSTS: readonly { host: string; path: string }[] = [
  { host: 'www.google.com', path: '/maps' },
  { host: 'google.com', path: '/maps' },
  { host: 'maps.google.com', path: '' },
  { host: 'maps.app.goo.gl', path: '' },
  { host: 'goo.gl', path: '/maps' },
];

/** An https link to Google Maps: the only map a location section links to, never embeds. */
export function isGoogleMapsUrl(value: string): boolean {
  if (!/^https:\/\//i.test(value) || !URL.canParse(value)) {
    return false;
  }
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  return GOOGLE_MAPS_HOSTS.some(
    (allowed) =>
      allowed.host === host &&
      (allowed.path === '' ||
        url.pathname === allowed.path ||
        url.pathname.startsWith(`${allowed.path}/`)),
  );
}

/** A "Chỉ đường" button: empty while the owner has no link yet, else a Google Maps link. */
export const mapsLinkSchema = z.object({
  kind: z.literal('url'),
  url: z
    .string()
    .trim()
    .max(2000)
    .refine(
      (value) => value === '' || isGoogleMapsUrl(value),
      'Link bản đồ phải là link https của Google Maps',
    ),
});

/** A calendar day, "2026-12-31", or empty while not chosen yet. Always a real date. */
export const dateSchema = z
  .string()
  .refine((value) => value === '' || isCalendarDate(value), 'Ngày không hợp lệ');

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** A button that only calls (the quick contact's call button). */
export const phoneLinkSchema = z.object({ kind: z.literal('phone'), phone: phoneSchema });
/** A button that only opens a Zalo chat (the quick contact's Zalo button). */
export const zaloLinkSchema = z.object({ kind: z.literal('zalo'), phone: phoneSchema });
/** A link that only scrolls to a section of the same page (a menu item of the navbar, ADR-039). */
export const sectionLinkSchema = z.object({
  kind: z.literal('section'),
  sectionId: z.string().max(40),
});

export const linkSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  sectionLinkSchema,
  z.object({ kind: z.literal('page'), pageId: idSchema }),
  z.object({
    kind: z.literal('url'),
    url: z
      .string()
      .trim()
      .max(2000)
      .refine(
        (value) => value === '' || isHttpUrl(value),
        'Đường dẫn phải bắt đầu bằng http:// hoặc https://',
      ),
  }),
  phoneLinkSchema,
  zaloLinkSchema,
]);
export type Link = z.infer<typeof linkSchema>;
export type LinkKind = Link['kind'];

export const linkKindLabels: Record<LinkKind, string> = {
  none: 'Không liên kết',
  section: 'Một section trong trang',
  page: 'Một trang khác trong site',
  url: 'Đường dẫn bên ngoài',
  phone: 'Gọi điện thoại',
  zalo: 'Zalo',
};

export const ctaSchema = z.object({
  label: textSchema(40),
  link: linkSchema,
});
export type Cta = z.infer<typeof ctaSchema>;

export const imageRefSchema = z.object({
  assetId: idSchema.nullable(),
  alt: textSchema(250),
  decorative: z.boolean(),
});
export type ImageRef = z.infer<typeof imageRefSchema>;

export const EMPTY_IMAGE: ImageRef = { assetId: null, alt: '', decorative: false };

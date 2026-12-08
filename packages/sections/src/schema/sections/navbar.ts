import { ctaSchema, sectionLinkSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const ANNOUNCEMENT_MAX = 90;
const MENU_LABEL_MAX = 24;
export const NAVBAR_LINKS_MAX = 5;
const MENU_MIN = 2;
const HOTLINE_MAX = 30;
const HOURS_MAX = 60;
const ADDRESS_MAX = 80;

/** How the menu shows on a phone (ADR-039). Absent means `chips`. */
export const navbarMobileMenus = ['chips', 'burger'] as const;
export type NavbarMobileMenu = (typeof navbarMobileMenus)[number];

/** The variants that draw the menu: the logo-and-button bars do not. */
export const NAVBAR_MENU_VARIANTS: readonly string[] = [
  'menu',
  'centered',
  'overlay',
  'info_strip',
];

/*
 * Every field after `cta` is optional, so stored bars parse as they were and their Marketplace
 * hash stays the same (ADR-036, ADR-039).
 */
export const navbarContentSchema = z.object({
  /** Empty means "use the site name". */
  brandText: textSchema(40),
  showLogo: z.boolean(),
  cta: ctaSchema,
  /** One line of offer above the bar, shown by "Thanh ưu đãi" (ADR-038). */
  announcement: textSchema(ANNOUNCEMENT_MAX).optional(),
  /** Menu items: each one scrolls to a section of the page, never away from it (ADR-039). */
  links: z
    .array(
      z.object({ link: z.object({ label: textSchema(MENU_LABEL_MAX), link: sectionLinkSchema }) }),
    )
    .max(NAVBAR_LINKS_MAX)
    .optional(),
  /** "Dính khi cuộn". Absent: the bar scrolls away with the page, as before. */
  sticky: z.boolean().optional(),
  mobileMenu: z.enum(navbarMobileMenus).optional(),
  /** On a phone a call button shrinks to a phone icon. Only a `phone` link has the icon. */
  phoneIcon: z.boolean().optional(),
  /** "Dải thông tin" only. */
  hotline: textSchema(HOTLINE_MAX).optional(),
  hours: textSchema(HOURS_MAX).optional(),
  address: textSchema(ADDRESS_MAX).optional(),
});
export type NavbarContent = z.infer<typeof navbarContentSchema>;

const INFO_FIELDS = ['hotline', 'hours', 'address'];
const MENU_FIELDS = ['links', 'mobileMenu'];

function sampleMenu(): NonNullable<NavbarContent['links']> {
  return [
    { link: { label: 'Dịch vụ', link: { kind: 'section', sectionId: '' } } },
    { link: { label: 'Liên hệ', link: { kind: 'section', sectionId: '' } } },
  ];
}

export const navbarSection = defineSection<NavbarContent>({
  type: 'navbar',
  label: 'Thanh điều hướng',
  description: 'Logo hoặc tên site, menu tới các phần của trang và một nút kêu gọi ở đầu trang.',
  category: 'navigation',
  contentSchema: navbarContentSchema,
  variants: [
    {
      id: 'logo-cta',
      label: 'Logo · nút',
      description: 'Logo bên trái, một nút nổi bật bên phải.',
      hasMedia: false,
      hiddenFields: ['announcement', ...MENU_FIELDS, ...INFO_FIELDS],
    },
    {
      id: 'announcement',
      label: 'Thanh ưu đãi · logo · nút',
      description: 'Một dòng ưu đãi phía trên logo và nút.',
      hasMedia: false,
      hiddenFields: [...MENU_FIELDS, ...INFO_FIELDS],
    },
    {
      id: 'menu',
      label: 'Logo · menu · nút',
      description: 'Logo bên trái, 2–5 mục menu tới các phần của trang, nút bên phải.',
      hasMedia: false,
      hiddenFields: ['announcement', ...INFO_FIELDS],
      listMin: { links: MENU_MIN },
    },
    {
      id: 'centered',
      label: 'Logo giữa',
      description: 'Logo ở giữa, menu chia hai bên, nút bên phải.',
      hasMedia: false,
      hiddenFields: ['announcement', ...INFO_FIELDS],
      listMin: { links: MENU_MIN },
    },
    {
      id: 'overlay',
      label: 'Trong suốt trên Hero',
      description:
        'Nằm trên ảnh của Hero “Ảnh nền”, chữ trắng. Khi section ngay sau không phải Hero có ảnh nền, thanh hiện như “Logo · menu · nút”.',
      hasMedia: false,
      hiddenFields: ['announcement', ...INFO_FIELDS],
      listMin: { links: MENU_MIN },
    },
    {
      id: 'info_strip',
      label: 'Dải thông tin',
      description:
        'Một dải hotline, giờ mở cửa và địa chỉ phía trên logo, menu và nút. Trên điện thoại còn hotline và giờ.',
      hasMedia: false,
      hiddenFields: ['announcement'],
    },
  ],
  defaultVariant: 'logo-cta',
  defaultColorScheme: 'light',
  singleton: true,
  position: 'first',
  fields: [
    {
      kind: 'text',
      key: 'brandText',
      label: 'Tên hiển thị',
      help: 'Để trống để dùng tên site.',
      maxLength: 40,
      multiline: false,
    },
    { kind: 'boolean', key: 'showLogo', label: 'Hiện logo của site' },
    {
      kind: 'text',
      key: 'hotline',
      label: 'Hotline',
      help: 'Khách bấm vào để gọi.',
      maxLength: HOTLINE_MAX,
      multiline: false,
      required: true,
    },
    { kind: 'text', key: 'hours', label: 'Giờ mở cửa', maxLength: HOURS_MAX, multiline: false },
    {
      kind: 'text',
      key: 'address',
      label: 'Địa chỉ ngắn',
      help: 'Chỉ hiện trên máy tính.',
      maxLength: ADDRESS_MAX,
      multiline: false,
    },
    {
      kind: 'list',
      key: 'links',
      label: 'Menu',
      itemLabel: 'Mục menu',
      min: 0,
      max: NAVBAR_LINKS_MAX,
      itemTitleKey: 'link',
      itemFields: [
        {
          kind: 'cta',
          key: 'link',
          label: 'Mục menu',
          labelMaxLength: MENU_LABEL_MAX,
          linkKinds: ['section'],
          required: true,
        },
      ],
      newItem: () => ({ link: { label: 'Mục mới', link: { kind: 'section', sectionId: '' } } }),
    },
    {
      kind: 'select',
      key: 'mobileMenu',
      label: 'Menu trên điện thoại',
      options: [
        { value: 'chips', label: 'Hàng chip cuộn ngang' },
        { value: 'burger', label: 'Nút ☰ mở menu' },
      ],
    },
    { kind: 'cta', key: 'cta', label: 'Nút', labelMaxLength: 30 },
    {
      kind: 'boolean',
      key: 'phoneIcon',
      label: 'Trên điện thoại, nút thành biểu tượng gọi',
      help: 'Chỉ khi nút gọi điện thoại.',
    },
    {
      kind: 'boolean',
      key: 'sticky',
      label: 'Dính khi cuộn',
      help: 'Thanh luôn ở đầu màn hình khi khách cuộn. Trong trình sửa thanh đứng yên.',
    },
    {
      kind: 'text',
      key: 'announcement',
      label: 'Dòng ưu đãi',
      maxLength: ANNOUNCEMENT_MAX,
      multiline: false,
      required: true,
    },
  ],
  sampleContent: (variant) => ({
    brandText: '',
    showLogo: true,
    cta: { label: 'Đặt lịch', link: { kind: 'none' } },
    ...(variant === 'announcement' && {
      announcement: 'Ưu đãi tháng này: tặng buổi tư vấn đầu tiên',
    }),
    ...(NAVBAR_MENU_VARIANTS.includes(variant) && { links: sampleMenu() }),
    ...(variant === 'info_strip' && {
      hotline: '[Số hotline]',
      hours: '8:00–20:00 mỗi ngày',
      address: '[Địa chỉ ngắn]',
    }),
  }),
  summarize: (content, variant) => {
    const brand = content.brandText.trim() === '' ? 'Logo' : content.brandText;
    const menu = NAVBAR_MENU_VARIANTS.includes(variant) ? (content.links?.length ?? 0) : 0;
    const parts = [brand];
    if (menu > 0) {
      parts.push(`${menu} mục menu`);
    }
    if (content.cta.label.trim() !== '') {
      parts.push(`nút ${content.cta.label}`);
    }
    return parts.join(' · ');
  },
});

/**
 * Whether the bar lies see-through over the Hero right after it (ADR-039): only over a Hero
 * "Ảnh nền" with a photo, where the white text keeps AA. Otherwise it draws as "Logo · menu · nút".
 */
export function navbarOverlayActive(
  sections: readonly { type: string; variant: string; content: Record<string, unknown> }[],
  hasImage: (assetId: string) => boolean,
): boolean {
  const [first, second] = sections;
  if (first?.type !== 'navbar' || first.variant !== 'overlay') {
    return false;
  }
  if (second?.type !== 'hero' || second.variant !== 'background') {
    return false;
  }
  const image = second.content.image;
  if (typeof image !== 'object' || image === null || !('assetId' in image)) {
    return false;
  }
  return typeof image.assetId === 'string' && hasImage(image.assetId);
}

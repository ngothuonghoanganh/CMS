import { ctaSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const ANNOUNCEMENT_MAX = 90;

export const navbarContentSchema = z.object({
  /** Empty means "use the site name". */
  brandText: textSchema(40),
  showLogo: z.boolean(),
  cta: ctaSchema,
  /**
   * One line of offer above the bar, shown by "Thanh ưu đãi" (ADR-038). Optional, so stored bars
   * parse as they were (see `source` of the stats).
   */
  announcement: textSchema(ANNOUNCEMENT_MAX).optional(),
});
export type NavbarContent = z.infer<typeof navbarContentSchema>;

export const navbarSection = defineSection<NavbarContent>({
  type: 'navbar',
  label: 'Thanh điều hướng',
  description: 'Logo hoặc tên site và một nút kêu gọi ở đầu trang.',
  category: 'navigation',
  contentSchema: navbarContentSchema,
  variants: [
    {
      id: 'logo-cta',
      label: 'Logo · nút',
      description: 'Logo bên trái, một nút nổi bật bên phải.',
      hasMedia: false,
      hiddenFields: ['announcement'],
    },
    {
      id: 'announcement',
      label: 'Thanh ưu đãi · logo · nút',
      description: 'Một dòng ưu đãi phía trên logo và nút.',
      hasMedia: false,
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
    { kind: 'cta', key: 'cta', label: 'Nút', labelMaxLength: 30 },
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
  }),
  summarize: (content) => {
    const brand = content.brandText.trim() === '' ? 'Logo' : content.brandText;
    return content.cta.label.trim() === '' ? brand : `${brand} · nút ${content.cta.label}`;
  },
});

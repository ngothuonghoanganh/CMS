import { ctaSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const FOOTER_LINKS_MAX = 6;
const LEGAL_FIELDS = ['legalName', 'taxCode', 'license', 'responsible'];

export const footerContentSchema = z.object({
  /** Empty means "use the site name". */
  businessName: textSchema(80),
  address: textSchema(200),
  phone: textSchema(30),
  hours: textSchema(80),
  links: z
    .array(z.object({ link: ctaSchema }))
    .min(0)
    .max(FOOTER_LINKS_MAX),
  copyright: textSchema(120),
  /*
   * "Thông tin pháp lý" (ADR-038), after Germany's Impressum: who stands behind the page.
   * Optional, so stored footers parse as they were (see `source` of the stats).
   */
  legalName: textSchema(120).optional(),
  taxCode: textSchema(40).optional(),
  license: textSchema(160).optional(),
  responsible: textSchema(120).optional(),
});
export type FooterContent = z.infer<typeof footerContentSchema>;

export const footerSection = defineSection<FooterContent>({
  type: 'footer',
  label: 'Chân trang',
  description: 'Địa chỉ, liên hệ và liên kết chính sách ở cuối trang.',
  category: 'footer',
  contentSchema: footerContentSchema,
  variants: [
    {
      id: 'basic',
      label: 'Chân trang cơ bản',
      description: 'Địa chỉ, liên hệ, liên kết chính sách quyền riêng tư.',
      hasMedia: false,
      hiddenFields: LEGAL_FIELDS,
    },
    {
      id: 'legal',
      label: 'Có thông tin pháp lý',
      description:
        'Thêm tên pháp nhân, mã số doanh nghiệp, giấy phép và người chịu trách nhiệm chuyên môn.',
      hasMedia: false,
    },
  ],
  defaultVariant: 'basic',
  defaultColorScheme: 'dark',
  singleton: true,
  position: 'last',
  fields: [
    {
      kind: 'text',
      key: 'businessName',
      label: 'Tên doanh nghiệp',
      help: 'Để trống để dùng tên site.',
      maxLength: 80,
      multiline: false,
    },
    { kind: 'text', key: 'address', label: 'Địa chỉ', maxLength: 200, multiline: true },
    { kind: 'text', key: 'phone', label: 'Số điện thoại', maxLength: 30, multiline: false },
    { kind: 'text', key: 'hours', label: 'Giờ làm việc', maxLength: 80, multiline: false },
    {
      kind: 'list',
      key: 'links',
      label: 'Liên kết',
      itemLabel: 'Liên kết',
      min: 0,
      max: FOOTER_LINKS_MAX,
      itemTitleKey: 'link',
      itemFields: [
        { kind: 'cta', key: 'link', label: 'Liên kết', labelMaxLength: 40, required: true },
      ],
      newItem: () => ({ link: { label: 'Liên kết mới', link: { kind: 'none' } } }),
    },
    { kind: 'text', key: 'copyright', label: 'Dòng bản quyền', maxLength: 120, multiline: false },
    { kind: 'text', key: 'legalName', label: 'Tên pháp nhân', maxLength: 120, multiline: false },
    { kind: 'text', key: 'taxCode', label: 'Mã số doanh nghiệp', maxLength: 40, multiline: false },
    {
      kind: 'text',
      key: 'license',
      label: 'Giấy phép',
      help: 'Số giấy phép, nơi cấp và ngày cấp, nếu ngành của bạn cần.',
      maxLength: 160,
      multiline: true,
    },
    {
      kind: 'text',
      key: 'responsible',
      label: 'Người chịu trách nhiệm chuyên môn',
      maxLength: 120,
      multiline: false,
    },
  ],
  sampleContent: (variant) => ({
    businessName: '',
    address: 'Địa chỉ của bạn',
    phone: 'Số điện thoại',
    hours: 'Giờ làm việc',
    links: [],
    copyright: '',
    ...(variant === 'legal' && {
      legalName: '[Tên công ty hoặc hộ kinh doanh]',
      taxCode: '[Mã số doanh nghiệp]',
      license: '',
      responsible: '',
    }),
  }),
  summarize: (content) =>
    content.address.trim() === '' ? 'Liên hệ · liên kết' : 'Địa chỉ · liên hệ',
});

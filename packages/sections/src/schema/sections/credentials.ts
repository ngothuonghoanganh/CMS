import { EMPTY_IMAGE, imageRefSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const ITEMS_MIN = 1;
const ITEMS_MAX = 8;
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;

export const credentialKinds = ['licence', 'certificate', 'award'] as const;
export const credentialKindLabels: Record<(typeof credentialKinds)[number], string> = {
  licence: 'Giấy phép',
  certificate: 'Chứng nhận',
  award: 'Giải thưởng',
};

/** One licence, certificate or award, as written on the document. */
const credentialSchema = z.object({
  kind: z.enum(credentialKinds),
  name: textSchema(100),
  issuer: textSchema(100),
  number: textSchema(60),
  year: z.number().int().min(YEAR_MIN).max(YEAR_MAX).nullable(),
  logo: imageRefSchema,
});

/**
 * Licences and certificates, plus an optional rating. A rating names where it comes from, or
 * publishing waits (ADR-038). Nothing here is mandatory for healthcare: ADR-006 is unchanged.
 */
export const credentialsContentSchema = z.object({
  heading: textSchema(80),
  items: z.array(credentialSchema).min(ITEMS_MIN).max(ITEMS_MAX),
  rating: textSchema(20),
  ratingSource: textSchema(100),
});
export type CredentialsContent = z.infer<typeof credentialsContentSchema>;
export type Credential = CredentialsContent['items'][number];

function credential(kind: Credential['kind'], name: string): Credential {
  return { kind, name, issuer: '', number: '', year: null, logo: { ...EMPTY_IMAGE } };
}

export const credentialsSection = defineSection<CredentialsContent>({
  type: 'credentials',
  label: 'Giấy phép & chứng nhận',
  description: 'Giấy phép hoạt động, chứng nhận và giải thưởng, ghi rõ nơi cấp và số.',
  category: 'team',
  contentSchema: credentialsContentSchema,
  variants: [
    {
      id: 'badges',
      label: 'Lưới huy hiệu',
      description: 'Mỗi giấy phép hay chứng nhận một ô, có logo nếu có.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
    },
    {
      id: 'license_strip',
      label: 'Dải giấy phép',
      description: 'Một dải mảnh liệt kê giấy phép, hợp đặt ngay dưới Hero.',
      hasMedia: false,
      motion: { accents: ['lines'] },
      hiddenFields: ['heading', 'items.logo'],
    },
  ],
  defaultVariant: 'badges',
  defaultColorScheme: 'soft',
  singleton: false,
  fields: [
    { kind: 'text', key: 'heading', label: 'Tiêu đề', maxLength: 80, multiline: false },
    {
      kind: 'list',
      key: 'items',
      label: 'Giấy phép & chứng nhận',
      itemLabel: 'Mục',
      min: ITEMS_MIN,
      max: ITEMS_MAX,
      itemTitleKey: 'name',
      itemFields: [
        {
          kind: 'select',
          key: 'kind',
          label: 'Loại',
          options: credentialKinds.map((value) => ({
            value,
            label: credentialKindLabels[value],
          })),
        },
        {
          kind: 'text',
          key: 'name',
          label: 'Tên',
          placeholder: 'Ví dụ: Giấy phép hoạt động khám bệnh, chữa bệnh',
          maxLength: 100,
          multiline: false,
          required: true,
        },
        {
          kind: 'text',
          key: 'issuer',
          label: 'Nơi cấp',
          placeholder: 'Ví dụ: Sở Y tế TP.HCM',
          maxLength: 100,
          multiline: false,
        },
        { kind: 'text', key: 'number', label: 'Số', maxLength: 60, multiline: false },
        {
          kind: 'number',
          key: 'year',
          label: 'Năm cấp',
          placeholder: 'Ví dụ: 2021',
          min: YEAR_MIN,
          max: YEAR_MAX,
        },
        {
          kind: 'image',
          key: 'logo',
          label: 'Logo',
          recommendedSize: '240 × 240 px, nền trong suốt',
        },
      ],
      newItem: () => credential('certificate', 'Tên chứng nhận'),
    },
    {
      kind: 'text',
      key: 'rating',
      label: 'Điểm đánh giá',
      help: 'Không bắt buộc. Có điểm thì phải ghi nguồn.',
      placeholder: 'Ví dụ: 4,9/5',
      maxLength: 20,
      multiline: false,
    },
    {
      kind: 'text',
      key: 'ratingSource',
      label: 'Nguồn của điểm',
      placeholder: 'Ví dụ: 1.200 đánh giá trên Google, tháng 11/2026',
      maxLength: 100,
      multiline: false,
      requiredWith: 'rating',
    },
  ],
  sampleContent: () => ({
    heading: 'Giấy phép và chứng nhận',
    items: [
      credential('licence', 'Giấy phép hoạt động'),
      credential('certificate', 'Chứng nhận chất lượng'),
    ],
    rating: '',
    ratingSource: '',
  }),
  summarize: (content) => `${content.items.length} giấy phép, chứng nhận`,
});

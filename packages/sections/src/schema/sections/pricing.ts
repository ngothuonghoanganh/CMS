import { ctaSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const ITEMS_MIN = 1;
const ITEMS_MAX = 12;
/** Side by side, more than four plans stop reading as a comparison. */
const SIDE_BY_SIDE_MAX = 4;
const PERIODS_MIN = 1;
const PERIODS_MAX = 120;

/** Fields only "Trả góp" shows. */
const INSTALLMENT_FIELDS = ['items.perPeriod', 'items.periods', 'items.total', 'items.rate'];

/**
 * One price. Prices are text ("từ 1.200.000đ"), so the advertising check still reads them. An
 * installment states its total cost: a buyer must see what they pay in all, not only per month.
 */
const pricingItemSchema = z.object({
  name: textSchema(60),
  price: textSchema(40),
  unit: textSchema(30),
  includes: textSchema(300),
  featured: z.boolean(),
  perPeriod: textSchema(40),
  periods: z.number().int().min(PERIODS_MIN).max(PERIODS_MAX).nullable(),
  total: textSchema(40),
  rate: textSchema(60),
});

export const pricingContentSchema = z.object({
  heading: textSchema(80),
  items: z
    .array(pricingItemSchema)
    .min(ITEMS_MIN)
    .max(ITEMS_MAX)
    .refine(
      (items) => items.filter((item) => item.featured).length <= 1,
      'Chỉ một mục được làm nổi bật',
    ),
  note: textSchema(160),
  cta: ctaSchema,
});
export type PricingContent = z.infer<typeof pricingContentSchema>;
export type PricingItem = PricingContent['items'][number];

function item(name: string, price: string, unit: string, includes: string): PricingItem {
  return {
    name,
    price,
    unit,
    includes,
    featured: false,
    perPeriod: '',
    periods: null,
    total: '',
    rate: '',
  };
}

function sampleItems(variantId: string): PricingItem[] {
  if (variantId === 'list') {
    return [
      item('Dịch vụ cơ bản', 'từ 300.000đ', '/lần', ''),
      item('Dịch vụ nâng cao', 'từ 650.000đ', '/lần', ''),
      item('Gói chăm sóc định kỳ', 'từ 1.500.000đ', '/tháng', ''),
    ];
  }
  const included = 'Tư vấn ban đầu\nTheo dõi sau dịch vụ';
  return [
    item('Gói cơ bản', '1.500.000đ', '', included),
    { ...item('Gói tiêu chuẩn', '2.900.000đ', '', included), featured: true },
    item('Gói toàn diện', '4.500.000đ', '', included),
  ];
}

export const pricingSection = defineSection<PricingContent>({
  type: 'pricing',
  label: 'Bảng giá',
  description: 'Giá dịch vụ, các gói hoặc trả góp, ghi rõ tổng chi phí.',
  category: 'offer',
  contentSchema: pricingContentSchema,
  variants: [
    {
      id: 'list',
      label: 'Danh sách giá',
      description: 'Mỗi dịch vụ một dòng với giá, như bảng giá hoặc thực đơn.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
      hiddenFields: ['items.featured', ...INSTALLMENT_FIELDS],
      listLabels: { items: { label: 'Các dịch vụ', itemLabel: 'Dịch vụ' } },
    },
    {
      id: 'tiers',
      label: 'Các gói',
      description: 'Hai tới bốn gói đặt cạnh nhau, một gói có thể nổi bật.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
      hiddenFields: INSTALLMENT_FIELDS,
      listMax: { items: SIDE_BY_SIDE_MAX },
    },
    {
      id: 'installment',
      label: 'Trả góp',
      description: 'Mỗi gói ghi số tiền mỗi kỳ, số kỳ và tổng chi phí phải trả.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
      listMax: { items: SIDE_BY_SIDE_MAX },
    },
  ],
  defaultVariant: 'tiers',
  defaultColorScheme: 'light',
  singleton: false,
  fields: [
    { kind: 'text', key: 'heading', label: 'Tiêu đề', maxLength: 80, multiline: false },
    {
      kind: 'list',
      key: 'items',
      label: 'Các gói',
      itemLabel: 'Gói',
      min: ITEMS_MIN,
      max: ITEMS_MAX,
      itemTitleKey: 'name',
      itemFields: [
        {
          kind: 'text',
          key: 'name',
          label: 'Tên',
          maxLength: 60,
          multiline: false,
          required: true,
        },
        {
          kind: 'text',
          key: 'price',
          label: 'Giá',
          help: 'Ghi như khách sẽ trả, ví dụ “từ 1.200.000đ”.',
          placeholder: 'Ví dụ: 1.200.000đ',
          maxLength: 40,
          multiline: false,
          required: true,
        },
        {
          kind: 'text',
          key: 'unit',
          label: 'Đơn vị',
          placeholder: 'Ví dụ: /tháng, /buổi',
          maxLength: 30,
          multiline: false,
        },
        {
          kind: 'text',
          key: 'includes',
          label: 'Gồm những gì',
          help: 'Mỗi ý một dòng.',
          maxLength: 300,
          multiline: true,
        },
        { kind: 'boolean', key: 'featured', label: 'Làm nổi bật', help: 'Tối đa một gói.' },
        {
          kind: 'text',
          key: 'perPeriod',
          label: 'Số tiền mỗi kỳ',
          placeholder: 'Ví dụ: 1.250.000đ/tháng',
          maxLength: 40,
          multiline: false,
        },
        {
          kind: 'number',
          key: 'periods',
          label: 'Số kỳ',
          placeholder: 'Ví dụ: 12',
          min: PERIODS_MIN,
          max: PERIODS_MAX,
        },
        {
          kind: 'text',
          key: 'total',
          label: 'Tổng chi phí',
          help: 'Tổng số tiền khách phải trả, gồm lãi và phí. Bắt buộc với trả góp.',
          placeholder: 'Ví dụ: 15.000.000đ',
          maxLength: 40,
          multiline: false,
          required: true,
        },
        {
          kind: 'text',
          key: 'rate',
          label: 'Lãi suất hoặc phí',
          placeholder: 'Ví dụ: Lãi suất 0%, phí hồ sơ 0đ',
          maxLength: 60,
          multiline: false,
        },
      ],
      newItem: (variantId) => item(variantId === 'list' ? 'Dịch vụ mới' : 'Gói mới', '', '', ''),
    },
    {
      kind: 'text',
      key: 'note',
      label: 'Chú thích',
      placeholder: 'Ví dụ: Giá đã gồm VAT',
      maxLength: 160,
      multiline: false,
    },
    { kind: 'cta', key: 'cta', label: 'Nút', labelMaxLength: 40 },
  ],
  sampleContent: (variantId) => ({
    heading: variantId === 'installment' ? 'Trả góp nhẹ nhàng, minh bạch' : 'Bảng giá',
    items: sampleItems(variantId),
    note: 'Giá đã gồm VAT.',
    cta: { label: '', link: { kind: 'none' } },
  }),
  summarize: (content, variantId) =>
    content.heading.trim() === ''
      ? `${content.items.length} ${variantId === 'list' ? 'dịch vụ' : 'gói'}`
      : `“${content.heading}”`,
});

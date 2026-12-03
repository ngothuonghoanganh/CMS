import { EMPTY_IMAGE, imageRefSchema, mapsLinkSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const PLACES_MIN = 1;
const PLACES_MAX = 8;
const DIRECTIONS_LABEL = 'Chỉ đường';

/**
 * One place: where it is and when it opens. "Chỉ đường" opens Google Maps in a new tab; the page
 * embeds no map and loads no script of a third party (ADR-038).
 */
const placeSchema = z.object({
  name: textSchema(80),
  address: textSchema(200),
  hours: textSchema(160),
  phone: textSchema(20),
  directions: z.object({ label: textSchema(40), link: mapsLinkSchema }),
  photo: imageRefSchema,
});

export const locationContentSchema = z.object({
  heading: textSchema(80),
  items: z.array(placeSchema).min(PLACES_MIN).max(PLACES_MAX),
});
export type LocationContent = z.infer<typeof locationContentSchema>;
export type LocationPlace = LocationContent['items'][number];

function place(name: string): LocationPlace {
  return {
    name,
    address: '',
    hours: 'Thứ 2 – Thứ 7: 8:00 – 20:00\nChủ nhật: 8:00 – 12:00',
    phone: '',
    directions: { label: '', link: { kind: 'url', url: '' } },
    photo: { ...EMPTY_IMAGE },
  };
}

export const locationSection = defineSection<LocationContent>({
  type: 'location',
  label: 'Địa điểm',
  description: 'Địa chỉ, giờ mở cửa và nút chỉ đường bằng Google Maps.',
  category: 'form',
  contentSchema: locationContentSchema,
  variants: [
    {
      id: 'map_hours',
      label: 'Địa chỉ & giờ mở cửa',
      description: 'Một địa điểm với ảnh mặt tiền, giờ mở cửa và nút chỉ đường.',
      hasMedia: true,
      motion: { accents: ['lines'] },
      listMax: { items: 1 },
    },
    {
      id: 'branches',
      label: 'Các chi nhánh',
      description: 'Tối đa 8 chi nhánh, mỗi nơi một thẻ có nút chỉ đường.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
      listMin: { items: 2 },
    },
  ],
  defaultVariant: 'map_hours',
  defaultColorScheme: 'light',
  singleton: false,
  fields: [
    { kind: 'text', key: 'heading', label: 'Tiêu đề', maxLength: 80, multiline: false },
    {
      kind: 'list',
      key: 'items',
      label: 'Địa điểm',
      itemLabel: 'Địa điểm',
      min: PLACES_MIN,
      max: PLACES_MAX,
      itemTitleKey: 'name',
      itemFields: [
        {
          kind: 'text',
          key: 'name',
          label: 'Tên',
          placeholder: 'Ví dụ: Chi nhánh Quận 3',
          maxLength: 80,
          multiline: false,
        },
        {
          kind: 'text',
          key: 'address',
          label: 'Địa chỉ',
          placeholder: 'Số nhà, đường, phường, thành phố',
          maxLength: 200,
          multiline: true,
          required: true,
        },
        { kind: 'text', key: 'hours', label: 'Giờ mở cửa', maxLength: 160, multiline: true },
        {
          kind: 'text',
          key: 'phone',
          label: 'Điện thoại',
          placeholder: '0901 234 567',
          maxLength: 20,
          multiline: false,
        },
        {
          kind: 'cta',
          key: 'directions',
          label: 'Nút chỉ đường',
          help: 'Dán link Google Maps của địa điểm (Chia sẻ → Sao chép đường liên kết).',
          labelMaxLength: 40,
          linkKinds: ['url'],
          urlRule: 'google_maps',
          defaultLabel: DIRECTIONS_LABEL,
        },
        {
          kind: 'image',
          key: 'photo',
          label: 'Ảnh mặt tiền',
          recommendedSize: '1200 × 800 px',
        },
      ],
      newItem: () => place('Chi nhánh mới'),
    },
  ],
  sampleContent: (variantId) => ({
    heading: variantId === 'branches' ? 'Hệ thống chi nhánh' : 'Ghé thăm chúng tôi',
    items: variantId === 'branches' ? [place('Chi nhánh 1'), place('Chi nhánh 2')] : [place('')],
  }),
  summarize: (content) =>
    content.heading.trim() === '' ? `${content.items.length} địa điểm` : `“${content.heading}”`,
});

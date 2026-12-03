import { EMPTY_IMAGE, imageRefSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const IMAGES_MIN = 3;
const IMAGES_MAX = 12;
const SAMPLE_IMAGES = 6;

/** One photo, described for this use of it, with an optional caption (ADR-038). */
const photoSchema = z.object({ image: imageRefSchema, caption: textSchema(120) });

export const galleryContentSchema = z.object({
  heading: textSchema(80),
  items: z.array(photoSchema).min(IMAGES_MIN).max(IMAGES_MAX),
});
export type GalleryContent = z.infer<typeof galleryContentSchema>;

function photo() {
  return { image: { ...EMPTY_IMAGE }, caption: '' };
}

export const gallerySection = defineSection<GalleryContent>({
  type: 'gallery',
  label: 'Thư viện ảnh',
  description: 'Ảnh thật về không gian, sản phẩm hay kết quả công việc.',
  category: 'gallery',
  contentSchema: galleryContentSchema,
  variants: [
    {
      id: 'grid',
      label: 'Lưới ảnh',
      description: 'Các ảnh cùng cỡ, xếp thành lưới.',
      // Photos are the whole content: nothing beside them to reorder on phones.
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
    },
    {
      id: 'carousel',
      label: 'Cuộn ngang',
      description: 'Một hàng ảnh cuộn ngang, vuốt trên điện thoại, dùng được bằng bàn phím.',
      hasMedia: false,
      motion: { accents: ['lines'] },
    },
    {
      id: 'bento',
      label: 'Bento',
      description: 'Ảnh đầu tiên lớn, các ảnh sau nhỏ hơn quanh nó.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
    },
  ],
  defaultVariant: 'grid',
  defaultColorScheme: 'light',
  singleton: false,
  fields: [
    { kind: 'text', key: 'heading', label: 'Tiêu đề', maxLength: 80, multiline: false },
    {
      kind: 'list',
      key: 'items',
      label: 'Ảnh',
      itemLabel: 'Ảnh',
      min: IMAGES_MIN,
      max: IMAGES_MAX,
      itemTitleKey: 'image',
      itemFields: [
        {
          kind: 'image',
          key: 'image',
          label: 'Ảnh',
          required: true,
          recommendedSize: '1200 × 900 px',
        },
        {
          kind: 'text',
          key: 'caption',
          label: 'Chú thích',
          maxLength: 120,
          multiline: false,
        },
      ],
      newItem: photo,
    },
  ],
  sampleContent: () => ({
    heading: 'Hình ảnh thực tế',
    items: Array.from({ length: SAMPLE_IMAGES }, photo),
  }),
  summarize: (content) => `${content.items.length} ảnh`,
});

import { EMPTY_IMAGE, imageRefSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const PEOPLE_MIN = 1;
const PEOPLE_MAX = 12;
/** Cards read as a team from two people on. */
const CARDS_MIN = 2;

/**
 * One person of the team: who they are and what entitles them to practise. Every detail is a fact
 * about a real person, so the AI writes none of it (ADR-031).
 */
const personSchema = z.object({
  photo: imageRefSchema,
  name: textSchema(60),
  role: textSchema(60),
  degree: textSchema(100),
  licence: textSchema(60),
  bio: textSchema(160),
});

export const teamContentSchema = z.object({
  heading: textSchema(80),
  intro: textSchema(200),
  items: z.array(personSchema).min(PEOPLE_MIN).max(PEOPLE_MAX),
});
export type TeamContent = z.infer<typeof teamContentSchema>;
export type TeamPerson = TeamContent['items'][number];

function person(role: string): TeamPerson {
  return {
    photo: { ...EMPTY_IMAGE },
    name: 'Họ và tên',
    role,
    degree: '',
    licence: '',
    bio: '',
  };
}

export const teamSection = defineSection<TeamContent>({
  type: 'team',
  label: 'Đội ngũ',
  description: 'Những người khách sẽ gặp: ảnh, chức danh, bằng cấp, chứng chỉ hành nghề.',
  category: 'team',
  contentSchema: teamContentSchema,
  variants: [
    {
      id: 'cards',
      label: 'Lưới thẻ',
      description: 'Mỗi người một thẻ có ảnh, xếp thành lưới.',
      hasMedia: false,
      motion: { grid: true, accents: ['lines'] },
      listMin: { items: CARDS_MIN },
    },
    {
      id: 'featured',
      label: 'Một người nổi bật',
      description: 'Người đầu tiên lớn, kèm giới thiệu; những người sau xếp thành danh sách.',
      hasMedia: true,
      motion: { grid: true, accents: ['lines'] },
    },
  ],
  defaultVariant: 'cards',
  defaultColorScheme: 'light',
  singleton: false,
  fields: [
    { kind: 'text', key: 'heading', label: 'Tiêu đề', maxLength: 80, multiline: false },
    { kind: 'text', key: 'intro', label: 'Mở đầu', maxLength: 200, multiline: true },
    {
      kind: 'list',
      key: 'items',
      label: 'Thành viên',
      itemLabel: 'Người',
      min: PEOPLE_MIN,
      max: PEOPLE_MAX,
      itemTitleKey: 'name',
      itemFields: [
        { kind: 'image', key: 'photo', label: 'Ảnh', recommendedSize: '600 × 750 px' },
        {
          kind: 'text',
          key: 'name',
          label: 'Họ và tên',
          maxLength: 60,
          multiline: false,
          required: true,
        },
        {
          kind: 'text',
          key: 'role',
          label: 'Chức danh',
          placeholder: 'Ví dụ: Bác sĩ chỉnh nha',
          maxLength: 60,
          multiline: false,
        },
        {
          kind: 'text',
          key: 'degree',
          label: 'Bằng cấp',
          placeholder: 'Ví dụ: Thạc sĩ Răng Hàm Mặt, ĐH Y Dược TP.HCM',
          maxLength: 100,
          multiline: false,
        },
        {
          kind: 'text',
          key: 'licence',
          label: 'Số chứng chỉ hành nghề',
          maxLength: 60,
          multiline: false,
        },
        {
          kind: 'text',
          key: 'bio',
          label: 'Giới thiệu một câu',
          maxLength: 160,
          multiline: true,
        },
      ],
      newItem: () => person('Chức danh'),
    },
  ],
  sampleContent: () => ({
    heading: 'Đội ngũ của chúng tôi',
    intro: 'Những người trực tiếp đồng hành cùng bạn.',
    items: [person('Chức danh'), person('Chức danh'), person('Chức danh')],
  }),
  summarize: (content) =>
    content.heading.trim() === '' ? `${content.items.length} người` : `“${content.heading}”`,
});

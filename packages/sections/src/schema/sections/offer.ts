import { ctaSchema, dateSchema, textSchema } from '@plp/contracts';
import { z } from 'zod';
import { defineSection } from '../define.js';

const GIFTS_MAX = 3;
const SLOTS_MIN = 1;
const SLOTS_MAX = 9999;

/** Vietnam keeps UTC+7 all year: an offer ends at 23:59:59 there on its deadline (ADR-038). */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * The first instant after an offer ends, in ms since the epoch: midnight in Vietnam after the
 * deadline day. Null when the deadline is not a "YYYY-MM-DD" date.
 */
export function offerEndsAt(deadline: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
  if (!match) {
    return null;
  }
  const nextDay = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1);
  return nextDay - VIETNAM_OFFSET_MS;
}

/** Whether an offer with this deadline has ended at `now` (ms). No deadline never ends. */
export function isOfferExpired(deadline: string, now: number): boolean {
  const endsAt = offerEndsAt(deadline);
  return endsAt !== null && now >= endsAt;
}

/** "2026-12-31" as Vietnamese readers write it: "31/12/2026". */
export function formatDeadline(deadline: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : deadline;
}

const giftSchema = z.object({ text: textSchema(80) });

/**
 * One offer: what it is, what it is worth and on which conditions, always shown together. The
 * deadline and the number of places are facts the business enters itself; nothing counts sign-ups
 * and nothing renews an offer on its own (ADR-038).
 */
export const offerContentSchema = z.object({
  name: textSchema(80),
  value: textSchema(40),
  conditions: textSchema(300),
  deadline: dateSchema,
  slots: z.number().int().min(SLOTS_MIN).max(SLOTS_MAX).nullable(),
  gifts: z.array(giftSchema).max(GIFTS_MAX),
  cta: ctaSchema,
});
export type OfferContent = z.infer<typeof offerContentSchema>;

export const offerSection = defineSection<OfferContent>({
  type: 'offer',
  label: 'Ưu đãi',
  description: 'Một ưu đãi cụ thể, kèm điều kiện, hạn chót hoặc số suất.',
  category: 'offer',
  contentSchema: offerContentSchema,
  variants: [
    {
      id: 'card',
      label: 'Thẻ ưu đãi',
      description: 'Giá trị ưu đãi nổi bật, điều kiện ngay bên dưới và một nút.',
      hasMedia: false,
      motion: { accents: ['lines'] },
      hiddenFields: ['deadline', 'slots'],
    },
    {
      id: 'deadline',
      label: 'Có hạn chót',
      description: 'Đếm ngược tới hạn chót; hết hạn thì trang tự báo ưu đãi đã kết thúc.',
      hasMedia: false,
      motion: { accents: ['lines'] },
      hiddenFields: ['slots'],
    },
    {
      id: 'slots',
      label: 'Số suất có hạn',
      description: 'Kiểu vé, ghi rõ còn bao nhiêu suất do bạn tự cập nhật.',
      hasMedia: false,
      motion: { accents: ['lines'] },
      hiddenFields: ['deadline'],
    },
  ],
  defaultVariant: 'card',
  defaultColorScheme: 'soft',
  singleton: false,
  fields: [
    {
      kind: 'text',
      key: 'name',
      label: 'Tên ưu đãi',
      maxLength: 80,
      multiline: false,
      required: true,
    },
    {
      kind: 'text',
      key: 'value',
      label: 'Giá trị',
      help: 'Ngắn gọn, ví dụ “Giảm 30%” hay “Tặng 1 buổi”.',
      placeholder: 'Ví dụ: Giảm 30%',
      maxLength: 40,
      multiline: false,
    },
    {
      kind: 'text',
      key: 'conditions',
      label: 'Điều kiện',
      help: 'Ai được hưởng, áp dụng cho gì. Luôn hiện ngay cạnh ưu đãi.',
      maxLength: 300,
      multiline: true,
      required: true,
    },
    {
      kind: 'date',
      key: 'deadline',
      label: 'Hạn chót',
      help: 'Ưu đãi kết thúc lúc 23:59 giờ Việt Nam của ngày này.',
      required: true,
      ends: true,
    },
    {
      kind: 'number',
      key: 'slots',
      label: 'Số suất còn lại',
      help: 'Bạn tự nhập và tự sửa khi số suất thay đổi.',
      placeholder: 'Ví dụ: 20',
      min: SLOTS_MIN,
      max: SLOTS_MAX,
      required: true,
    },
    {
      kind: 'list',
      key: 'gifts',
      label: 'Quà tặng kèm',
      itemLabel: 'Quà tặng',
      min: 0,
      max: GIFTS_MAX,
      itemTitleKey: 'text',
      itemFields: [
        {
          kind: 'text',
          key: 'text',
          label: 'Quà tặng',
          maxLength: 80,
          multiline: false,
          required: true,
        },
      ],
      newItem: () => ({ text: 'Quà tặng kèm' }),
    },
    { kind: 'cta', key: 'cta', label: 'Nút', labelMaxLength: 40, required: true },
  ],
  sampleContent: () => ({
    name: 'Ưu đãi cho khách hàng mới',
    value: 'Giảm 20%',
    conditions: 'Áp dụng cho lần đầu sử dụng dịch vụ. Không cộng dồn với ưu đãi khác.',
    deadline: '',
    slots: null,
    gifts: [],
    cta: { label: 'Nhận ưu đãi', link: { kind: 'none' } },
  }),
  summarize: (content) => (content.name.trim() === '' ? 'Chưa có tên' : `“${content.name}”`),
});

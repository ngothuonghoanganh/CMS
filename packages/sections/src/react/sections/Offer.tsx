import { formatDeadline, isOfferExpired, type OfferContent } from '../../schema/sections/offer.js';
import { MOTION_TEXT } from '../motion/parts.js';
import { CtaButton, Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Offer.module.css';
import { endedText, OfferDeadline } from './OfferDeadline.js';

/**
 * One offer with its conditions beside it. "Có hạn chót" counts down to the deadline and ends on
 * its own; "Số suất có hạn" shows the number of places the business entered (ADR-038).
 */
export function OfferSection({ section, content, ctx }: SectionProps<OfferContent>) {
  const canvas = ctx.mode === 'edit';
  // A preview of the template library draws in edit mode without editing.
  const editing = canvas && ctx.onTextChange !== undefined;
  const variant = section.variant;
  const hasDeadline = variant === 'deadline' && content.deadline !== '';
  const button = (
    <div className={styles.actions} {...MOTION_TEXT}>
      <CtaButton
        ctx={ctx}
        sectionId={section.id}
        path="cta"
        cta={content.cta}
        className={styles.button}
      />
    </div>
  );

  let closing = button;
  if (hasDeadline && canvas) {
    // The canvas keeps the button editable and says when the offer has ended already.
    closing = (
      <>
        <p className={styles.deadline}>
          <span className={styles.deadlineDate}>Hạn chót: {formatDeadline(content.deadline)}</span>
          {ctx.now !== undefined && isOfferExpired(content.deadline, ctx.now) ? (
            <span className={styles.endedNote}>{endedText(content.deadline)}</span>
          ) : null}
        </p>
        {button}
      </>
    );
  } else if (hasDeadline) {
    closing = (
      <OfferDeadline
        deadline={content.deadline}
        expiredAtRender={ctx.now !== undefined && isOfferExpired(content.deadline, ctx.now)}
      >
        {button}
      </OfferDeadline>
    );
  }

  const rootClass = [styles.root, variant === 'slots' ? styles.ticket : undefined]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={rootClass}>
      <div className={styles.card}>
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="value"
          part
          value={content.value}
          as="p"
          className={styles.value}
          placeholder="Giá trị, ví dụ Giảm 30%"
        />
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="name"
          part
          value={content.name}
          as="h2"
          className={styles.name}
          placeholder="Tên ưu đãi"
        />
        {variant === 'slots' && (content.slots !== null || editing) ? (
          <p className={styles.slots} {...MOTION_TEXT}>
            {content.slots === null ? 'Chưa nhập số suất' : `Còn ${content.slots} suất`}
          </p>
        ) : null}
        {content.gifts.length > 0 ? (
          <ul className={styles.gifts} {...MOTION_TEXT}>
            {content.gifts.map((gift, index) => (
              <li key={index} className={styles.gift}>
                <Text
                  ctx={ctx}
                  sectionId={section.id}
                  path={`gifts.${index}.text`}
                  value={gift.text}
                  placeholder="Quà tặng"
                />
              </li>
            ))}
          </ul>
        ) : null}
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="conditions"
          part
          value={content.conditions}
          as="p"
          className={styles.conditions}
          multiline
          placeholder="Điều kiện áp dụng"
        />
        {closing}
      </div>
    </div>
  );
}

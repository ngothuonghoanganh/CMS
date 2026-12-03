import { isCtaUsed } from '../../schema/links.js';
import type { PricingContent, PricingItem } from '../../schema/sections/pricing.js';
import { MOTION_TEXT } from '../motion/parts.js';
import { CtaButton, Text } from '../primitives.js';
import type { RenderContext } from '../context.js';
import type { SectionProps } from '../types.js';
import styles from './Pricing.module.css';

interface ItemProps {
  item: PricingItem;
  index: number;
  sectionId: string;
  ctx: RenderContext;
}

/** "Gồm những gì", one point per line. */
function Includes({ item, index, sectionId, ctx }: ItemProps) {
  if (ctx.mode === 'edit') {
    return (
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.includes`}
        value={item.includes}
        as="div"
        className={styles.includes}
        multiline
        placeholder="Gồm những gì, mỗi ý một dòng"
      />
    );
  }
  const points = item.includes
    .split('\n')
    .map((point) => point.trim())
    .filter((point) => point !== '');
  return points.length === 0 ? null : (
    <ul className={styles.points}>
      {points.map((point, pointIndex) => (
        <li key={pointIndex}>{point}</li>
      ))}
    </ul>
  );
}

function Price({ item, index, sectionId, ctx }: ItemProps) {
  return (
    <p className={styles.price}>
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.price`}
        value={item.price}
        className={styles.amount}
        placeholder="Giá"
      />
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.unit`}
        value={item.unit}
        className={styles.unit}
        placeholder="/đơn vị"
      />
    </p>
  );
}

/**
 * The terms of an installment: per period, how many periods, the total cost and the rate. The
 * total always shows: a buyer must see what they pay in all (ADR-038).
 */
function Installment({ item, index, sectionId, ctx }: ItemProps) {
  // The canvas shows every term to fill in; a preview of the template library does not.
  const editing = ctx.mode === 'edit' && ctx.onTextChange !== undefined;
  const periods = item.periods === null ? null : `${item.periods} kỳ`;
  return (
    <dl className={styles.terms}>
      {item.perPeriod.trim() !== '' || editing ? (
        <div className={styles.term}>
          <dt>Mỗi kỳ</dt>
          <dd>
            <Text
              ctx={ctx}
              sectionId={sectionId}
              path={`items.${index}.perPeriod`}
              value={item.perPeriod}
              placeholder="Số tiền mỗi kỳ"
            />
          </dd>
        </div>
      ) : null}
      {periods !== null || editing ? (
        <div className={styles.term}>
          <dt>Số kỳ</dt>
          <dd>{periods ?? 'Chưa nhập'}</dd>
        </div>
      ) : null}
      <div className={`${styles.term} ${styles.total}`}>
        <dt>Tổng chi phí</dt>
        <dd>
          <Text
            ctx={ctx}
            sectionId={sectionId}
            path={`items.${index}.total`}
            value={item.total}
            placeholder="Tổng chi phí"
          />
        </dd>
      </div>
      {item.rate.trim() !== '' || editing ? (
        <div className={styles.term}>
          <dt>Lãi suất, phí</dt>
          <dd>
            <Text
              ctx={ctx}
              sectionId={sectionId}
              path={`items.${index}.rate`}
              value={item.rate}
              placeholder="Lãi suất hoặc phí"
            />
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

/**
 * Prices as a list (a menu), as plans side by side, or as installments with their total cost.
 * Prices are text the business writes; nothing computes them.
 */
export function PricingSection({ section, content, ctx }: SectionProps<PricingContent>) {
  const variant = section.variant;
  const list = variant === 'list';
  const rootClass = [styles.root, list ? styles.list : styles.plans].join(' ');
  return (
    <div className={rootClass}>
      <Text
        ctx={ctx}
        sectionId={section.id}
        path="heading"
        part
        value={content.heading}
        as="h2"
        className={styles.heading}
        placeholder="Tiêu đề (không bắt buộc)"
      />
      <ul className={styles.items}>
        {content.items.map((item, index) => {
          const props = { item, index, sectionId: section.id, ctx };
          const featured = !list && item.featured;
          return (
            <li
              key={index}
              className={featured ? `${styles.item} ${styles.featured}` : styles.item}
              {...MOTION_TEXT}
            >
              {featured ? <span className={styles.badge}>Nổi bật</span> : null}
              <div className={styles.head}>
                <Text
                  ctx={ctx}
                  sectionId={section.id}
                  path={`items.${index}.name`}
                  value={item.name}
                  as="h3"
                  className={styles.name}
                  placeholder="Tên"
                />
                <Price {...props} />
              </div>
              <Includes {...props} />
              {variant === 'installment' ? <Installment {...props} /> : null}
            </li>
          );
        })}
      </ul>
      <Text
        ctx={ctx}
        sectionId={section.id}
        path="note"
        part
        value={content.note}
        as="p"
        className={styles.note}
        placeholder="Chú thích, ví dụ Giá đã gồm VAT"
      />
      {isCtaUsed(content.cta) ? (
        <div className={styles.actions} {...MOTION_TEXT}>
          <CtaButton ctx={ctx} sectionId={section.id} path="cta" cta={content.cta} />
        </div>
      ) : null}
    </div>
  );
}

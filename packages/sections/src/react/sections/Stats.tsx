import type { StatsContent } from '../../schema/sections/stats.js';
import { MOTION_TEXT } from '../motion/parts.js';
import { Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Stats.module.css';

/**
 * A row of figures. Off the canvas each figure is drawn twice: once to see, which may count up to
 * its value when the section moves (ADR-032), and once for screen readers, always the real value.
 */
export function StatsSection({ section, content, ctx }: SectionProps<StatsContent>) {
  const editing = ctx.mode === 'edit' && ctx.onTextChange !== undefined;
  // "Số cỡ lớn" (ADR-038): one figure per row, large, with where it comes from.
  const big = section.variant === 'big';
  return (
    <div className={big ? [styles.root, styles.big].join(' ') : styles.root}>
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
        {content.items.map((item, index) => (
          <li key={index} className={styles.item} {...MOTION_TEXT}>
            {editing ? (
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.value`}
                value={item.value}
                className={styles.value}
                placeholder="Con số"
              />
            ) : item.value.trim() === '' ? (
              // Only a preview has no figure yet: publishing needs one (ADR-031). A dash holds
              // its place, so the label does not read as the figure.
              <span className={styles.value} aria-hidden="true">
                —
              </span>
            ) : (
              <span className={styles.value}>
                <span aria-hidden="true" data-m-count="">
                  {item.value}
                </span>
                <span className={styles.spoken}>{item.value}</span>
              </span>
            )}
            <span className={styles.meaning}>
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.label`}
                value={item.label}
                className={styles.label}
                placeholder="Ý nghĩa của con số"
              />
              {big && (editing || (item.source ?? '').trim() !== '') ? (
                <Text
                  ctx={ctx}
                  sectionId={section.id}
                  path={`items.${index}.source`}
                  value={item.source ?? ''}
                  className={styles.source}
                  placeholder="Nguồn của con số"
                />
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

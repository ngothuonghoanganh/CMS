import {
  credentialKindLabels,
  type CredentialsContent,
} from '../../schema/sections/credentials.js';
import { MOTION_TEXT } from '../motion/parts.js';
import { SectionImage, Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Credentials.module.css';

/**
 * Licences, certificates and awards as written on the documents, and a rating with its source.
 * "Dải giấy phép" is one slim line of them, to sit right under the Hero.
 */
export function CredentialsSection({ section, content, ctx }: SectionProps<CredentialsContent>) {
  const strip = section.variant === 'license_strip';
  const editing = ctx.mode === 'edit' && ctx.onTextChange !== undefined;
  const showRating = editing || content.rating.trim() !== '';
  return (
    <div className={strip ? `${styles.root} ${styles.strip}` : styles.root}>
      {strip ? null : (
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
      )}
      <ul className={styles.items}>
        {content.items.map((item, index) => {
          const year = item.year === null ? '' : String(item.year);
          // "Sở Y tế TP.HCM · Số 123/GP · 2021", leaving out what is empty.
          const meta = [
            item.issuer.trim(),
            item.number.trim() === '' ? '' : `Số ${item.number.trim()}`,
            year,
          ]
            .filter((part) => part !== '')
            .join(' · ');
          return (
            <li key={index} className={styles.item} {...MOTION_TEXT}>
              {strip ? null : (
                <SectionImage
                  ctx={ctx}
                  image={item.logo}
                  className={styles.logo}
                  placeholder="Logo (không bắt buộc)"
                />
              )}
              <span className={styles.kind}>{credentialKindLabels[item.kind]}</span>
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.name`}
                value={item.name}
                className={styles.name}
                placeholder="Tên"
              />
              {editing ? (
                <span className={styles.meta}>
                  <Text
                    ctx={ctx}
                    sectionId={section.id}
                    path={`items.${index}.issuer`}
                    value={item.issuer}
                    placeholder="Nơi cấp"
                  />
                  {' · Số '}
                  <Text
                    ctx={ctx}
                    sectionId={section.id}
                    path={`items.${index}.number`}
                    value={item.number}
                    placeholder="số"
                  />
                </span>
              ) : meta === '' ? null : (
                <span className={styles.meta}>{meta}</span>
              )}
            </li>
          );
        })}
      </ul>
      {showRating ? (
        <p className={styles.rating} {...MOTION_TEXT}>
          <Text
            ctx={ctx}
            sectionId={section.id}
            path="rating"
            value={content.rating}
            as="strong"
            className={styles.score}
            placeholder="Điểm"
          />
          <Text
            ctx={ctx}
            sectionId={section.id}
            path="ratingSource"
            value={content.ratingSource}
            className={styles.source}
            placeholder="Nguồn của điểm"
          />
        </p>
      ) : null}
    </div>
  );
}

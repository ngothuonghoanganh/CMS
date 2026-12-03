import type { TeamContent } from '../../schema/sections/team.js';
import { MOTION_MEDIA, MOTION_TEXT } from '../motion/parts.js';
import { SectionImage, Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Team.module.css';

/**
 * The people a visitor will meet. "Một người nổi bật" draws the first person large beside their
 * introduction and lists the others below. A licence number is shown as written.
 */
export function TeamSection({ section, content, ctx, leading }: SectionProps<TeamContent>) {
  const featured = section.variant === 'featured';
  const mediaFirst = featured && section.mobileOrder === 'media-first';
  const rootClass = [
    styles.root,
    featured ? styles.featured : undefined,
    mediaFirst ? styles.mediaFirst : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={rootClass}>
      <div className={styles.head}>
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
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="intro"
          part
          value={content.intro}
          as="p"
          className={styles.intro}
          multiline
          placeholder="Mở đầu (không bắt buộc)"
        />
      </div>
      <ul className={styles.people}>
        {content.items.map((person, index) => (
          <li key={index} className={styles.person}>
            <div className={styles.photoWrap} {...MOTION_MEDIA}>
              <SectionImage
                ctx={ctx}
                image={person.photo}
                className={styles.photo}
                placeholder="Ảnh (không bắt buộc)"
                priority={leading && index === 0}
              />
            </div>
            <div className={styles.details} {...MOTION_TEXT}>
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.name`}
                value={person.name}
                as="h3"
                className={styles.name}
                placeholder="Họ và tên"
              />
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.role`}
                value={person.role}
                as="p"
                className={styles.role}
                placeholder="Chức danh"
              />
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.degree`}
                value={person.degree}
                as="p"
                className={styles.degree}
                placeholder="Bằng cấp"
              />
              {person.licence.trim() !== '' || ctx.mode === 'edit' ? (
                <p className={styles.licence}>
                  <span>Chứng chỉ hành nghề: </span>
                  <Text
                    ctx={ctx}
                    sectionId={section.id}
                    path={`items.${index}.licence`}
                    value={person.licence}
                    placeholder="Số chứng chỉ"
                  />
                </p>
              ) : null}
              <Text
                ctx={ctx}
                sectionId={section.id}
                path={`items.${index}.bio`}
                value={person.bio}
                as="p"
                className={styles.bio}
                multiline
                placeholder="Giới thiệu một câu"
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

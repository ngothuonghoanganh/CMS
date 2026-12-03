import type { GalleryContent } from '../../schema/sections/gallery.js';
import { MOTION_MEDIA } from '../motion/parts.js';
import { SectionImage, Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Gallery.module.css';

/**
 * Photos in a grid, a bento or a row that scrolls sideways. The row scrolls with CSS scroll
 * snapping and takes keyboard focus, so arrow keys move it: no script (ADR-038).
 */
export function GallerySection({ section, content, ctx, leading }: SectionProps<GalleryContent>) {
  const variant = section.variant;
  // A photo not chosen yet draws nothing on a live page; the canvas keeps its slot.
  const photos = content.items
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        ctx.mode === 'edit' ||
        (item.image.assetId !== null && ctx.images[item.image.assetId] !== undefined),
    );
  const carousel = variant === 'carousel';
  const label = content.heading.trim() === '' ? 'Thư viện ảnh' : content.heading;
  const rootClass = [
    styles.root,
    carousel ? styles.carousel : undefined,
    variant === 'bento' ? styles.bento : undefined,
  ]
    .filter(Boolean)
    .join(' ');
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
      {photos.length > 0 ? (
        <ul
          className={styles.photos}
          {...(carousel && ctx.mode === 'live'
            ? { tabIndex: 0, 'aria-label': `${label}, cuộn ngang` }
            : {})}
        >
          {photos.map(({ item, index }) => (
            <li key={index} className={styles.photo} {...MOTION_MEDIA}>
              <figure className={styles.figure}>
                <SectionImage
                  ctx={ctx}
                  image={item.image}
                  className={styles.image}
                  placeholder="Chưa chọn ảnh"
                  priority={leading && index === 0}
                />
                {item.caption.trim() !== '' || ctx.mode === 'edit' ? (
                  <figcaption className={styles.caption}>
                    <Text
                      ctx={ctx}
                      sectionId={section.id}
                      path={`items.${index}.caption`}
                      value={item.caption}
                      placeholder="Chú thích (không bắt buộc)"
                    />
                  </figcaption>
                ) : null}
              </figure>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

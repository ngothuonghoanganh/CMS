import type { TestimonialsContent } from '../../schema/sections/testimonials.js';
import { SectionImage, Text } from '../primitives.js';
import { MOTION_TEXT } from '../motion/parts.js';
import type { SectionProps } from '../types.js';
import styles from './Testimonials.module.css';

type Testimonial = TestimonialsContent['items'][number];

export function TestimonialsSection({
  section,
  content,
  ctx,
  leading,
}: SectionProps<TestimonialsContent>) {
  const quoteText = (item: Testimonial, index: number, className: string | undefined) => (
    <blockquote className={styles.blockquote}>
      <Text
        ctx={ctx}
        sectionId={section.id}
        path={`items.${index}.quote`}
        value={item.quote}
        as="p"
        className={className}
        multiline
        placeholder="Lời nhận xét"
      />
    </blockquote>
  );
  const name = (item: Testimonial, index: number) => (
    <Text
      ctx={ctx}
      sectionId={section.id}
      path={`items.${index}.name`}
      value={item.name}
      as="cite"
      className={styles.name}
      placeholder="Tên khách hàng"
    />
  );
  const detail = (item: Testimonial, index: number) => (
    <Text
      ctx={ctx}
      sectionId={section.id}
      path={`items.${index}.detail`}
      value={item.detail}
      as="span"
      className={styles.detail}
      placeholder="Thông tin thêm"
    />
  );

  if (section.variant === 'quote') {
    // One featured quote: only the first item is shown and the heading field is hidden.
    const item = content.items[0];
    if (!item) {
      return null;
    }
    const showSeparator = ctx.mode === 'edit' || item.detail.trim() !== '';
    return (
      <div className={styles.featured}>
        <h2 className={styles.eyebrow} {...MOTION_TEXT}>
          Cảm nhận khách hàng
        </h2>
        <figure className={styles.featuredFigure} {...MOTION_TEXT}>
          {quoteText(item, 0, styles.featuredQuote)}
          <figcaption className={styles.featuredCaption}>
            {name(item, 0)}
            {showSeparator && <span aria-hidden="true"> · </span>}
            {detail(item, 0)}
          </figcaption>
        </figure>
      </div>
    );
  }

  if (section.variant === 'story') {
    // "Câu chuyện" (ADR-038): numbered stories in the heading font, without photos.
    return (
      <div className={styles.root}>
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
        <ol className={styles.stories} role="list">
          {content.items.map((item, index) => (
            <li key={index} className={styles.story} {...MOTION_TEXT}>
              <span className={styles.storyNumber} aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <figure className={styles.storyFigure}>
                {quoteText(item, index, styles.storyQuote)}
                <figcaption className={styles.storyCaption}>
                  {name(item, index)}
                  {detail(item, index)}
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className={styles.root}>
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
      <ul className={styles.cards}>
        {content.items.map((item, index) => (
          <li key={index} className={styles.cardItem} {...MOTION_TEXT}>
            <figure className={styles.card}>
              {quoteText(item, index, styles.quote)}
              <figcaption className={styles.caption}>
                <SectionImage
                  ctx={ctx}
                  image={item.avatar}
                  className={styles.avatar}
                  placeholder="Ảnh"
                  priority={leading && index === 0}
                />
                <span className={styles.person}>
                  {name(item, index)}
                  {detail(item, index)}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}

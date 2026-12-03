import type { LocationContent, LocationPlace } from '../../schema/sections/location.js';
import { MOTION_TEXT } from '../motion/parts.js';
import { CtaButton, SectionImage, Text } from '../primitives.js';
import type { RenderContext } from '../context.js';
import type { SectionProps } from '../types.js';
import styles from './Location.module.css';

function telOf(phone: string): string | null {
  const digits = phone.replace(/[^0-9+]/g, '');
  return digits.replace(/\D/g, '').length >= 3 ? `tel:${digits}` : null;
}

interface PlaceProps {
  place: LocationPlace;
  index: number;
  sectionId: string;
  ctx: RenderContext;
}

function PlaceDetails({ place, index, sectionId, ctx }: PlaceProps) {
  const tel = ctx.mode === 'live' ? telOf(place.phone) : null;
  return (
    <div className={styles.details}>
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.name`}
        value={place.name}
        as="h3"
        className={styles.name}
        placeholder="Tên địa điểm (không bắt buộc)"
      />
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.address`}
        value={place.address}
        as="p"
        className={styles.address}
        multiline
        placeholder="Địa chỉ"
      />
      <Text
        ctx={ctx}
        sectionId={sectionId}
        path={`items.${index}.hours`}
        value={place.hours}
        as="p"
        className={styles.hours}
        multiline
        placeholder="Giờ mở cửa"
      />
      {tel !== null ? (
        <p className={styles.phone}>
          <a href={tel}>{place.phone}</a>
        </p>
      ) : (
        <Text
          ctx={ctx}
          sectionId={sectionId}
          path={`items.${index}.phone`}
          value={place.phone}
          as="p"
          className={styles.phone}
          placeholder="Điện thoại"
        />
      )}
      <div className={styles.actions}>
        <CtaButton
          ctx={ctx}
          sectionId={sectionId}
          path={`items.${index}.directions`}
          cta={place.directions}
          variant="secondary"
        />
      </div>
    </div>
  );
}

/**
 * Where to come and when. "Chỉ đường" opens Google Maps in a new tab: no embedded map and no
 * script of a third party on the page (ADR-038).
 */
export function LocationSection({ section, content, ctx }: SectionProps<LocationContent>) {
  const branches = section.variant === 'branches';
  // One place shows its photo beside the details; on a phone the owner picks which comes first.
  const mediaFirst = !branches && section.mobileOrder === 'media-first';
  const rootClass = [
    styles.root,
    branches ? styles.branches : undefined,
    mediaFirst ? styles.mediaFirst : undefined,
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
      <ul className={styles.items}>
        {content.items.map((place, index) => (
          <li key={index} className={styles.item} {...MOTION_TEXT}>
            <PlaceDetails place={place} index={index} sectionId={section.id} ctx={ctx} />
            <SectionImage
              ctx={ctx}
              image={place.photo}
              className={styles.photo}
              placeholder="Ảnh mặt tiền (không bắt buộc)"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

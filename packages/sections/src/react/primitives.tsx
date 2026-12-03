import type { Cta, ImageRef } from '@plp/contracts';
import type { ReactNode } from 'react';
import { isCtaUsed, isExternalHref, linkHref } from '../schema/links.js';
import type { RenderContext } from './context.js';
import { EditableText } from './EditableText.js';
import frame from './frame.module.css';
import { MOTION_TEXT } from './motion/parts.js';

type TextTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div' | 'blockquote' | 'cite' | 'strong';

export interface TextProps {
  ctx: RenderContext;
  sectionId: string;
  /** Content path of this text, e.g. "items.0.title". */
  path: string;
  value: string;
  as?: TextTag;
  className?: string | undefined;
  multiline?: boolean;
  placeholder?: string;
  /** The text enters on its own when the section moves (ADR-032). */
  part?: boolean;
}

/** Text from section content: plain in live mode, editable on the canvas in edit mode. */
export function Text({
  ctx,
  sectionId,
  path,
  value,
  as = 'span',
  className,
  multiline = false,
  placeholder = 'Nhập nội dung',
  part = false,
}: TextProps) {
  const classes =
    [className, multiline ? frame.preLine : undefined].filter(Boolean).join(' ') || undefined;
  const onTextChange = ctx.onTextChange;
  if (ctx.mode === 'edit' && onTextChange) {
    return (
      <EditableText
        as={as}
        className={classes}
        path={path}
        value={value}
        multiline={multiline}
        placeholder={placeholder}
        onCommit={(next) => {
          onTextChange(sectionId, path, next);
        }}
      />
    );
  }
  if (value.trim() === '') {
    return null;
  }
  const Tag = as;
  return (
    <Tag className={classes} {...(part && MOTION_TEXT)}>
      {value}
    </Tag>
  );
}

export interface SectionImageProps {
  ctx: RenderContext;
  image: ImageRef;
  className?: string | undefined;
  /** Text shown on the canvas when no image is chosen. */
  placeholder?: string;
  /**
   * The first image of the page's first section, probably its largest paint: on a live page it
   * loads at once with high priority. Every other image, and every image on the canvas, is lazy.
   */
  priority?: boolean;
}

export function SectionImage({
  ctx,
  image,
  className,
  placeholder = 'Chưa chọn ảnh',
  priority = false,
}: SectionImageProps) {
  const asset = image.assetId ? ctx.images[image.assetId] : undefined;
  if (!asset) {
    return ctx.mode === 'edit' ? (
      <div className={[frame.imagePlaceholder, className].filter(Boolean).join(' ')}>
        {placeholder}
      </div>
    ) : null;
  }
  return (
    <img
      className={[frame.image, className].filter(Boolean).join(' ')}
      src={asset.url}
      width={asset.width}
      height={asset.height}
      alt={image.decorative ? '' : image.alt}
      decoding="async"
      {...(priority && ctx.mode === 'live'
        ? { loading: 'eager', fetchPriority: 'high' }
        : { loading: 'lazy' })}
    />
  );
}

export interface CtaButtonProps {
  ctx: RenderContext;
  sectionId: string;
  /** Content path of the CTA object, e.g. "primaryCta". */
  path: string;
  cta: Cta;
  /** `link` draws a small text link (footer links) instead of a button. */
  variant?: 'primary' | 'secondary' | 'link';
  className?: string | undefined;
  /** The button enters on its own when the section moves (ADR-032). */
  part?: boolean;
  /**
   * A decorative icon before the label, which then sits in its own span with `labelClassName`
   * (the navbar's call button hides its label on a phone, ADR-039).
   */
  icon?: ReactNode;
  labelClassName?: string | undefined;
}

const ctaVariantClasses = {
  primary: [frame.button, frame.buttonPrimary],
  secondary: [frame.button, frame.buttonSecondary],
  link: [frame.textLink],
} as const;

/**
 * A call-to-action button. Unused buttons (empty label) are not rendered. In edit mode the label is
 * editable and the button never navigates.
 */
export function CtaButton({
  ctx,
  sectionId,
  path,
  cta,
  variant = 'primary',
  className,
  part = false,
  icon,
  labelClassName,
}: CtaButtonProps) {
  if (!isCtaUsed(cta)) {
    return null;
  }
  const classes = [...ctaVariantClasses[variant], className].filter(Boolean).join(' ');
  const motion = part ? MOTION_TEXT : undefined;
  if (ctx.mode === 'edit') {
    return (
      <span className={classes} {...motion}>
        {icon}
        <Text
          ctx={ctx}
          sectionId={sectionId}
          path={`${path}.label`}
          value={cta.label}
          className={icon === undefined ? undefined : labelClassName}
          placeholder={variant === 'link' ? 'Chữ của liên kết' : 'Chữ trên nút'}
        />
      </span>
    );
  }
  const label =
    icon === undefined ? (
      cta.label
    ) : (
      <>
        {icon}
        <span className={labelClassName}>{cta.label}</span>
      </>
    );
  const href = linkHref(cta.link, ctx.pagePaths);
  if (!href) {
    return (
      <span className={classes} {...motion}>
        {label}
      </span>
    );
  }
  const external = isExternalHref(href);
  return (
    <a
      className={classes}
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...motion}
    >
      {label}
    </a>
  );
}

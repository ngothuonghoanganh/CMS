import type { ReactNode } from 'react';
import { isCtaUsed, isLinkComplete, linkHref } from '../../schema/links.js';
import { NAVBAR_MENU_VARIANTS, type NavbarContent } from '../../schema/sections/navbar.js';
import type { RenderContext } from '../context.js';
import { CtaButton, Text } from '../primitives.js';
import type { SectionProps } from '../types.js';
import styles from './Navbar.module.css';

type MenuItem = NonNullable<NavbarContent['links']>[number];

/** Marks the menu links for the navbar runtime (scrollspy, closing the ☰ menu, ADR-039). */
export const NAVBAR_LINK_ATTRIBUTE = 'data-navbar-link';

function PhoneIcon() {
  return (
    <svg
      className={styles.phoneGlyph}
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

/** A menu item: a link to a section of the page, or its editable label on the canvas. */
function MenuLink({
  item,
  index,
  sectionId,
  ctx,
  className,
}: {
  item: MenuItem;
  index: number;
  sectionId: string;
  ctx: RenderContext;
  className: string | undefined;
}) {
  const path = `links.${index}.link.label`;
  if (ctx.mode === 'edit') {
    return (
      <span className={className}>
        <Text
          ctx={ctx}
          sectionId={sectionId}
          path={path}
          value={item.link.label}
          placeholder="Mục menu"
        />
      </span>
    );
  }
  const href = linkHref(item.link.link, ctx.pagePaths);
  return href === null ? (
    <span className={className}>{item.link.label}</span>
  ) : (
    <a className={className} href={href} {...{ [NAVBAR_LINK_ATTRIBUTE]: '' }}>
      {item.link.label}
    </a>
  );
}

function menuItems(content: NavbarContent, ctx: RenderContext) {
  // An unused item (empty label) is left out on a live page; the canvas keeps it to fill in.
  return (content.links ?? [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => ctx.mode === 'edit' || isCtaUsed(item.link));
}

/** `tel:` href of the hotline, or null when the text is not a usable number yet. */
function hotlineHref(hotline: string): string | null {
  const link = { kind: 'phone', phone: hotline } as const;
  return isLinkComplete(link) ? linkHref(link, {}) : null;
}

export function NavbarSection({ section, content, ctx }: SectionProps<NavbarContent>) {
  const variant = section.variant;
  // An empty brand text means "use the site name" (see the field's help text).
  const brandName = content.brandText.trim() === '' ? ctx.site.name : content.brandText;
  const logo = content.showLogo ? ctx.site.logo : null;
  const brand = logo ? (
    <img
      className={styles.logo}
      src={logo.url}
      width={logo.width}
      height={logo.height}
      alt={brandName}
      decoding="async"
    />
  ) : (
    <Text
      ctx={ctx}
      sectionId={section.id}
      path="brandText"
      value={brandName}
      as="span"
      className={styles.brand}
      placeholder="Tên hiển thị"
    />
  );
  // "Trên điện thoại, nút thành biểu tượng gọi" works for a call button only (ADR-039).
  const phoneIcon = content.phoneIcon === true && content.cta.link.kind === 'phone';
  const cta = (
    <CtaButton
      ctx={ctx}
      sectionId={section.id}
      path="cta"
      cta={content.cta}
      className={[styles.cta, phoneIcon ? styles.phoneCta : undefined].filter(Boolean).join(' ')}
      {...(phoneIcon && { icon: <PhoneIcon />, labelClassName: styles.phoneLabel })}
    />
  );

  if (!NAVBAR_MENU_VARIANTS.includes(variant)) {
    const bar = (
      <div className={styles.bar}>
        {brand}
        {cta}
      </div>
    );
    if (variant !== 'announcement') {
      return bar;
    }
    // "Thanh ưu đãi" (ADR-038): one line of offer above the logo and the button.
    return (
      <div className={styles.withAnnouncement}>
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="announcement"
          value={content.announcement ?? ''}
          as="p"
          className={styles.announcement}
          placeholder="Dòng ưu đãi"
        />
        {bar}
      </div>
    );
  }

  const items = menuItems(content, ctx);
  const list = (
    entries: typeof items,
    className: string | undefined,
    linkClassName: string | undefined,
  ) => (
    <ul className={className}>
      {entries.map(({ item, index }) => (
        <li key={index}>
          <MenuLink
            item={item}
            index={index}
            sectionId={section.id}
            ctx={ctx}
            className={linkClassName}
          />
        </li>
      ))}
    </ul>
  );

  // One menu for wide screens and one for phones; CSS shows one of them, so assistive
  // technology meets a single menu at any width.
  let desktop: ReactNode = null;
  if (items.length > 0) {
    if (variant === 'centered') {
      const half = Math.ceil(items.length / 2);
      desktop = (
        <nav aria-label="Menu" className={styles.desktopNav}>
          {list(items.slice(0, half), styles.menuList, styles.menuLink)}
          {list(items.slice(half), styles.menuList, styles.menuLink)}
        </nav>
      );
    } else {
      desktop = (
        <nav aria-label="Menu" className={styles.desktopNav}>
          {list(items, styles.menuList, styles.menuLink)}
        </nav>
      );
    }
  }
  const burger = content.mobileMenu === 'burger';
  const mobile =
    items.length === 0 ? null : burger ? (
      <details className={styles.burger}>
        <summary className={styles.burgerButton} aria-label="Mở menu">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </summary>
        <nav aria-label="Menu" className={styles.burgerPanel}>
          {list(items, styles.burgerList, styles.burgerLink)}
        </nav>
      </details>
    ) : (
      <nav aria-label="Menu" className={styles.chipsNav}>
        {list(items, styles.chipList, styles.chip)}
      </nav>
    );

  const hotline = content.hotline ?? '';
  const hotlineLink = ctx.mode === 'live' ? hotlineHref(hotline) : null;
  const strip =
    variant === 'info_strip' ? (
      <div className={styles.strip}>
        {hotlineLink !== null ? (
          <a className={styles.stripItem} href={hotlineLink}>
            <PhoneIcon />
            {hotline}
          </a>
        ) : (
          <span className={styles.stripItem}>
            <PhoneIcon />
            <Text
              ctx={ctx}
              sectionId={section.id}
              path="hotline"
              value={hotline}
              placeholder="Hotline"
            />
          </span>
        )}
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="hours"
          value={content.hours ?? ''}
          className={styles.stripItem}
          placeholder="Giờ mở cửa"
        />
        <Text
          ctx={ctx}
          sectionId={section.id}
          path="address"
          value={content.address ?? ''}
          className={[styles.stripItem, styles.stripAddress].join(' ')}
          placeholder="Địa chỉ ngắn"
        />
      </div>
    ) : null;

  const classes = [
    styles.menuBar,
    variant === 'centered' ? styles.centered : undefined,
    burger ? styles.withBurger : styles.withChips,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={styles.root}>
      {strip}
      <div className={classes}>
        <span className={styles.brandSlot}>{brand}</span>
        {desktop}
        {isCtaUsed(content.cta) || (burger && mobile !== null) ? (
          <span className={styles.actions}>
            {cta}
            {burger ? mobile : null}
          </span>
        ) : null}
        {burger ? null : mobile}
      </div>
    </div>
  );
}

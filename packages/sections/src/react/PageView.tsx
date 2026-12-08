import type { Composition, SectionInstance, ThemePresetId } from '@plp/contracts';
import { Fragment, type ReactElement, type ReactNode } from 'react';
import { pageMotionOf, resolveSectionMotion } from '../schema/motion.js';
import { NAVBAR_MENU_VARIANTS, navbarOverlayActive } from '../schema/sections/navbar.js';
import { themePresets } from '../schema/themes.js';
import type { RenderContext } from './context.js';
import frame from './frame.module.css';
import { MotionRuntime } from './motion/MotionRuntime.js';
import { NavbarRuntime } from './navbar/NavbarRuntime.js';
import motionStyles from './motion/motion.module.css';
import { renderSectionContent } from './render.js';
import { SectionFrame } from './SectionFrame.js';
import { motionLevelStyle, themeStyle } from './theme-style.js';

/** Id of the page's <main> in live mode, the target of the renderer's skip link. */
export const MAIN_CONTENT_ID = 'main-content';

export interface PageViewProps {
  composition: Composition;
  themePresetId: ThemePresetId;
  ctx: RenderContext;
  /** Admin canvas hook: wraps each rendered section with selection and toolbar UI. */
  wrapSection?: (section: SectionInstance, rendered: ReactElement, index: number) => ReactNode;
}

/**
 * The whole page as visitors see it. The navigation bar (always first) and footer (always last)
 * stay outside <main>, so the page has proper header/main/footer landmarks. A page with a motion
 * style moves on live pages and previews only; the canvas stays still (ADR-032).
 */
export function PageView({ composition, themePresetId, ctx, wrapSection }: PageViewProps) {
  const theme = themePresets[themePresetId];
  const motion = pageMotionOf(composition);
  const moving = motion.style !== 'none';
  // The page body opens with the first section after the navigation bar.
  const leading = composition.sections.find(
    (section, index) => index > 0 || section.type !== 'navbar',
  );
  const rendered = composition.sections.map((section, index) => {
    const element = (
      <SectionFrame
        key={section.id}
        section={section}
        theme={theme}
        motion={resolveSectionMotion(composition, index)}
      >
        {renderSectionContent(section, ctx, section === leading)}
      </SectionFrame>
    );
    return {
      section,
      node: wrapSection ? (
        <Fragment key={section.id}>{wrapSection(section, element, index)}</Fragment>
      ) : (
        element
      ),
    };
  });
  const first = rendered[0];
  const last = rendered[rendered.length - 1];
  const header = first?.section.type === 'navbar' ? first : undefined;
  const footer = last && last !== header && last.section.type === 'footer' ? last : undefined;
  const body = rendered.filter((entry) => entry !== header && entry !== footer);
  // A sticky or see-through bar and its script belong to live pages and previews; on the canvas
  // each section sits in its own wrapper and the bar stays in place (ADR-039).
  const live = ctx.mode === 'live';
  const navbar = header?.section;
  const sticky = live && navbar?.content.sticky === true;
  const overlay =
    live &&
    navbarOverlayActive(composition.sections, (assetId) => ctx.images[assetId] !== undefined);
  const navbarScript =
    live &&
    navbar !== undefined &&
    (sticky || overlay || NAVBAR_MENU_VARIANTS.includes(navbar.variant));
  return (
    <div
      className={moving ? `${frame.page} ${motionStyles.root}` : frame.page}
      style={{ ...themeStyle(theme), ...(moving ? motionLevelStyle(motion) : {}) }}
      {...(moving && {
        'data-motion-root': '',
        ...(motion.reduceOnMobile && { 'data-motion-reduce-mobile': '' }),
      })}
      {...(navbarScript && { 'data-navbar-root': '' })}
      {...(sticky && { 'data-navbar-sticky': '' })}
      {...(overlay && { 'data-navbar-overlay': '' })}
    >
      {header?.node}
      {ctx.mode === 'live' ? (
        <main id={MAIN_CONTENT_ID}>{body.map((entry) => entry.node)}</main>
      ) : (
        // The admin canvas sits inside the admin's own <main>; avoid nested landmarks there.
        <div>{body.map((entry) => entry.node)}</div>
      )}
      {footer?.node}
      {moving && live ? <MotionRuntime /> : null}
      {navbarScript ? <NavbarRuntime /> : null}
    </div>
  );
}

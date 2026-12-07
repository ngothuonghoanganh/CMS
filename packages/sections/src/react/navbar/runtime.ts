/*
 * What the navigation bar adds when JavaScript runs (ADR-039). Without it the menu links still
 * jump to their sections, the ☰ menu still opens and a sticky bar still sticks; this only marks the
 * section in view, shrinks the bar once the visitor scrolls, and measures the bar for the Hero
 * under a see-through one.
 */

/** Set on the bar's <header> once the page has scrolled past its top. */
export const SCROLLED_ATTRIBUTE = 'data-scrolled';
/** Set on the page root while the runtime runs. */
export const READY_ATTRIBUTE = 'data-navbar-ready';
/** The bar's height in px, on the page root, for the Hero under a see-through bar. */
export const HEIGHT_PROPERTY = '--plp-navbar-h';

const SCROLLED_AFTER_PX = 8;

/** The id of the section a menu link scrolls to, or null for any other href. */
export function sectionIdOfHref(href: string | null): string | null {
  return href !== null && href.startsWith('#section-') && href.length > 1 ? href.slice(1) : null;
}

/**
 * The id of the section the visitor is reading: the last one whose top has passed the line under
 * the bar. Before the first target, none.
 */
export function currentSectionId(
  tops: readonly { id: string; top: number }[],
  line: number,
): string | null {
  let current: string | null = null;
  for (const { id, top } of tops) {
    if (top <= line) {
      current = id;
    }
  }
  return current;
}

/** Starts the runtime on a page root; returns the function that stops it. */
export function startNavbar(root: HTMLElement): () => void {
  const header = root.querySelector<HTMLElement>(':scope > header');
  if (!header) {
    return () => undefined;
  }
  const view = root.ownerDocument.defaultView;
  if (!view) {
    return () => undefined;
  }
  const links = Array.from(header.querySelectorAll<HTMLAnchorElement>('a[data-navbar-link]'));
  const targets = new Map<string, HTMLElement>();
  for (const link of links) {
    const id = sectionIdOfHref(link.getAttribute('href'));
    const target = id === null ? null : root.ownerDocument.getElementById(id);
    if (id !== null && target) {
      targets.set(id, target);
    }
  }

  let frame = 0;
  // The bar's full height, measured only while it is not shrunk: sections scroll to sit under it
  // (scroll-margin-top), so the line that marks one must not move up when the bar shrinks.
  let height = 0;
  function update() {
    frame = 0;
    if (!header || !view) {
      return;
    }
    if (height === 0 || !header.hasAttribute(SCROLLED_ATTRIBUTE)) {
      height = Math.round(header.getBoundingClientRect().height);
      root.style.setProperty(HEIGHT_PROPERTY, `${height}px`);
    }
    header.toggleAttribute(SCROLLED_ATTRIBUTE, view.scrollY > SCROLLED_AFTER_PX);
    const tops = Array.from(targets, ([id, element]) => ({
      id,
      top: element.getBoundingClientRect().top,
    }));
    const current = currentSectionId(tops, height + 1);
    for (const link of links) {
      if (current !== null && sectionIdOfHref(link.getAttribute('href')) === current) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }
  function schedule() {
    if (frame === 0) {
      frame = view?.requestAnimationFrame(update) ?? 0;
    }
  }

  // A link chosen in the ☰ menu closes it, as the visitor expects of a menu.
  function onClick(event: Event) {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    const details = link?.closest('details');
    if (details) {
      details.open = false;
    }
  }

  root.setAttribute(READY_ATTRIBUTE, '');
  update();
  view.addEventListener('scroll', schedule, { passive: true });
  view.addEventListener('resize', schedule);
  header.addEventListener('click', onClick);
  return () => {
    view.removeEventListener('scroll', schedule);
    view.removeEventListener('resize', schedule);
    header.removeEventListener('click', onClick);
    if (frame !== 0) {
      view.cancelAnimationFrame(frame);
    }
    root.removeAttribute(READY_ATTRIBUTE);
  };
}

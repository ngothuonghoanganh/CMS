'use client';

import { useEffect, useRef } from 'react';
import { startNavbar } from './runtime.js';

/**
 * The navigation bar's script on a live page or a preview (ADR-039). It renders nothing visible:
 * a hidden anchor finds the page it belongs to once React has hydrated it.
 */
export function NavbarRuntime() {
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>('[data-navbar-root]');
    return root ? startNavbar(root) : undefined;
  }, []);
  return <span ref={anchor} hidden />;
}

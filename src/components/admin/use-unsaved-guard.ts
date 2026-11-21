'use client';

import { useEffect } from 'react';

const MESSAGE = 'You have changes that are not saved. Leave this page and lose them?';

/**
 * Warns before unsaved form changes are lost (KI-090).
 *
 * - Reload, closing the tab, or typing a new address: the browser's own
 *   "Leave site?" prompt (browsers ignore custom text there).
 * - Clicking a link inside the app: a confirm dialog. The App Router has no
 *   way to block client navigation, so link clicks are caught before Next.js
 *   handles them. Links opened in a new tab are left alone.
 *
 * Not covered: the browser Back button inside the app.
 */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = ''; // needed by some browsers to show the prompt
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return; // leaving the site: beforeunload handles it
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page (anchors)
      if (!window.confirm(MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true); // capture: runs before Next.js Link
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
}

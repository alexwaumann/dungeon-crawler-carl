/**
 * "Did she get to this page from another page of this site, in this tab?"
 * The site sends no referrer (see Base.astro), so each page notes its own URL in
 * sessionStorage as it is left; the next page reads it. A fresh tab opened from a
 * text-message link has nothing stored, so Back becomes a link home instead of
 * leaving the site.
 */
const KEY = 'dcc-companion:last-page';

let prev: string | null = null;
if (typeof window !== 'undefined') {
  try {
    prev = window.sessionStorage.getItem(KEY);
  } catch {
    prev = null;
  }
  window.addEventListener('pagehide', () => {
    try {
      window.sessionStorage.setItem(KEY, location.href);
    } catch {
      /* storage blocked: Back falls back to a link home */
    }
  });
}

export function cameFromSite(): boolean {
  if (typeof window === 'undefined' || !prev) return false;
  return prev !== location.href && window.history.length > 1;
}

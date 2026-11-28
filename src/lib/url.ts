/** Build a URL that respects Astro's `base` (the site may live under a sub-path). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function href(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}`;
}

export const cardHref = (id: string) => href(`/card/${id}/`);
export const typeHref = (t: string) => href(`/type/${t}/`);
export const artSrc = (file: string) => href(`/art/${file}`);

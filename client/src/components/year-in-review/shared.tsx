/**
 * Formatting and artwork helpers shared by the Red Book cards and the
 * all-in-one summary card.
 *
 * These live outside `cards.tsx` and `Summary.tsx` so the summary can be built
 * as a story card without the two modules importing each other.
 */
import { useState } from 'preact/hooks';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { assetUrl } from '../../utils/assetUrl';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Locale distance for card copy; at most one decimal, no trailing `.0`. */
export function formatKm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export function formatPercent(value: number): string {
  return `${Number(value.toFixed(1))}%`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? '';
}

/** Format a `YYYY-MM-DD` date without local-time drift. */
export function formatDate(value: string | null, includeYear = false): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const base = `${day} ${monthName(month)}`;
  return includeYear ? `${base} ${year}` : base;
}

export function badgeArt(imageSlug: string | null): string | null {
  return imageSlug ? assetUrl(`/img/achievements/${imageSlug}.webp`) : null;
}

export function ArtImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}

export function sanitizeSongBody(body: string): string {
  const sanitized = DOMPurify.sanitize(marked.parse(body) as string, {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
  // DOMPurify's sanitiser is unavailable in some non-browser test runtimes;
  // strip forbidden nodes and handlers again before rendering.
  const template = document.createElement('template');
  template.innerHTML = sanitized;
  template.content
    .querySelectorAll('script, style, iframe, object, embed, form')
    .forEach((element) => element.remove());
  template.content.querySelectorAll('*').forEach((element) => {
    Array.from(element.attributes).forEach((attr) => {
      if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) {
        element.removeAttribute(attr.name);
      }
    });
  });
  return template.innerHTML;
}

export function songPlainText(body: string): string {
  // Markdown line breaks become <br>; a space keeps wrapped verse lines from
  // running together in the quote and share poster.
  const template = document.createElement('template');
  template.innerHTML = sanitizeSongBody(body).replace(/<br\s*\/?>/gi, ' ');
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim();
}

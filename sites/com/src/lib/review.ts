// The review screen (/admin/catalog/<slug>): a staged YouTube post shown as it will appear on YouTube.
import type { StagedPost } from '@senseihq/emaki-posting';

export interface Review {
  title: string;
  description: string;
  tags: string[];
  short: boolean;
  video: string;
  captions: string;
  thumb: string;
}

const media = (key: string) => `/api/admin/media/${key}`;

/** What the review shows of a staged post: its text and where to load its video, captions and thumbnail. */
export function reviewOf(p: Partial<StagedPost> & { media: StagedPost['media'] }): Review {
  const find = (ok: (m: StagedPost['media'][number]) => boolean) => {
    const m = p.media.find(ok);
    return m ? media(m.key) : '';
  };
  return {
    title: p.title ?? '', description: p.description ?? '', tags: p.tags ?? [], short: Boolean(p.short),
    video: find((m) => m.type.startsWith('video/')),
    captions: find((m) => /\.(srt|vtt)$/i.test(m.key)),
    thumb: find((m) => m.type.startsWith('image/')),
  };
}

/** SubRip captions as WebVTT, which is what a <track> plays. */
export function srtToVtt(text: string): string {
  if (text.startsWith('WEBVTT')) return text;
  const body = text.replace(/\r\n?/g, '\n').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2').trim();
  return `WEBVTT\n\n${body}\n`;
}

export interface Part {
  text: string;
  href?: string;
  tag?: boolean;
}

/** A description cut into plain text, links and hashtags, which YouTube makes clickable. */
export function descriptionParts(text: string): Part[] {
  const out: Part[] = [];
  const re = /https?:\/\/[^\s]+[^\s.,;:!?)]|#\w+/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push(m[0].startsWith('#') ? { text: m[0], tag: true } : { text: m[0], href: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

import { describe, it, expect } from 'vitest';
import { reviewOf, srtToVtt, descriptionParts } from './review';

// The review screen shows a staged YouTube post as it will appear: its video, captions and thumbnail.
describe('reviewOf', () => {
  const film = {
    title: 'Many assistants, one goal', description: 'Sensei Relay\n\nhttps://sensei-hq.com/articles/sensei-relay', tags: ['sensei'], short: false,
    media: [
      { key: 'sensei-relay/sensei-relay-vo.mp4', sha256: 'a', type: 'video/mp4' },
      { key: 'sensei-relay/sensei-relay-vo.srt', sha256: 'b', type: 'text/plain' },
      { key: 'sensei-relay/youtube-sensei-relay-thumb.jpg', sha256: 'c', type: 'image/jpeg' },
    ],
  };

  it('picks the video, captions and thumbnail of a film', () => {
    expect(reviewOf(film)).toEqual({
      title: 'Many assistants, one goal', description: film.description, tags: ['sensei'], short: false,
      video: '/api/admin/media/sensei-relay/sensei-relay-vo.mp4',
      captions: '/api/admin/media/sensei-relay/sensei-relay-vo.srt',
      thumb: '/api/admin/media/sensei-relay/youtube-sensei-relay-thumb.jpg',
    });
  });

  it('a Short has only its video', () => {
    const r = reviewOf({ title: 'T', short: true, media: [{ key: 'x/x-vo.mp4', sha256: 'a', type: 'video/mp4' }] });
    expect(r).toEqual({ title: 'T', description: '', tags: [], short: true, video: '/api/admin/media/x/x-vo.mp4', captions: '', thumb: '' });
  });

  it('a .vtt counts as captions too', () => {
    expect(reviewOf({ media: [{ key: 'x/x.vtt', sha256: 'a', type: 'text/vtt' }] }).captions).toBe('/api/admin/media/x/x.vtt');
  });
});

describe('srtToVtt', () => {
  it('converts SubRip to WebVTT for the browser player', () => {
    const srt = '1\r\n00:00:00,600 --> 00:00:03,250\r\nHello there\r\n\r\n2\r\n00:00:03,500 --> 00:00:05,000\r\nSecond line\r\nwraps\r\n';
    expect(srtToVtt(srt)).toBe('WEBVTT\n\n1\n00:00:00.600 --> 00:00:03.250\nHello there\n\n2\n00:00:03.500 --> 00:00:05.000\nSecond line\nwraps\n');
  });

  it('leaves WebVTT alone', () => {
    expect(srtToVtt('WEBVTT\n\n00:00.000 --> 00:01.000\nHi\n')).toBe('WEBVTT\n\n00:00.000 --> 00:01.000\nHi\n');
  });
});

// YouTube makes links and hashtags in a description clickable; the review shows them the same way.
describe('descriptionParts', () => {
  it('splits out links and hashtags', () => {
    expect(descriptionParts('Read https://sensei-hq.org/articles/x now #rokkit #svelte5.')).toEqual([
      { text: 'Read ' }, { text: 'https://sensei-hq.org/articles/x', href: 'https://sensei-hq.org/articles/x' }, { text: ' now ' },
      { text: '#rokkit', tag: true }, { text: ' ' }, { text: '#svelte5', tag: true }, { text: '.' },
    ]);
  });

  it('plain text is one part', () => {
    expect(descriptionParts('just words')).toEqual([{ text: 'just words' }]);
  });
});

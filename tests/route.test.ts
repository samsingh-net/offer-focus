import { describe, expect, it } from 'vitest';
import { hrefOf, readRoute } from '../src/route';
import type { Route } from '../src/route';
import { feedbackHref } from '../src/feedback';

describe('addresses', () => {
  it('every screen has an address that reads back to it', () => {
    const all: Route[] = [
      { screen: 'answer' },
      { screen: 'check', id: 'why' },
      { screen: 'offers' },
      { screen: 'offer', id: 'offer-abc-1' },
      { screen: 'next' },
      { screen: 'step', id: 'ask' },
      { screen: 'about' },
      { screen: 'about', sources: true },
    ];
    for (const r of all) expect(readRoute(hrefOf(r))?.route).toEqual(r);
    expect(new Set(all.map(hrefOf)).size).toBe(all.length);
  });

  it('old links still land somewhere sensible', () => {
    expect(readRoute('#compare')).toEqual({ route: { screen: 'answer' }, lens: null });
    expect(readRoute('#compare/paper')).toEqual({ route: { screen: 'answer' }, lens: 'paper' });
    expect(readRoute('#decide')?.route).toEqual({ screen: 'next' });
    expect(readRoute('#offers?c=Acme')?.route).toEqual({ screen: 'offers' });
  });

  it('anything else is not a screen', () => {
    for (const h of ['', '#', '#top', '#answer/nope', '#next/<b>', '#offers/%3Cimg%3E']) expect(readRoute(h)).toBeNull();
  });
});

describe('the feedback link', () => {
  it('is off until an address is set, and takes only a plain https page', () => {
    expect(feedbackHref('')).toBeNull();
    expect(feedbackHref('http://forms.example/x')).toBeNull();
    expect(feedbackHref('javascript:alert(1)')).toBeNull();
    expect(feedbackHref('https://forms.example/x')).toBe('https://forms.example/x');
  });
});

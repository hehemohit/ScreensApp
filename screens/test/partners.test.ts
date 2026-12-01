import { describe, it, expect } from 'vitest';
import { partnerLayout } from '../src/scenes.tsx';
import { partnerSections, partnerSectionsFor } from '../src/plan.ts';
import type { Partner } from '@ams/stage-rules.ts';

// The partners on devfest.gdggandhinagar.dev on 17 Oct, as AMS now copies them (lineup.ts), and the two more to come.
const p = (name: string, tier: string): Partner => ({ name, logo: null, tier });
const SITE: Partner[] = [
  p('Google For Developers', 'platinum'),
  p('Lucent Innovation', 'gold'), p('SmartSense Solutions', 'gold'),
  p('Walkover', 'silver'),
  p('The Root Access', 'podcast'),
  ...['Ahmedabad Developer Club', 'FlutterFlow Students Community India', 'GDG Baroda', 'JavaScript Gujarat', 'Open Source Weekend', 'The Gujju Rocks', 'The Hackers Meetup'].map((n) => p(n, 'partner-community')),
  ...['Asambhav Solutions', 'ComExpo Cyber Security', 'Impulsive Web', 'StackGen'].map((n) => p(n, 'company')),
];
const EIGHTEEN = [...SITE, p('One More Community', 'partner-community'), p('One More Company', 'company')];

// The wall at 3840 x 1280: the band the slides use, the floor and the pad of its geometry.
const W = 3840 - 51 * 4, H = 1098, WALL = 1280, FLOOR = 50, PAD = 51;

/** Every tile in its column's width, every column in its band, and the columns within the wall. */
function fitsTheWall(partners: Partner[]) {
  const sections = partnerSections(partners);
  const L = partnerLayout(sections, W, H, WALL, FLOOR, PAD);
  expect(L.widths.reduce((a, b) => a + b, 0) + L.colGap * (sections.length - 1)).toBeLessThanOrEqual(W + 1);
  for (const h of L.heights) expect(h).toBeLessThanOrEqual(H);
  sections.forEach((s, i) => s.tiers.forEach((t) => t.partners.forEach((x) => expect(Math.min(L.tileW(L.tileHeight(t.tier), x), L.widths[i])).toBeLessThanOrEqual(L.widths[i]))));
  return { sections, L };
}

describe('the partners, as the site lists them', () => {
  it('fall into its three lists, each in its own order', () => {
    const s = partnerSections(SITE);
    expect(s.map((x) => x.label)).toEqual(['Our partners', 'Community partners', 'Partner companies']);
    expect(s[0].tiers.map((t) => `${t.tier}:${t.partners.length}`)).toEqual(['platinum:1', 'gold:2', 'silver:1']);
    expect(s[1].tiers.map((t) => `${t.tier}:${t.partners.length}`)).toEqual(['podcast:1', 'partner-community:7']);
    expect(s[2].tiers[0].partners.map((x) => x.name)).toEqual(['Asambhav Solutions', 'ComExpo Cyber Security', 'Impulsive Web', 'StackGen']);
  });

  it('put a tier no list knows with the sponsors\' community tier, never hide it', () => {
    const s = partnerSections([p('Mystery', 'diamond')]);
    expect(s[0].tiers[0]).toMatchObject({ tier: 'community', partners: [{ name: 'Mystery' }] });
  });
});

describe('the partners on the wall', () => {
  it('fit the sixteen on the site today', () => { fitsTheWall(SITE); });

  it('fit the eighteen with the two to come, the top tier still the largest', () => {
    const { L } = fitsTheWall(EIGHTEEN);
    expect(L.tileHeight('platinum')).toBeGreaterThan(L.tileHeight('gold'));
    expect(L.tileHeight('gold')).toBeGreaterThan(L.tileHeight('partner-community'));
    // Large enough to read across a hall: a name's line no smaller than the wall's floor.
    expect(L.tileHeight('partner-community')).toBeGreaterThan(FLOOR);
  });

  it('fit a crowded day too, smaller together', () => {
    const crowded = [...EIGHTEEN, ...Array.from({ length: 12 }, (_, i) => p(`Community ${i + 1}`, 'partner-community'))];
    const { L } = fitsTheWall(crowded);
    expect(L.k).toBeLessThan(1);
  });

  it('label the tiers only where a list has more than one', () => {
    const { sections, L } = fitsTheWall(EIGHTEEN);
    expect(L.showLabel(sections[0], sections[0].tiers[0])).toBe(true);
    expect(L.showLabel(sections[2], sections[2].tiers[0])).toBe(false);
  });
});

describe('sponsors and community partners take separate turns (the event-day design, 18 Oct)', () => {
  it('the sponsors\' scene shows the sponsors and the partner companies', () => {
    expect(partnerSectionsFor('sponsors', SITE).map((s) => s.label)).toEqual(['Our partners', 'Partner companies']);
  });
  it('the community scene shows the community partners', () => {
    expect(partnerSectionsFor('community', SITE).map((s) => s.label)).toEqual(['Community partners']);
  });
});

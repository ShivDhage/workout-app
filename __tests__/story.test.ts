import { cardHeight, layoutStory, MAX_CARD_HEIGHT, pngSize, STORY, type StoryRow } from '@/domain/story';

const rows = (count: number, perGroup = 3): StoryRow[] =>
  Array.from({ length: count }, (_, i) => ({
    groupKey: `g${Math.floor(i / perGroup)}`,
    kind: 'superset',
    colourIndex: 0,
    title: `e${i}`,
    detail: '4 × 6',
    weight: '',
    done: false,
  }));

describe('story layout', () => {
  it.each([3, 10, 20, 60])('fits %i exercises, in order, without loss', (count) => {
    const { pages, density } = layoutStory(rows(count));
    for (const page of pages) expect(cardHeight(page, density)).toBeLessThanOrEqual(MAX_CARD_HEIGHT);
    expect(pages.flat().flatMap((g) => g.rows.map((r) => r.title))).toEqual(rows(count).map((r) => r.title));
    expect(density.detail).toBeGreaterThanOrEqual(STORY.minText);
  });
  it('tightens before splitting', () => {
    expect(layoutStory(rows(10)).density.row).toBe(82);
    expect(layoutStory(rows(12)).density.row).toBe(66);
    expect(layoutStory(rows(12)).pages).toHaveLength(1);
    expect(layoutStory(rows(24)).pages).toHaveLength(2);
  });
  it('gathers lone exercises into coloured blocks of two or three', () => {
    const blocks = (count: number) => layoutStory(rows(count, 1)).pages[0].map((g) => g.rows.length);
    expect([1, 2, 4, 7, 10].map(blocks)).toEqual([[1], [2], [2, 2], [3, 2, 2], [3, 3, 2, 2]]);
    expect(layoutStory(rows(10, 1)).pages[0].map((g) => [g.colourIndex, g.superset])).toEqual([
      [0, false],
      [1, false],
      [2, false],
      [3, false],
    ]);
  });
  it('keeps a superset whole, between the blocks around it', () => {
    const keys = ['a', 'b', 'c', 'c', 'd', 'e'];
    const mixed = rows(6).map((r, i) => ({ ...r, groupKey: keys[i] }));
    expect(layoutStory(mixed).pages[0].map((g) => [g.superset, g.rows.length])).toEqual([
      [false, 2],
      [true, 2],
      [false, 2],
    ]);
  });
  it('splits one huge group', () => {
    expect(layoutStory(rows(30, 30)).pages.length).toBeGreaterThan(1);
  });
  it('reads PNG dimensions', () => {
    const header = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 4, 56, 0, 0, 7, 128,
    ]);
    expect(pngSize(header)).toEqual({ width: 1080, height: 1920 });
    expect(pngSize(new Uint8Array(4))).toBeNull();
  });
});

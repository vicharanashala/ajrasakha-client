import { quickActionFromHref, quickActionFromText } from '../quickActionLink';

describe('quickActionLink', () => {
  it('reads the page from a reply link', () => {
    expect(quickActionFromText('Click the [Weather Forecast](#open-tab-forecast) tab.')).toBe(
      'forecast',
    );
    expect(quickActionFromText('[Mandi Price](#open-tab-mandi-prices)')).toBe('mandi-prices');
  });

  it('ignores ordinary replies and links', () => {
    expect(quickActionFromText('The Weather Forecast tab has details.')).toBeNull();
    expect(quickActionFromText('[source](https://example.com/#open-tab-forecast)')).toBeNull();
    expect(quickActionFromHref('#open-tab-unknown')).toBeNull();
    expect(quickActionFromText(undefined)).toBeNull();
  });
});

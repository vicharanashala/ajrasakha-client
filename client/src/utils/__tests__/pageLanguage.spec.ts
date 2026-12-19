import { bodhanCode, localeFromText } from '../pageLanguage';

describe('pageLanguage', () => {
  it('follows the script of the reply, even when the app is in English', () => {
    const reply = 'मंडी भाव के लिए [Mandi prices](#open-tab-mandi-prices) टैब पर क्लिक करें।';
    expect(localeFromText(reply, 'en-US')).toBe('hi-IN');
    expect(localeFromText('ਮੰਡੀ ਭਾਅ Mandi prices', 'en-US')).toBe('pa');
  });

  it('uses the app language to choose between languages sharing a script', () => {
    expect(localeFromText('बाजार भाव', 'mr-IN')).toBe('mr-IN');
  });

  it('leaves Latin replies to the app language', () => {
    expect(localeFromText('For mandi prices, click the tab.', 'en-US')).toBeNull();
    expect(localeFromText(undefined, 'hi-IN')).toBeNull();
  });

  it('gives Bodhan codes only for Indian languages', () => {
    expect(bodhanCode('as2-IN')).toBe('brx');
    expect(bodhanCode('hi')).toBe('hi');
    expect(bodhanCode('en-US')).toBeUndefined();
    expect(bodhanCode('fr')).toBeUndefined();
  });
});

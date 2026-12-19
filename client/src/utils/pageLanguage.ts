/** Bodhan's code for each of the app's Indian locales, keyed by the part before the dash. */
const BODHAN_CODES: Record<string, string> = {
  as: 'as',
  as2: 'brx',
  as3: 'doi',
  bn: 'bn',
  gu: 'gu',
  hi: 'hi',
  kn: 'kn',
  kok: 'kok',
  ks: 'ks',
  mai: 'mai',
  ml: 'ml',
  mn: 'mni-Beng',
  mr: 'mr',
  ne: 'ne',
  or: 'or',
  pa: 'pa',
  sa: 'sa',
  sat: 'sat',
  sd: 'sd-Arab',
  ta: 'ta',
  te: 'te',
  ur: 'ur',
};

export const bodhanCode = (locale: string): string | undefined =>
  BODHAN_CODES[locale.split('-')[0]];

/** Locales written in each script. The first is used unless the app is set to another. */
const SCRIPT_LOCALES: [RegExp, string[]][] = [
  [
    /\p{Script=Devanagari}/gu,
    ['hi-IN', 'mr-IN', 'ne-IN', 'kok-IN', 'mai-IN', 'sa-IN', 'as2-IN', 'as3-IN'],
  ],
  [/\p{Script=Bengali}/gu, ['bn-IN', 'as-IN', 'mn-IN']],
  [/\p{Script=Arabic}/gu, ['ur-IN', 'ks-IN', 'sd-IN']],
  [/\p{Script=Gurmukhi}/gu, ['pa']],
  [/\p{Script=Gujarati}/gu, ['gu-IN']],
  [/\p{Script=Oriya}/gu, ['or-IN']],
  [/\p{Script=Tamil}/gu, ['ta-IN']],
  [/\p{Script=Telugu}/gu, ['te-IN']],
  [/\p{Script=Kannada}/gu, ['kn-IN']],
  [/\p{Script=Malayalam}/gu, ['ml-IN']],
  [/\p{Script=Ol_Chiki}/gu, ['sat-IN']],
];

/** The locale of a reply written in an Indian script, or null for Latin text. */
export const localeFromText = (text: string | undefined, appLocale: string): string | null => {
  let best: string[] | null = null;
  let most = 0;
  for (const [script, locales] of SCRIPT_LOCALES) {
    const count = text?.match(script)?.length ?? 0;
    if (count > most) {
      most = count;
      best = locales;
    }
  }
  if (!best) {
    return null;
  }
  return best.find((locale) => locale.split('-')[0] === appLocale.split('-')[0]) ?? best[0];
};

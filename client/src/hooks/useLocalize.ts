import { useEffect } from 'react';
import type { TOptions } from 'i18next';
import { useRecoilValue } from 'recoil';
import { useTranslation } from 'react-i18next';
import { resources } from '~/locales/i18n';
import store from '~/store';

type TranslationResources = typeof resources.en.translation;
type AllTranslationKeys = keyof TranslationResources;

export type TranslationKeys = {
  [Key in AllTranslationKeys]: TranslationResources[Key] extends string ? Key : never;
}[AllTranslationKeys];

type ObjectTranslationKeys = Exclude<AllTranslationKeys, TranslationKeys>;

type StringTranslationOptions = TOptions & {
  returnObjects?: false;
  returnDetails?: false;
  returnNull?: false;
};

type NonStringTranslationOptions = TOptions &
  ({ returnObjects: true } | { returnDetails: true } | { returnNull: true });

const isStringTranslationKey = (key: AllTranslationKeys): key is TranslationKeys =>
  typeof resources.en.translation[key] === 'string';

export default function useLocalize() {
  const lang = useRecoilValue(store.lang);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    if (i18n.language !== lang) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  function localize(
    phraseKey: ObjectTranslationKeys,
    options: TOptions & { returnObjects: true },
  ): unknown;
  function localize(phraseKey: TranslationKeys, options: NonStringTranslationOptions): unknown;
  function localize(phraseKey: TranslationKeys, options?: StringTranslationOptions): string;
  function localize(phraseKey: TranslationKeys, options: TOptions): unknown;
  function localize(phraseKey: AllTranslationKeys, options?: TOptions): unknown {
    if (options?.returnObjects === true) {
      return t(phraseKey, { ...options, returnObjects: true });
    }
    if (!isStringTranslationKey(phraseKey)) {
      throw new TypeError(`Translation "${phraseKey}" requires returnObjects: true.`);
    }
    if (options?.returnDetails === true) {
      return t(phraseKey, { ...options, returnDetails: true });
    }
    if (options?.returnNull === true) {
      return t(phraseKey, { ...options, returnNull: true });
    }
    if (options == null) {
      return t(phraseKey);
    }
    return t(phraseKey, {
      ...options,
      returnObjects: false,
      returnDetails: false,
      returnNull: false,
    });
  }

  return localize;
}

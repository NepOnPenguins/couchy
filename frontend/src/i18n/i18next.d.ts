import 'i18next';
import type en from './locales/en.json';

// English is the reference: t() only accepts keys that exist in en.json,
// and a test checks that tr.json has exactly the same keys.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof en;
    };
  }
}

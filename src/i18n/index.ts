import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ptBR from './locales/pt-BR.json';
import en from './locales/en.json';

/**
 * i18n is initialized once at module load. v1.0 ships pt-BR as the primary
 * language; the English bundle is in place so v1.1 can flip the language with
 * no further refactoring (PRD §9).
 */
if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      'pt-BR': { translation: ptBR },
      en: { translation: en },
    },
    lng: 'pt-BR',
    fallbackLng: 'pt-BR',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;

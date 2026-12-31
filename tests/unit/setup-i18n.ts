// I test che non caricano le traduzioni ricevono le chiavi; senza un'istanza
// registrata react-i18next lo ripete su stderr a ogni componente.
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

void i18next.createInstance().use(initReactI18next).init({ lng: 'it', resources: {} })

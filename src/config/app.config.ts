export const APP_CONFIG = {
  name: "Tixio",
  description: "Plataforma de Eventos e Ingressos",
  version: "1.0.0",
  supportEmail: "contato@tixio.com.br",
  supportPhone: "(11) 3000-0000",
  social: {
    facebook: "https://facebook.com",
    instagram: "https://instagram.com",
    twitter: "https://twitter.com",
    linkedin: "https://linkedin.com",
  },
} as const;

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;

export const VALIDATION = {
  MIN_PASSWORD_LENGTH: 6,
  MAX_EVENT_NAME_LENGTH: 200,
  MAX_DESCRIPTION_LENGTH: 5000,
} as const;


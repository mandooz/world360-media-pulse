export const ADS_CONFIG = {
  globalScripts: {
    adsterraSocialBar: { enabled: false, scriptSrc: '' },
    monetagTag: { enabled: false, scriptSrc: '', zoneId: '' },
    propPushMe: { enabled: false, scriptSrc: '' },
  },
  slots: {
    headerLeaderboard: {
      enabled: false,
      label: 'Sponsored',
      minHeight: '90px',
      html: '',
    },
    inArticleNative: {
      enabled: false,
      label: 'Recommended',
      minHeight: '250px',
      html: '',
    },
    sidebarSquare: {
      enabled: false,
      label: 'Advertisement',
      minHeight: '250px',
      html: '',
    },
    footerBanner: {
      enabled: false,
      label: 'Sponsored',
      minHeight: '90px',
      html: '',
    },
  },
} as const;

export type AdSlotKey = keyof typeof ADS_CONFIG.slots;

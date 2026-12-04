// Public settings for the website. Keep in sync with the NTFY_TOPIC secret used by the scraper.
window.MATCHA_CONFIG = {
  ntfyTopic: "matcha-watch-4df787b8",   // pick something unique, e.g. "matcha-watch-7f3k2"
  refreshMinutes: 5,                      // how often an open page re-checks for new data
  feedbackUrl: "https://script.google.com/macros/s/AKfycbyaIlIntmZPtqeuhfD_OYBNVQTO9z0G6Mbfba3-xjDjl8FrTgR9Og3Y-XJYUzJ5FBQKGQ/exec",                         // Google Apps Script web app URL (see feedback/apps-script.gs)
  telegramUrl: "https://t.me/sipumatchawatch",                         // public Telegram channel link, e.g. https://t.me/yourchannel
  cfAnalyticsToken: "00e84b55d10c4e6bae566c32b11ef5e1"                    // Cloudflare Web Analytics token (cookieless visit counts)
};

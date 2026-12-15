(() => {
  'use strict';
  if (location.protocol !== 'https:' ||
      !['www.newerainsulationllc.com', 'newerainsulationllc.com'].includes(location.hostname) ||
      navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return;
  const id = 'G-CW7ZYS0L8P';
  let referringSite = '';
  if (document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.protocol === 'https:' || ref.protocol === 'http:') referringSite = ref.origin + '/';
    } catch { /* Do not send an invalid referrer. */ }
  }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location.origin + location.pathname,
    page_referrer: referringSite
  });
  const loader = document.createElement('script');
  loader.async = true;
  loader.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(loader);
})();

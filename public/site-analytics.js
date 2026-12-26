// This local script is the only analytics code loaded before a visitor opts in.
(() => {
  const id = document.currentScript?.dataset.measurementId;
  const tagId = document.currentScript?.dataset.tagId;
  if (!id || !tagId || location.origin !== 'https://charlesmcgowen.github.io') return;

  const key = 'blog.analytics.preference.v1';
  const lifetime = 180 * 24 * 60 * 60;
  const prompt = document.getElementById('analytics-prompt');
  const settings = document.getElementById('analytics-settings');
  const status = document.getElementById('analytics-status');
  const buttons = document.querySelectorAll('[data-analytics-choice]');
  let loaded = false;
  let preference;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && saved.until > Date.now() && ['yes', 'no'].includes(saved.choice)) {
      preference = saved.choice;
    }
  } catch { /* Storage can be unavailable. Keep analytics off until the visitor decides. */ }

  function start() {
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    gtag('consent', 'update', { analytics_storage: 'granted' });
    // Keep query strings and fragments out of the page and referrer dimensions.
    const source = document.referrer ? new URL(document.referrer) : null;
    gtag('set', {
      page_location: location.origin + location.pathname,
      page_referrer: source ? source.origin + (source.origin === location.origin ? source.pathname : '/') : '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'none',
      cookie_expires: lifetime,
      cookie_flags: 'SameSite=Lax;Secure'
    });
    // The Google tag already has a GA4 destination and sends one automatic page view.
    gtag('js', new Date());
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(tagId);
    document.head.appendChild(tag);
  }

  function apply(choice) {
    const allow = choice === 'yes';
    if (prompt) prompt.hidden = !!choice;
    if (settings) settings.hidden = false;
    if (status) status.textContent = allow ? 'Analytics is on for this browser.' : 'Analytics is off for this browser.';
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.analyticsChoice === choice));
    }
    window['ga-disable-' + id] = !allow;
    if (loaded) {
      window.gtag('consent', 'update', { analytics_storage: allow ? 'granted' : 'denied' });
    } else if (allow) {
      start();
    }
    if (!allow) {
      for (const cookie of ['_ga', '_ga_' + id.slice(2)]) {
        document.cookie = cookie + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      }
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const choice = button.dataset.analyticsChoice;
      try {
        localStorage.setItem(key, JSON.stringify({ choice, until: Date.now() + lifetime * 1000 }));
      } catch { /* The choice still applies to this page. */ }
      apply(choice);
    });
  }
  apply(preference);
})();

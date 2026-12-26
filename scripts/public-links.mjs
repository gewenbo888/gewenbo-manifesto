// Compare destinations rather than sales vocabulary. Essays and tools can discuss payments.
export function isCheckout(url) {
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  if (/^(?:store|sovereign-ai)\.psyverse\.fun$/.test(host) ||
      /(^|\.)(gumroad\.com|paypal\.me|buy\.stripe\.com|checkout\.stripe\.com)$/.test(host)) return true;
  if (!['psyverse.fun', 'manifesto.psyverse.fun', 'gewenbo-manifesto.vercel.app'].includes(host)) return false;
  const path = decodeURIComponent(url.pathname).toLowerCase().replace(/\/+$/, '');
  return /^\/(?:pay(?:ment)?(?:\.html)?|payment\.json|(?:wechat_pay|alipay)_qrcode\.jpg)$/.test(path);
}

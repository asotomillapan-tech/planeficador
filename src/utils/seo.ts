interface PageSeoOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  jsonLd?: Record<string, unknown> | null;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, value: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyPageSeo(options: PageSeoOptions): void {
  if (typeof document === 'undefined') return;
  document.title = options.title;
  upsertMetaTag('name', 'description', options.description);
  upsertMetaTag('property', 'og:title', options.title);
  upsertMetaTag('property', 'og:description', options.description);
  upsertMetaTag('property', 'og:site_name', 'PlanEFIcador');
  upsertMetaTag('name', 'twitter:title', options.title);
  upsertMetaTag('name', 'twitter:description', options.description);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const canonicalUrl = origin
    ? `${origin}${options.canonicalPath ?? window.location.pathname}`
    : '';
  if (canonicalUrl) {
    upsertCanonical(canonicalUrl);
    upsertMetaTag('property', 'og:url', canonicalUrl);
  }
  if (origin) {
    const ogImageUrl = `${origin}/og-planeficador.jpg`;
    upsertMetaTag('property', 'og:image', ogImageUrl);
    upsertMetaTag('name', 'twitter:image', ogImageUrl);
  }

  const existingScript = document.head.querySelector('script[data-planeficador-ld="1"]');
  if (options.jsonLd) {
    const script =
      (existingScript as HTMLScriptElement | null) ?? document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-planeficador-ld', '1');
    script.textContent = JSON.stringify(options.jsonLd);
    if (!existingScript) {
      document.head.appendChild(script);
    }
  } else if (existingScript) {
    existingScript.remove();
  }
}

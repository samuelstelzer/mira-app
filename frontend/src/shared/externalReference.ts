export function externalReference(href?: string) {
  if (
    !href ||
    /[\s\\]/u.test(href) ||
    !/^https?:\/\/[^/?#]/i.test(href) ||
    !URL.canParse(href)
  )
    return;
  const url = new URL(href);
  if (url.username || url.password) return;
  return { href, pdf: /\.pdf$/i.test(url.pathname) };
}

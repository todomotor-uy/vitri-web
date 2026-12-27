/**
 * On a verified-sellers site, a post's link to the listing form leads most
 * readers to a refusal. Point it at the storefront application instead.
 *
 * Only `<a href>` values for this site's /clasificados/nuevo change (relative,
 * or absolute on cuadra.uy); query and hash are kept.
 */
const PUBLISH_HREF =
  /(<a\s(?:[^>]*?\s)?href\s*=\s*(["'])\s*(?:(?:https?:)?\/\/(?:www\.)?cuadra\.uy)?)\/clasificados\/nuevo\/?(?=[?#]|\s*\2)/gi

export function linkPublishToJoin(html: string): string {
  return html.replace(PUBLISH_HREF, '$1/comercios/solicitar')
}

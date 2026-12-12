import type { Locale } from "@/i18n/config";
import { formatDateRange } from "@/site/format";
import { pick } from "@/site/i18n-text";
import type { PublicContent } from "@/site/types";
import type { SiteTranslator } from "./context";
import type { InviteEnvelopeProps } from "./invite-envelope";
import { paletteStyle } from "./palette-style";

/**
 * Údaje obálky pozvánky ze zveřejněného obsahu, přeložené na serveru (klientská komponenta překladač nemá).
 * Sdílí je web páru (host z osobního odkazu) a vývojový náhled šablon.
 */
export function inviteEnvelopeProps(
  content: PublicContent,
  locale: Locale,
  t: SiteTranslator,
): InviteEnvelopeProps {
  const venue = content.venues[0];
  return {
    partners: content.partners,
    date: formatDateRange(content.startsOn, content.endsOn, locale),
    place: venue ? pick(venue.name, locale, content.defaultLocale) : "",
    style: paletteStyle(content),
    template: content.template,
    labels: {
      title: t("site.envelope.title"),
      open: t("site.envelope.open"),
      skip: t("site.envelope.skip"),
      invite: t("site.envelope.invite"),
      continue: t("site.envelope.continue"),
    },
  };
}

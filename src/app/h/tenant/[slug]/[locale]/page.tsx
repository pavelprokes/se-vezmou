import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { SITE_NAMESPACES } from "@/components/site/context";
import { FreeAddress } from "@/components/site/free-address";
import { InviteEnvelope } from "@/components/site/invite-envelope";
import { inviteEnvelopeProps } from "@/components/site/invite-envelope-props";
import { LockedSite } from "@/components/site/locked-site";
import { SiteUnlockedFocus } from "@/components/site/pin-gate";
import { SiteRenderer } from "@/components/site/site-renderer";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { localizedPath } from "@/i18n/pathnames";
import { getTranslator } from "@/i18n/load";
import { OG_SIZE } from "@/seo/og-card";
import { getSiteState } from "@/site/content";
import { addressHost } from "@/site/free-address";
import { isAddressFree } from "@/site/free-address-state";
import { formatDateRange } from "@/site/format";
import { pick } from "@/site/i18n-text";
import { loadGuestContext } from "@/site/guest-context";
import { ENVELOPE_PARAM, eventsForGuest, invitePath } from "@/site/invite";
import { readInvite } from "@/site/tenant-request";
import { languageAlternates, originFromHeaders } from "@/site/origin";
import { siteUrl } from "@/lib/site";

type Props = PageProps<"/h/tenant/[slug]/[locale]">;

async function load(slug: string, locale: string) {
  if (!isLocale(locale)) return null;
  // Neexistující, nezveřejněná i zablokovaná adresa: dosud `null`, tedy stejná 404 (FR-PRIV-3).
  const state = await getSiteState(slug);
  if (!state) {
    // Jediná výjimka (ADR 0015): VOLNÁ adresa (nikdo ji nemá ani nedrží rezervovanou, není vyhrazená) ukáže
    // stránku k založení webu. Všechno ostatní zůstává stejná 404. Dotaz je omezený podle IP a jen pro kořen.
    if (await isAddressFree(slug)) return { kind: "free" as const, locale };
    return null;
  }
  const locales = state.kind === "published" ? state.content.locales : state.gate.locales;
  // Jazyk, který web nenabízí, je stejná 404 jako neexistující web.
  if (!locales.includes(locale)) return null;
  return { kind: "site" as const, state, locale };
}

/**
 * Volná adresa (ADR 0015): `noindex, nofollow`, bez `canonical` a `hreflang` (na wildcard doméně by jinak vznikaly
 * nekonečné indexovatelné stránky), bez náhledu odkazu. Hlavičku `X-Robots-Tag` přidává proxy pro všechny weby párů.
 */
async function freeAddressMetadata(
  slug: string,
  locale: Locale,
  host: string | null,
): Promise<Metadata> {
  const t = await getTranslator(locale, ["address"]);
  const address = addressHost(slug, host, new URL(siteUrl).hostname);
  return {
    title: t("address.meta.title", { address }),
    description: t("address.meta.description", { address }),
    robots: { index: false, follow: false },
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params;
  const loaded = await load(slug, locale);
  if (!loaded) return {};
  const h = await headers();
  if (loaded.kind === "free") return freeAddressMetadata(slug, loaded.locale, h.get("host"));
  const { state } = loaded;
  const origin = originFromHeaders(h.get("host"), h.get("x-forwarded-proto"));
  const t = await getTranslator(loaded.locale, ["site"]);
  const look = state.kind === "published" ? state.content : state.gate;
  const title = t("site.title", { a: look.partners.a, b: look.partners.b });

  // Náhled odkazu (WhatsApp, iMessage, Messenger…): datum a místo; zamčený web jen jména, jako jeho brána.
  let description = t("site.lock.gateTitle");
  let alternates: Metadata["alternates"] = undefined;
  if (state.kind === "published") {
    const { content } = state;
    const venue = content.venues[0];
    const place = venue ? pick(venue.name, loaded.locale, content.defaultLocale) : "";
    description = [
      `${t("site.hero.saveTheDate")} ${formatDateRange(content.startsOn, content.endsOn, loaded.locale)}`,
      place,
    ]
      .filter(Boolean)
      .join(" · ");
    const languages = languageAlternates(origin, content.locales, content.defaultLocale);
    // `hreflang` bez indexace: web zůstává `noindex` (hlavička z proxy i meta robots).
    alternates = { canonical: languages[loaded.locale], languages };
  }
  const url = `${origin}${localizedPath("home", loaded.locale)}`;
  const image = {
    url: `${origin}${localePath("/og", loaded.locale)}`,
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    alt: title,
  };
  return {
    title,
    description,
    alternates,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      url,
      siteName: title,
      title,
      description,
      locale: loaded.locale === "cs" ? "cs_CZ" : "en_GB",
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * Web páru ze zveřejněného snímku v databázi (`getPublicContent(slug)`). Čte aktuální čas
 * (odpočet) a živou fázi, proto se vykresluje za běhu.
 *
 * Nad snímkem se za běhu načítá živý stav hosta (`loadGuestContext`, M8): fáze RSVP spočítaná
 * databází teď, stav formuláře RSVP z cookie lístku a citlivé bloky jen pro hosta s relací po PINu.
 * Bez PINu se citlivý obsah nenačítá vůbec, takže se nedostane do HTML ani do RSC payloadu.
 */
export default async function TenantSite({ params, searchParams }: Props) {
  await connection();
  const { slug, locale } = await params;
  const loaded = await load(slug, locale);
  if (!loaded) notFound();
  if (loaded.kind === "free") {
    const host = (await headers()).get("host");
    return (
      <FreeAddress
        locale={loaded.locale}
        slug={slug}
        host={addressHost(slug, host, new URL(siteUrl).hostname)}
      />
    );
  }
  const { state } = loaded;
  const locales = state.kind === "published" ? state.content.locales : state.gate.locales;

  // Přepínač nabízí jen jazyky, které web páru opravdu má (bez automatického přesměrování).
  const localeHrefs = Object.fromEntries(
    locales.map((l: Locale) => [l, localizedPath("home", l)]),
  ) as Record<Locale, string>;

  if (state.kind === "locked") {
    // Host s osobním odkazem v cookie projde: odkaz mu vydá relaci hosta (neplatný kód cookie smaže).
    // (`?brana=1`: odkaz relaci právě nevydal, např. kvůli limitu; zůstává brána, žádná smyčka)
    const code = await readInvite();
    if (code && !(await searchParams).brana) redirect(invitePath(code));
    const t = await getTranslator(loaded.locale, SITE_NAMESPACES);
    return <LockedSite gate={state.gate} locale={loaded.locale} localeHrefs={localeHrefs} t={t} />;
  }
  const content = state.content;
  const guest = await loadGuestContext(slug, loaded.locale);
  const t = await getTranslator(loaded.locale, SITE_NAMESPACES);
  // Obálka pozvánky jen pro hosta, kterého sem právě poslal jeho osobní odkaz (platný kód v cookie).
  const envelope = guest?.invite && (await searchParams)[ENVELOPE_PARAM] === "1";
  return (
    <>
      {envelope ? <InviteEnvelope {...inviteEnvelopeProps(content, loaded.locale, t)} /> : null}
      <SiteUnlockedFocus />
      <SiteRenderer
        content={
          guest
            ? {
                ...content,
                phase: guest.phase,
                events: eventsForGuest(content.events, guest.invite),
              }
            : content
        }
        t={t}
        localeHrefs={localeHrefs}
        now={new Date()}
        rsvp={guest?.rsvp ?? null}
        sensitiveUnlocked={guest?.sensitiveUnlocked ?? false}
        sensitive={guest?.sensitive ?? null}
        registry={guest?.registry ?? null}
      />
    </>
  );
}

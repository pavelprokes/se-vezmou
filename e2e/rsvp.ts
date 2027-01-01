import type { Locale } from "../src/i18n/config";
import { expect, type Locator, type Page } from "@playwright/test";
import { HOSTS, pageUrl } from "./hosts";

/** Pomocníci pro formulář RSVP na webu páru (host `klara-a-matej.localhost`). */

export const tenant = (path = "/") => pageUrl(HOSTS.tenant, path);

/** Sekce Potvrdit účast. */
export function rsvpSection(page: Page): Locator {
  return page.locator("#potvrdit-ucast");
}

export async function openRsvp(page: Page, lang: Locale = "cs"): Promise<Locator> {
  await page.goto(tenant(lang === "cs" ? "/" : "/en"));
  const section = rsvpSection(page);
  await section.scrollIntoViewIfNeeded();
  return section;
}

/**
 * Osobní odkaz domácnosti (`/p/<kód>`): web hosta nejdřív přivítá obálkou pozvánky (modální dialog), test ji
 * zavře „Přeskočit“ a pokračuje na webu. Obálku samotnou kontroluje test v rsvp.e2e.ts.
 */
export async function openInvite(page: Page, code: string): Promise<void> {
  await page.goto(tenant(`/p/${code}`));
  await skipEnvelope(page);
}

/** Zavře obálku pozvánky, kterou web ukáže po otevření osobního odkazu. */
export async function skipEnvelope(page: Page): Promise<void> {
  const envelope = page.locator("dialog.site-invite");
  await envelope.getByRole("button", { name: /^(Přeskočit|Skip)$/ }).click();
  await expect(envelope).toBeHidden();
}

/** Krok 1: jméno do prázdného pole a odeslání; čeká na odpověď serveru. */
export async function identify(page: Page, name: string, lang: Locale = "cs"): Promise<void> {
  const section = rsvpSection(page);
  await section.getByLabel(lang === "cs" ? "Vaše jméno" : "Your name").fill(name);
  const response = page.waitForResponse((r) => r.request().method() === "POST");
  await section.getByRole("button", { name: lang === "cs" ? "Pokračovat" : "Continue" }).click();
  await response;
}

/** Skupina voleb "Osoba: Událost" a volba Přijde/Nepřijde. */
export async function choose(
  section: Locator,
  person: string,
  event: string,
  value: "yes" | "no",
  lang: Locale = "cs",
): Promise<void> {
  const group = section.getByRole("group", { name: `${person}: ${event}` });
  const label =
    value === "yes"
      ? lang === "cs"
        ? "Přijde"
        : "Attending"
      : lang === "cs"
        ? "Nepřijde"
        : "Not attending";
  await group.getByRole("radio", { name: label, exact: true }).check();
}

export async function send(page: Page, lang: Locale = "cs"): Promise<void> {
  const section = rsvpSection(page);
  const response = page.waitForResponse((r) => r.request().method() === "POST");
  await section
    .getByRole("button", {
      name: lang === "cs" ? /^(Odeslat odpověď|Uložit změny)$/ : /^(Send reply|Save changes)$/,
    })
    .click();
  await response;
}

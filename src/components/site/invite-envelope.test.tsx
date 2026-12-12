// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getTranslator } from "@/i18n/load";
import { editorialFixture } from "@/site/fixtures/klara-a-matej";
import { SITE_NAMESPACES } from "./context";
import { InviteEnvelope } from "./invite-envelope";
import { inviteEnvelopeProps } from "./invite-envelope-props";

let reducedMotion = false;

beforeAll(() => {
  // jsdom neumí nativní modální dialog: stačí přepínat atribut `open` (skutečné chování ověřuje e2e)
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduce") && reducedMotion,
    media: query,
  })) as typeof window.matchMedia;
});

beforeEach(() => {
  reducedMotion = false;
  window.history.replaceState(null, "", "/?obalka=1#potvrdit-ucast");
});

afterEach(() => {
  vi.useRealTimers();
});

async function props(locale: "cs" | "en" = "cs") {
  const t = await getTranslator(locale, SITE_NAMESPACES);
  return inviteEnvelopeProps(editorialFixture, locale, t);
}

describe("obálka pozvánky", () => {
  it("údaje z obsahu webu: jména, datum, místo a barvy palety", async () => {
    const p = await props();
    expect(p.partners).toEqual(editorialFixture.partners);
    expect(p.date).toMatch(/2027/);
    expect(p.place).not.toBe("");
    expect(Object.keys(p.style).every((key) => key.startsWith("--s-"))).toBe(true);
    expect(p.template).toBe(editorialFixture.template);
    expect((await props("en")).labels.open).toBe("Open the invitation");
  });

  it("otevře se jako modální dialog, smaže parametr z adresy a zaměří tlačítko", async () => {
    render(<InviteEnvelope {...await props()} />);
    const dialog = screen.getByRole("dialog", { name: "Máte pozvánku" });
    expect(dialog).toHaveAttribute("open");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#potvrdit-ucast");
    expect(screen.getByRole("button", { name: "Otevřít pozvánku" })).toHaveFocus();
    expect(dialog).toHaveTextContent(editorialFixture.partners.a);
  });

  it("po otevření nabídne pokračování a zavře se", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<InviteEnvelope {...await props()} />);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Otevřít pozvánku" }));
    expect(dialog).toHaveAttribute("data-stage", "opening");
    // druhé klepnutí během animace nic nezmění
    await user.click(within(dialog).getByRole("button", { name: "Otevřít pozvánku" }));
    expect(dialog).toHaveAttribute("data-stage", "opening");
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    const next = within(dialog).getByRole("button", { name: "Pokračovat" });
    expect(next).toHaveFocus();
    await user.click(next);
    expect(dialog).not.toHaveAttribute("open");
  });

  it("„Přeskočit“ obálku hned zavře", async () => {
    const user = userEvent.setup();
    render(<InviteEnvelope {...await props()} />);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Přeskočit" }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("při omezeném pohybu se neotevře vůbec, parametr z adresy zmizí i tak", async () => {
    reducedMotion = true;
    const { container } = render(<InviteEnvelope {...await props()} />);
    expect(container.querySelector("dialog")).not.toHaveAttribute("open");
    expect(window.location.search).toBe("");
  });
});

"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ENVELOPE_PARAM } from "@/site/invite";
import "./site.css";
import "./invite-envelope.css";

export interface InviteEnvelopeProps {
  partners: { a: string; b: string };
  /** Datum svatby, už naformátované v jazyce stránky. */
  date: string;
  /** Místo (první místo konání) v jazyce stránky; prázdné, když web žádné nemá. */
  place: string;
  /** Barvy palety (`paletteStyle`) a písmo šablony, aby obálka ladila s webem. */
  style: CSSProperties;
  template: string;
  labels: {
    title: string;
    open: string;
    skip: string;
    invite: string;
    continue: string;
  };
}

type Stage = "closed" | "opening" | "open";

/** Jak dlouho trvá otevření (CSS `invite-envelope.css`); záloha, kdyby `animationend` nepřišel. */
const OPENING_MS = 2600;

/**
 * Úvodní obálka pozvánky pro hosta z osobního odkazu (`/p/<kód>` → `?obalka=1`): zavřená obálka v barvách
 * webu, po klepnutí se otevře chlopeň, vyjede karta se jmény, datem a místem a host pokračuje na web
 * (k RSVP, kam ho odkaz poslal). Animace je jen v CSS (technical-design: „Animace jen CSS a SVG“), bez knihovny.
 *
 * Nativní modální `<dialog>`: zaměření zůstane uvnitř, zbytek stránky je nepřístupný, Escape obálku zavře.
 * Při `prefers-reduced-motion: reduce` se obálka vůbec neukáže (test-plan MAN-09) a host jde rovnou na web,
 * jako dřív. Parametr se z adresy hned odstraní, takže obnovení stránky ani sdílená adresa obálku znovu
 * neukáže.
 */
export function InviteEnvelope({
  partners,
  date,
  place,
  style,
  template,
  labels,
}: InviteEnvelopeProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const [stage, setStage] = useState<Stage>("closed");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(ENVELOPE_PARAM)) {
      url.searchParams.delete(ENVELOPE_PARAM);
      window.history.replaceState(window.history.state, "", url);
    }
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    dialog.showModal();
    openRef.current?.focus();
  }, []);

  useEffect(() => {
    if (stage !== "opening") return;
    const timer = setTimeout(() => setStage("open"), OPENING_MS);
    return () => clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === "open") continueRef.current?.focus();
  }, [stage]);

  const close = () => dialogRef.current?.close();
  const initials = `${initial(partners.a)}${initial(partners.b)}`;

  return (
    <dialog
      ref={dialogRef}
      className="site-invite"
      data-template={template}
      data-stage={stage}
      style={style}
      aria-labelledby="site-invite-title"
    >
      <button type="button" className="site-invite-skip" onClick={close}>
        {labels.skip}
      </button>

      <h2 id="site-invite-title" className="site-invite-title">
        {labels.title}
      </h2>

      <div className="site-invite-envelope">
        <div className="site-invite-back" aria-hidden="true" />
        <div
          className="site-invite-card"
          onAnimationEnd={(event) => {
            if (event.animationName === "site-invite-card") setStage("open");
          }}
        >
          <p className="site-invite-lead">{labels.invite}</p>
          <p className="site-invite-names">
            <span>{partners.a}</span> <span className="site-invite-amp">&amp;</span>{" "}
            <span>{partners.b}</span>
          </p>
          <svg className="site-invite-rule" viewBox="0 0 120 8" aria-hidden="true">
            <path d="M0 4h52M68 4h52" />
            <circle cx="60" cy="4" r="3" />
          </svg>
          <p className="site-invite-date">{date}</p>
          {place ? <p className="site-invite-place">{place}</p> : null}
        </div>
        <div className="site-invite-pocket" aria-hidden="true" />
        <div className="site-invite-flap" aria-hidden="true" />
        <span className="site-invite-seal" aria-hidden="true">
          {initials}
        </span>
      </div>

      <div className="site-invite-actions">
        {stage === "open" ? (
          <button ref={continueRef} type="button" className="site-btn" onClick={close}>
            {labels.continue}
          </button>
        ) : (
          <button
            ref={openRef}
            type="button"
            className="site-btn"
            // `aria-disabled` místo `disabled`: zakázané tlačítko by ztratilo zaměření uprostřed animace
            aria-disabled={stage === "opening" ? true : undefined}
            onClick={() => {
              if (stage === "closed") setStage("opening");
            }}
          >
            {labels.open}
          </button>
        )}
      </div>
    </dialog>
  );
}

/** První písmeno jména pro pečeť (i se složenými znaky, např. „Š“ z rozloženého zápisu). */
function initial(name: string): string {
  const [first = ""] = Array.from(name.trim().normalize("NFC"));
  return first.toLocaleUpperCase();
}

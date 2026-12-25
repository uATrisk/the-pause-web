"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import {
  WHATSAPP_BOOK_DRAFT,
  WHATSAPP_CONTACT_DRAFT,
  getWhatsAppHref,
  type ClinicContact,
} from "@/content/site";
import { BOOKING_OPEN } from "@/lib/flags";
import { InstallSteps } from "@/components/phone/InstallSteps";
import { SHEET_OUT_MS, useSheet } from "@/components/phone/useSheet";
import { LabelIcon } from "./LabelIcon";

type ModalState =
  | { kind: "book" }
  | { kind: "contact" }
  | { kind: "install" }
  | { kind: "art"; src: string; alt: string; mirrored?: boolean }
  | null;

interface SiteModalContextValue {
  openBook: () => void;
  openContact: () => void;
  openInstall: () => void;
  openArt: (art: { src: string; alt: string; mirrored?: boolean }) => void;
  closeModal: () => void;
}

const CLOSE_FADE_MS = SHEET_OUT_MS;

const SiteModalContext = createContext<SiteModalContextValue | null>(null);

export function useSiteModal(): SiteModalContextValue {
  const ctx = useContext(SiteModalContext);
  if (!ctx) {
    throw new Error("useSiteModal must be used inside SiteModalProvider");
  }
  return ctx;
}

export function SiteModalProvider({ clinic, children }: { clinic: ClinicContact; children: ReactNode }) {
  const [modalState, setModalState] = useState<ModalState>(null);
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finishClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    setClosing(false);
    setModalState(null);
  }, []);

  const closeModal = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open) {
      setClosing(false);
      setModalState(null);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      finishClose();
      return;
    }

    if (closeTimerRef.current !== null) return;
    setClosing(true);
    closeTimerRef.current = setTimeout(() => {
      finishClose();
    }, CLOSE_FADE_MS);
  }, [finishClose]);

  useSheet(dialogRef, closeModal);

  const show = useCallback((next: Exclude<ModalState, null>) => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setClosing(false);
    setModalState(next);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !modalState) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    // Move starting focus to the heading (no orange ring on the X when opened by mouse or touch).
    headingRef.current?.focus({ preventScroll: true });
  }, [modalState]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const openBook = useCallback(() => show({ kind: "book" }), [show]);
  const openContact = useCallback(() => show({ kind: "contact" }), [show]);
  const openInstall = useCallback(() => show({ kind: "install" }), [show]);
  const openArt = useCallback(
    (art: { src: string; alt: string; mirrored?: boolean }) =>
      show({ kind: "art", ...art }),
    [show]
  );

  function handleDialogClick(event: MouseEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      closeModal();
    }
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    closeModal();
  }

  return (
    <SiteModalContext.Provider
      value={{ openBook, openContact, openInstall, openArt, closeModal }}
    >
      {children}
      <dialog
        id="modal"
        ref={dialogRef}
        className={closing ? "sheet is-closing" : "sheet"}
        aria-labelledby="title"
        onClick={handleDialogClick}
        onCancel={handleCancel}
        onClose={() => {
          setClosing(false);
          setModalState(null);
        }}
      >
        <button
          type="button"
          className="close"
          aria-label="Close"
          onClick={closeModal}
        >
          <svg aria-hidden="true">
            <use href="#cross" />
          </svg>
        </button>
        <div id="content">
          {modalState?.kind === "book" && (
            <>
              <h2 id="title" ref={headingRef} tabIndex={-1}>
                Book a session
              </h2>
              <p>
                {BOOKING_OPEN
                  ? "Choose a therapist and a time on this website, or ask the clinic to arrange it for you."
                  : "Ask the clinic about available times and fees. Your appointment is confirmed directly by the clinic."}
              </p>
              {BOOKING_OPEN && (
                <a className="solid" href="/book">
                  Book on this website
                </a>
              )}
              <a
                className={BOOKING_OPEN ? "outline" : "solid"}
                rel="noopener noreferrer"
                target="_blank"
                href={getWhatsAppHref(WHATSAPP_BOOK_DRAFT, clinic.whatsappNumber)}
              >
                Message on WhatsApp
              </a>
              <a className="outline" href={clinic.phoneHref}>
                Call {clinic.phoneDisplay}
              </a>
            </>
          )}
          {modalState?.kind === "install" && (
            <>
              <h2 id="title" ref={headingRef} tabIndex={-1}>
                Keep it close
              </h2>
              <p>Put The Pause on your home screen, beside your other apps.</p>
              <InstallSteps />
            </>
          )}
          {modalState?.kind === "contact" && (
            <>
              <h2 id="title" ref={headingRef} tabIndex={-1}>
                Get in touch
              </h2>
              <p>
                Call or message The Pause with questions about our care,
                location or appointment options.
              </p>
              <a
                className="solid"
                rel="noopener noreferrer"
                target="_blank"
                href={getWhatsAppHref(WHATSAPP_CONTACT_DRAFT, clinic.whatsappNumber)}
              >
                Message on WhatsApp
              </a>
              <a className="outline" href={clinic.phoneHref}>
                Call {clinic.phoneDisplay}
              </a>
              <div className="modal-location">
                <LabelIcon kind="location" />
                <div>
                  <p className="modal-address">{clinic.streetAddress}</p>
                  <a
                    className="maps-link"
                    href={clinic.mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in Google Maps
                  </a>
                </div>
              </div>
            </>
          )}
          {modalState?.kind === "art" && (
            <>
              <h2
                id="title"
                ref={headingRef}
                tabIndex={-1}
                className="sr-only"
              >
                {modalState.alt}
              </h2>
              <img
                className={
                  modalState.mirrored ? "art-view mirrored" : "art-view"
                }
                src={modalState.src}
                alt={modalState.alt}
              />
            </>
          )}
        </div>
      </dialog>
    </SiteModalContext.Provider>
  );
}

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
} from "react";
import {
  CLINIC_PHONE_DISPLAY,
  CLINIC_PHONE_HREF,
  WHATSAPP_BOOK_DRAFT,
  WHATSAPP_CONTACT_DRAFT,
  getWhatsAppHref,
} from "@/content/site";

type ModalState =
  | { kind: "book" }
  | { kind: "contact" }
  | { kind: "art"; src: string; alt: string; mirrored?: boolean }
  | null;

interface SiteModalContextValue {
  openBook: () => void;
  openContact: () => void;
  openArt: (art: { src: string; alt: string; mirrored?: boolean }) => void;
  closeModal: () => void;
}

const SiteModalContext = createContext<SiteModalContextValue | null>(null);

export function useSiteModal(): SiteModalContextValue {
  const ctx = useContext(SiteModalContext);
  if (!ctx) {
    throw new Error("useSiteModal must be used inside SiteModalProvider");
  }
  return ctx;
}

export function SiteModalProvider({ children }: { children: ReactNode }) {
  const [modalState, setModalState] = useState<ModalState>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const closeModal = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    setModalState(null);
  }, []);

  const show = useCallback((next: Exclude<ModalState, null>) => {
    setModalState(next);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !modalState) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    closeBtnRef.current?.focus({ preventScroll: true });
  }, [modalState]);

  const openBook = useCallback(() => show({ kind: "book" }), [show]);
  const openContact = useCallback(() => show({ kind: "contact" }), [show]);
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
      dialog.close();
    }
  }

  return (
    <SiteModalContext.Provider
      value={{ openBook, openContact, openArt, closeModal }}
    >
      {children}
      <dialog
        id="modal"
        ref={dialogRef}
        aria-labelledby="title"
        onClick={handleDialogClick}
        onClose={() => setModalState(null)}
      >
        <button
          ref={closeBtnRef}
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
              <h2 id="title">Book a session</h2>
              <p>
                Ask the clinic about available times and fees. Your appointment
                is confirmed directly by the clinic.
              </p>
              <a
                className="solid"
                rel="noopener noreferrer"
                target="_blank"
                href={getWhatsAppHref(WHATSAPP_BOOK_DRAFT)}
              >
                Message on WhatsApp
              </a>
              <a className="outline" href={CLINIC_PHONE_HREF}>
                Call {CLINIC_PHONE_DISPLAY}
              </a>
              <small>
                WhatsApp opens with a draft you can edit before sending. You can
                keep personal details for your session.
              </small>
            </>
          )}
          {modalState?.kind === "contact" && (
            <>
              <h2 id="title">Get in touch</h2>
              <p>
                Call or message The Pause with questions about our care,
                location or appointment options.
              </p>
              <a
                className="solid"
                rel="noopener noreferrer"
                target="_blank"
                href={getWhatsAppHref(WHATSAPP_CONTACT_DRAFT)}
              >
                Message on WhatsApp
              </a>
              <a className="outline" href={CLINIC_PHONE_HREF}>
                Call {CLINIC_PHONE_DISPLAY}
              </a>
              <small>
                WhatsApp opens with a draft you can edit before sending. You can
                keep personal details for your session.
              </small>
            </>
          )}
          {modalState?.kind === "art" && (
            <>
              <h2 id="title" className="sr-only">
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

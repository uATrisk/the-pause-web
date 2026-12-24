import { BOOKING_OPEN } from "@/lib/flags";
import { ONLINE_OPEN } from "./site";

export interface Faq {
  question: string;
  answer: string;
  sketch?: "registration" | "cancellation";
  action?: { kind: "book" | "contact"; label: string };
}

/** The questions on the homepage. The same text goes to search engines, so the two can never differ. */
export const faqs: Faq[] = [
  {
    question: "How do I book an appointment?",
    answer: BOOKING_OPEN
      ? "Choose “Book a session”. On this website you pick what you need help with, a therapist and a time, then pay to confirm it. Or call or message the clinic, and they will arrange it for you."
      : "Choose “Book a session” and call or message the clinic. Let us know a day or time that works for you. The clinic will confirm your appointment directly.",
    action: { kind: "book", label: "Book a session" },
  },
  {
    question: "What if I don’t know what to say?",
    answer:
      "“I’m not sure where to start” is a perfectly good first sentence. Bring a question, a note on your phone, or just how today went.",
    sketch: "registration",
  },
  ...(BOOKING_OPEN && ONLINE_OPEN
    ? [
        {
          question: "Can I have my session online?",
          answer:
            "Yes. Choose “Online” when you pick a time, then video or audio only. When it’s time for your session, log in and join from “My profile”.",
        },
      ]
    : []),
  ...(BOOKING_OPEN
    ? [
        {
          question: "Can I change or cancel my session?",
          answer:
            "Yes. Open the session in “My profile”. It shows until when you can change or cancel it yourself. After that, call the clinic.",
        },
        {
          question: "Can I see a different therapist next time?",
          answer: "Yes. You choose the therapist each time you book.",
        },
      ]
    : []),
  {
    question: "What does a session cost?",
    answer: BOOKING_OPEN
      ? "When you book on this website, you see the fee before you pay. If you’d like to ask first, contact the clinic."
      : "Ask the clinic for current fees, the session length and the available appointment formats before choosing a time.",
    action: { kind: "contact", label: "Ask about fees" },
  },
  {
    question: "What do I need to share when booking?",
    answer: BOOKING_OPEN
      ? "Your name, mobile number and email, and the topic closest to what you need help with. You can save personal details for your session and ask your therapist how confidentiality works."
      : "Your preferred day and time are enough to start the conversation. You can save personal details for your appointment and ask your therapist how confidentiality works.",
    sketch: "cancellation",
  },
];

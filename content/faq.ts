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
    question: "What happens in my first session?",
    answer:
      "It’s a chance to get to know your therapist and talk about what brings you here, at your own pace. They may ask questions to understand your experiences, talk about your goals and explain how therapy works. The first session doesn’t have to solve everything. It’s a place to begin.",
  },
  {
    question: "What if I don’t know what to say?",
    answer:
      "You don’t need a prepared explanation. Start with whatever has been on your mind, even if it feels unclear. Your therapist will guide the conversation with questions and give you time.",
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
      ]
    : []),
  {
    question: "What if I don’t feel comfortable with my therapist?",
    answer:
      "Feeling comfortable matters, and it can take a little time. If another professional may suit you better, you can ask the clinic for a change, subject to who is available and suitable.",
    action: { kind: "contact", label: "Contact the clinic" },
  },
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

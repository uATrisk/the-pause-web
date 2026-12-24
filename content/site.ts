export type Confirmable<T> =
  | { status: "confirmed"; value: T }
  | { status: "unconfirmed" };

export const unconfirmed = { status: "unconfirmed" } as const;

export function confirmed<T>(value: T): Confirmable<T> {
  return { status: "confirmed", value };
}

export interface SiteService {
  slug: string;
  name: string;
  description: string;
  place: string;
  sessionMinutes: Confirmable<number>;
  feeClinicPaise: Confirmable<number>;
  artwork: {
    src: string;
    srcSet: string;
    sizes: string;
    width: number;
    height: number;
    alt: string;
    frame: "mind" | "sun";
    mirrored?: boolean;
  };
}

export interface SiteTeamMember {
  slug: string;
  name: string;
  title: Confirmable<string>;
  photoUrl: Confirmable<string>;
  qualifications: Confirmable<string>;
  registration: Confirmable<string>;
  bio: Confirmable<string>;
  languages: Confirmable<string[]>;
  topicSlugs: Confirmable<string[]>;
  serviceSlugs: Confirmable<string[]>;
  eveningAvailability: Confirmable<string>;
  feeClinicPaise: Confirmable<number>;
  paperColour: string;
}

export interface ClinicContact {
  phoneDisplay: string;
  phoneHref: string;
  whatsappNumber: string;
  streetAddress: Confirmable<string>;
  eveningHours: Confirmable<string>;
}

export interface ClinicPolicies {
  paymentMethods: Confirmable<string>;
  cancellationRule: Confirmable<string>;
}

export interface SiteContent {
  clinic: ClinicContact;
  services: SiteService[];
  team: SiteTeamMember[];
  policies: ClinicPolicies;
}

export const CLINIC_PHONE_DISPLAY = "+91 95603 33537";
export const CLINIC_PHONE_HREF = "tel:+919560333537";
export const CLINIC_WHATSAPP_NUMBER = "919560333537";
const street = "Flat no. 26, Rehayashi Apartment, Pocket 7, Sector 12 Dwarka";
export const CLINIC_STREET_ADDRESS = `${street}, New Delhi, Delhi 110078`;
export const CLINIC_ADDRESS_PARTS = {
  street,
  city: "New Delhi",
  state: "Delhi",
  postcode: "110078",
  full: CLINIC_STREET_ADDRESS,
};
export const CLINIC_MAPS_HREF = "https://maps.app.goo.gl/BBUp2wv6ypBtrQiw9";

// Read here directly, because scripts/check-content.mjs loads this file on its own.
export const ONLINE_OPEN = process.env.NEXT_PUBLIC_ONLINE_OPEN === "true";

const SESSION_PLACE = ONLINE_OPEN
  ? "At our clinic in Dwarka or online"
  : "At our clinic in Dwarka, Delhi";

export const WHATSAPP_BOOK_DRAFT =
  "Hello The Pause, I’d like to book a session. Could you share available times and fees?";
export const WHATSAPP_CONTACT_DRAFT =
  "Hello The Pause, I have a question about your clinic.";

export const siteContent: SiteContent = {
  clinic: {
    phoneDisplay: CLINIC_PHONE_DISPLAY,
    phoneHref: CLINIC_PHONE_HREF,
    whatsappNumber: CLINIC_WHATSAPP_NUMBER,
    streetAddress: confirmed(CLINIC_STREET_ADDRESS),
    eveningHours: unconfirmed,
  },
  services: [
    {
      slug: "adult-therapy",
      name: "Adult therapy",
      description:
        "Talk about stress, low mood, relationships or a change in your life. You don’t need to have it worked out before you come.",
      place: SESSION_PLACE,
      sessionMinutes: unconfirmed,
      feeClinicPaise: unconfirmed,
      artwork: {
        src: "/home/mind.webp",
        srcSet:
          "/home/mind-480.webp 480w, /home/mind-640.webp 640w, /home/mind.webp 790w",
        sizes: "(max-width: 760px) 52vw, 340px",
        width: 790,
        height: 987,
        alt: "Orange flowers growing from a cobalt blue silhouette",
        frame: "mind",
        mirrored: true,
      },
    },
    {
      slug: "work-stress",
      name: "Work stress",
      description:
        "For when work follows you home. Talk about pressure, burnout, conflict or finding it hard to switch off.",
      place: SESSION_PLACE,
      sessionMinutes: unconfirmed,
      feeClinicPaise: unconfirmed,
      artwork: {
        src: "/home/sun.webp",
        srcSet: "/home/sun-480.webp 480w, /home/sun.webp 700w",
        sizes: "(max-width: 760px) 84vw, 400px",
        width: 700,
        height: 525,
        alt: "An orange sun rising above blue waves",
        frame: "sun",
      },
    },
  ],
  team: [
    {
      slug: "therapist-1",
      name: "Therapist 1",
      title: unconfirmed,
      photoUrl: unconfirmed,
      qualifications: unconfirmed,
      registration: unconfirmed,
      bio: unconfirmed,
      languages: unconfirmed,
      topicSlugs: unconfirmed,
      serviceSlugs: unconfirmed,
      eveningAvailability: unconfirmed,
      feeClinicPaise: unconfirmed,
      paperColour: "#c9e1f5",
    },
    {
      slug: "therapist-2",
      name: "Therapist 2",
      title: unconfirmed,
      photoUrl: unconfirmed,
      qualifications: unconfirmed,
      registration: unconfirmed,
      bio: unconfirmed,
      languages: unconfirmed,
      topicSlugs: unconfirmed,
      serviceSlugs: unconfirmed,
      eveningAvailability: unconfirmed,
      feeClinicPaise: unconfirmed,
      paperColour: "#fff0a5",
    },
    {
      slug: "therapist-3",
      name: "Therapist 3",
      title: unconfirmed,
      photoUrl: unconfirmed,
      qualifications: unconfirmed,
      registration: unconfirmed,
      bio: unconfirmed,
      languages: unconfirmed,
      topicSlugs: unconfirmed,
      serviceSlugs: unconfirmed,
      eveningAvailability: unconfirmed,
      feeClinicPaise: unconfirmed,
      paperColour: "#ff90be",
    },
  ],
  policies: {
    paymentMethods: unconfirmed,
    cancellationRule: unconfirmed,
  },
};

export const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatPaiseAsINR(paise: number): string {
  return inrFormatter.format(paise / 100);
}

export function formatSessionMinutes(minutes: number): string {
  return `${minutes} minutes`;
}

export function getWhatsAppHref(message: string): string {
  return `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

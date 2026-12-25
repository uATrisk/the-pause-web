import type { Metadata } from "next";
import { faqs } from "@/content/faq";
import {
  formatSessionMinutes,
  formatTherapistFees,
  ONLINE_OPEN,
  siteContent,
  type Range,
  type SiteContent,
} from "@/content/site";

export const SITE_NAME = "The Pause";
export const CLINIC_TAGLINE = "Center for Mental Health & Psychological Care";

/** Where the site runs, for full addresses in links, shares and the sitemap. */
export const SITE_URL = (
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/+$/, "");

const WHERE = ONLINE_OPEN
  ? "in Sector 12 Dwarka, New Delhi, or online"
  : "in Sector 12 Dwarka, New Delhi";

/** Every page that search engines may show, once SITE_INDEXABLE is "true". */
export const PUBLIC_PAGES = {
  home: {
    path: "/",
    name: "Home",
    title: "A space to feel heard · The Pause, therapy in Dwarka",
    description: `One-to-one therapy for adults ${WHERE}. Talk about stress, anxiety, low mood or relationships. Book a session, call or message us.`,
  },
  services: {
    path: "/services",
    name: "Services",
    title: "Bring what’s on your mind · Therapy at The Pause, Dwarka",
    description: `Adult therapy and help with work stress, one to one with a therapist ${WHERE}. See what each session is for and how to book.`,
  },
  team: {
    path: "/team",
    name: "Our team",
    title: "Who you’ll talk to · Therapists at The Pause, Dwarka",
    description:
      "Read about each therapist at The Pause in Dwarka, New Delhi, and choose the person you’d like to see.",
  },
  fees: {
    path: "/fees",
    name: "Fees",
    title: "The fee first, then the talking · The Pause, Dwarka",
    description:
      "See what a therapy session costs at The Pause in Dwarka, New Delhi, before you choose a time.",
  },
} as const;

export type PublicPage = keyof typeof PUBLIC_PAGES;

const SHARE_IMAGE = {
  url: "/brand/share.jpg",
  width: 1200,
  height: 630,
  alt: "The Pause. A space to feel heard. Therapy in Dwarka, Delhi.",
};

export function pageMetadata(page: PublicPage): Metadata {
  const { path, title, description } = PUBLIC_PAGES[page];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      url: path,
      title,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}

type Json = Record<string, unknown>;

const absolute = (path: string) => `${SITE_URL}${path}`;
const CLINIC_ID = absolute("/#clinic");

/**
 * What search engines and AI tools read about the clinic.
 * Only confirmed facts go in. An unconfirmed one is left out, never guessed.
 */
export function clinicData(content: SiteContent = siteContent): Json {
  const fees = content.services.flatMap((s) =>
    s.feePaise.status === "confirmed" ? [s.feePaise.value.from / 100, s.feePaise.value.to / 100] : []
  );
  const low = Math.min(...fees);
  const high = Math.max(...fees);
  return {
    "@type": "MedicalBusiness",
    "@id": CLINIC_ID,
    name: SITE_NAME,
    description: `${CLINIC_TAGLINE}. One-to-one therapy for adults ${WHERE}.`,
    url: absolute("/"),
    logo: absolute("/apple-icon.png"),
    image: [absolute("/home/room.webp"), absolute("/home/sign.webp")],
    telephone: content.clinic.phoneHref.replace("tel:", ""),
    address: {
      "@type": "PostalAddress",
      streetAddress: content.clinic.address.street,
      addressLocality: content.clinic.address.city,
      addressRegion: content.clinic.address.state,
      postalCode: content.clinic.address.postcode,
      addressCountry: "IN",
    },
    hasMap: content.clinic.mapsHref,
    ...(fees.length > 0 && {
      priceRange: low === high ? `₹${low}` : `₹${low}-₹${high}`,
    }),
  };
}

function offer({ from, to }: Range): Json {
  return {
    ...(from === to
      ? { "@type": "Offer", price: from / 100 }
      : { "@type": "AggregateOffer", lowPrice: from / 100, highPrice: to / 100 }),
    priceCurrency: "INR",
  };
}

function servicesData(content: SiteContent): Json[] {
  return content.services.map((service) => ({
    "@type": "Service",
    "@id": absolute(`/services#${service.slug}`),
    name: service.name,
    description: service.description,
    provider: { "@id": CLINIC_ID },
    ...(service.feePaise.status === "confirmed" && { offers: offer(service.feePaise.value) }),
  }));
}

/** A real therapist, once their job title and qualifications are confirmed. */
function teamData(content: SiteContent): Json[] {
  return content.team.flatMap((member) =>
    !member.isTest && member.title.status === "confirmed" && member.qualifications.status === "confirmed"
      ? [
          {
            "@type": "Person",
            name: member.name,
            jobTitle: member.title.value,
            hasCredential: member.qualifications.value,
            worksFor: { "@id": CLINIC_ID },
            ...(member.languages.status === "confirmed" && {
              knowsLanguage: member.languages.value,
            }),
          },
        ]
      : []
  );
}

export function pageData(page: PublicPage, content: SiteContent = siteContent): Json {
  const { path, name, title, description } = PUBLIC_PAGES[page];
  const parts: Json[] = [
    clinicData(content),
    {
      "@type": "WebSite",
      "@id": absolute("/#website"),
      url: absolute("/"),
      name: SITE_NAME,
      inLanguage: "en-IN",
      publisher: { "@id": CLINIC_ID },
    },
    {
      "@type": "WebPage",
      "@id": absolute(path),
      url: absolute(path),
      name: title,
      description,
      inLanguage: "en-IN",
      isPartOf: { "@id": absolute("/#website") },
      about: { "@id": CLINIC_ID },
    },
  ];
  if (page === "home") {
    parts.push({
      "@type": "FAQPage",
      "@id": absolute("/#faq"),
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  } else {
    parts.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absolute("/") },
        { "@type": "ListItem", position: 2, name, item: absolute(path) },
      ],
    });
  }
  if (page === "services" || page === "fees") parts.push(...servicesData(content));
  if (page === "team") parts.push(...teamData(content));
  return { "@context": "https://schema.org", "@graph": parts };
}

function therapistLines(content: SiteContent): string[] {
  const lines = content.team.flatMap((m) =>
    !m.isTest && m.title.status === "confirmed" && m.qualifications.status === "confirmed"
      ? [
          `- ${m.name}: ${m.title.value}. ${m.qualifications.value}.` +
            (m.languages.status === "confirmed" ? ` Speaks ${m.languages.value.join(", ")}.` : "") +
            (m.sessionMinutes.status === "confirmed" ? ` Sessions of ${formatSessionMinutes(m.sessionMinutes.value)}.` : "") +
            (m.fees.status === "confirmed" ? ` Fee: ${formatTherapistFees(m.fees.value)}.` : ""),
        ]
      : []
  );
  return lines.length > 0 ? ["", "## Therapists", "", ...lines] : [];
}

/** A short plain-text summary for AI tools that look for /llms.txt. */
export function llmsText(content: SiteContent = siteContent): string {
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${CLINIC_TAGLINE}. One-to-one therapy for adults ${WHERE}.`,
    "",
    `- Address: ${content.clinic.streetAddress}`,
    `- Map: ${content.clinic.mapsHref}`,
    `- Phone and WhatsApp: ${content.clinic.phoneDisplay}`,
    ...(content.clinic.eveningHours.status === "confirmed"
      ? [`- Opening hours: ${content.clinic.eveningHours.value}`]
      : []),
    "- The Pause is not an emergency service. In danger in India, call 112. For free mental health support at any hour, call Tele MANAS on 14416.",
    "",
    "## Services",
    "",
    ...content.services.map((s) => `- ${s.name}: ${s.description} ${s.place}.`),
    ...therapistLines(content),
    "",
    "## Pages",
    "",
    ...Object.values(PUBLIC_PAGES).map((p) => `- [${p.name}](${absolute(p.path)}): ${p.description}`),
    "",
    "## Common questions",
    "",
    ...faqs.flatMap((faq) => [`### ${faq.question}`, "", faq.answer, ""]),
  ].join("\n");
}

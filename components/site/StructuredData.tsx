import { pageData, type PublicPage } from "@/lib/seo";

/** Facts about the clinic and this page, in the form search engines and AI tools read. */
export function StructuredData({ page }: { page: PublicPage }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(pageData(page)).replace(/</g, "\\u003c"),
      }}
    />
  );
}

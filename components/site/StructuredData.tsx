import { pageData, type PublicPage } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";

/** Facts about the clinic and this page, in the form search engines and AI tools read. */
export async function StructuredData({ page }: { page: PublicPage }) {
  const content = await getSiteContent();
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(pageData(page, content)).replace(/</g, "\\u003c"),
      }}
    />
  );
}

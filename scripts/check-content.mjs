import { siteContent } from "../content/site.ts";

/**
 * Recursively collects every path inside `value` that is marked unconfirmed.
 * @param {unknown} value
 * @param {string} currentPath
 * @param {string[]} results
 */
function findUnconfirmed(value, currentPath, results) {
  if (value === null || typeof value !== "object") return;

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const label =
        item &&
        typeof item === "object" &&
        "name" in item &&
        typeof item.name === "string"
          ? `${currentPath}[${item.name}]`
          : `${currentPath}[${index}]`;
      findUnconfirmed(item, label, results);
    });
    return;
  }

  if ("status" in value && value.status === "unconfirmed") {
    results.push(currentPath);
    return;
  }

  for (const [key, entry] of Object.entries(value)) {
    const nextPath = currentPath ? `${currentPath}.${key}` : key;
    findUnconfirmed(entry, nextPath, results);
  }
}

const unconfirmedItems = [];
findUnconfirmed(siteContent, "", unconfirmedItems);

const enforceIndexable = process.argv.includes("--if-indexable");
const isIndexable = process.env.SITE_INDEXABLE === "true";

if (unconfirmedItems.length > 0) {
  console.log(`Unconfirmed facts (${unconfirmedItems.length}):`);
  for (const item of unconfirmedItems) {
    console.log(`  - ${item}`);
  }

  if (enforceIndexable && isIndexable) {
    console.error(
      "\nERROR: SITE_INDEXABLE=true is not allowed while placeholder/unconfirmed facts exist in content/site.ts."
    );
    process.exit(1);
  }
} else {
  console.log("All facts in content/site.ts are confirmed.");
}

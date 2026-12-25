import "server-only";
import { revalidatePath } from "next/cache";

/** The public pages are built ahead, so they are made again after each change to a therapist or to the clinic itself. */
export function refreshPublicPages() {
  for (const path of ["/", "/services", "/team", "/fees", "/llms.txt"]) revalidatePath(path);
}

import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { Empty } from "@/components/app/Empty";
import { narrow, outlineButton } from "@/components/app/styles";

export default function NotFound() {
  return (
    <AppShell role={null}>
      <div className={`${narrow} py-6`}>
        <Empty sketch="door" title="Not found">
          <p>We could not find that session.</p>
          <Link href="/account" prefetch={false} className={`${outlineButton} mt-5`}>My sessions</Link>
        </Empty>
      </div>
    </AppShell>
  );
}

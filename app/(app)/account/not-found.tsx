import { Empty } from "@/components/app/Empty";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, outlineButton } from "@/components/app/styles";

export default function NotFound() {
  return (
    <div className={`${narrow} py-6`}>
      <Empty sketch="door" title="Not found">
        <p>We could not find that session.</p>
        <PendingLink href="/account" className={`${outlineButton} relative mt-5`}>My sessions</PendingLink>
      </Empty>
    </div>
  );
}

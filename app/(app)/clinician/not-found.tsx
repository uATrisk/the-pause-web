import { Empty } from "@/components/app/Empty";
import { PendingLink } from "@/components/app/PendingLink";
import { outlineButton } from "@/components/app/styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[42.5rem] px-5 py-10">
      <Empty sketch="door" title="Not found">
        <p>We could not find this session. It may have been cancelled or moved.</p>
        <PendingLink href="/clinician" className={`${outlineButton} relative mt-5`}>Back to my schedule</PendingLink>
      </Empty>
    </div>
  );
}

import { Ink } from "./Ink";

/** A therapist's photo, always the same shape. Without one, the chair that waits for them. */
export function Portrait({ photoUrl, className }: { photoUrl: string | null; className: string }) {
  if (!photoUrl) {
    return (
      <span className={`app-yellow grid aspect-4/5 shrink-0 place-items-center rounded-xl ${className}`}>
        <Ink name="chair" className="w-3/4" />
      </span>
    );
  }
  return (
    // The photo is already small when it is saved.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photoUrl} alt="" width={640} height={800} loading="lazy" decoding="async" className={`aspect-4/5 h-auto shrink-0 rounded-xl bg-[#c9e1f5] object-cover ${className}`} />
  );
}

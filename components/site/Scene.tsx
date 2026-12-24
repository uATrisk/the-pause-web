/** The paintings, in public/home as <name>.webp, <name>-1280.webp and <name>-phone.webp (a crop of its own). */
const SCENES = {
  rest: { width: 1983, height: 793, phone: [760, 646] },
  walk: { width: 1983, height: 793, phone: [760, 702] },
  boat: { width: 1983, height: 793, phone: [760, 648] },
  poppies: { width: 1920, height: 698, phone: [780, 541] },
} as const;

/** A painting as wide as the page, inside a `.sp-scene` section. `first` is for the top of a page. */
export function Scene({ name, first = false }: { name: keyof typeof SCENES; first?: boolean }) {
  const { width, height, phone } = SCENES[name];
  return (
    <picture>
      <source media="(max-width: 760px)" srcSet={`/home/${name}-phone.webp`} width={phone[0]} height={phone[1]} />
      <img
        src={`/home/${name}.webp`} srcSet={`/home/${name}-1280.webp 1280w, /home/${name}.webp ${width}w`} sizes="100vw"
        width={width} height={height} alt="" decoding="async" loading={first ? undefined : "lazy"} fetchPriority={first ? "high" : undefined}
      />
    </picture>
  );
}

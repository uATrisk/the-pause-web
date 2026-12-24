/**
 * Ink drawings in the style of the two people talking on the homepage: black lines, white inside,
 * blue or orange in one or two places. The rest was drawn to match.
 */
const DRAWINGS = {
  chair: ["chair.svg", 200, 200],
  clock: ["clock.svg", 200, 200],
  lock: ["lock.svg", 200, 200],
  notebook: ["notebook.svg", 200, 200],
  door: ["door.svg", 200, 200],
  umbrella: ["umbrella.svg", 200, 200],
  receipt: ["receipt.svg", 200, 200],
  video: ["video.svg", 200, 200],
  audio: ["audio.svg", 200, 200],
  papers: ["papers.svg", 200, 200],
  /* Drooping, only for the topic "Burnout". Good moments get the open one. */
  flower: ["flower.svg", 200, 200],
  "flower-open": ["flower-open.svg", 200, 200],
  tangle: ["tangle.svg", 200, 200],
  cloud: ["cloud.svg", 200, 200],
  moon: ["moon.svg", 200, 200],
  unsure: ["unsure.svg", 200, 200],
  /* The person with a tangled thought, from the homepage drawing. */
  talker: ["talker.webp", 440, 586],
  /* Whole scenes. To add one: put the picture in public/ink, then its name and size here. */
  sofa: ["sofa.webp", 960, 498],
  walking: ["walking.webp", 420, 684],
  window: ["window.webp", 560, 682],
  choosing: ["choosing.webp", 860, 721],
  writing: ["writing.webp", 560, 708],
  relief: ["relief.webp", 760, 777],
  breathing: ["breathing.webp", 560, 704],
  "two-chairs": ["two-chairs.webp", 860, 388],
} satisfies Record<string, [file: string, width: number, height: number]>;

export type InkName = keyof typeof DRAWINGS;

/** Gets a drawing ready before the screen that shows it. */
export function fetchInk(name: InkName) {
  new Image().src = `/ink/${DRAWINGS[name][0]}`;
}

/** Always beside words that say the same, so it has no text of its own. */
export function Ink({ name, className }: { name: InkName; className: string }) {
  const [file, width, height] = DRAWINGS[name];
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/ink/${file}`} alt="" width={width} height={height} loading="lazy" decoding="async" className={`shrink-0 object-contain ${className}`} />;
}

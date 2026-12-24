import { PREVIEWS } from "./previews";

/** Phones have crops of their own. The same line as in site.css and pages.css. */
export const PHONE = "(max-width: 760px)";

/** The paintings, in public/home as <name>.webp, <name>-1280.webp and <name>-phone.webp. */
export const SCENES = {
  rest: { width: 1983, height: 793, phone: [760, 646] },
  walk: { width: 1983, height: 793, phone: [760, 702] },
  boat: { width: 1983, height: 793, phone: [760, 648] },
  poppies: { width: 1920, height: 698, phone: [780, 541] },
} as const;
export type SceneName = keyof typeof SCENES;

export const sceneSet = (name: SceneName) => ({
  src: `/home/${name}.webp`, srcSet: `/home/${name}-1280.webp 1280w, /home/${name}.webp ${SCENES[name].width}w`, sizes: "100vw",
});

/** The prints on the homepage's wall. */
export const PRINTS = {
  mind: {
    src: "/home/mind.webp", srcSet: "/home/mind-480.webp 480w, /home/mind-640.webp 640w, /home/mind.webp 790w",
    sizes: `${PHONE} 38vw, 22vw`, width: 790, height: 987,
  },
  lake: {
    src: "/home/lake.webp", srcSet: "/home/lake-640.webp 640w, /home/lake-960.webp 960w, /home/lake-1280.webp 1280w, /home/lake.webp 1860w",
    sizes: `${PHONE} 69vw, 40vw`, width: 1860, height: 846,
  },
  sun: { src: "/home/sun.webp", srcSet: "/home/sun-480.webp 480w, /home/sun.webp 700w", sizes: `${PHONE} 37vw, 21vw`, width: 700, height: 525 },
};

export interface Picture { src: string; srcSet?: string; sizes?: string }

/** What stands at the top of the main pages, the ones that are looked at most first. */
export function topPictures(phone: boolean): Picture[] {
  const scene = (name: SceneName): Picture => (phone ? { src: `/home/${name}-phone.webp` } : sceneSet(name));
  const end = phone ? "-phone.webp" : ".webp";
  return [
    scene("rest"), scene("walk"), scene("poppies"),
    { src: `/home/heard-brush${end}` }, { src: `/home/wall${end}` }, PRINTS.lake, PRINTS.mind, PRINTS.sun,
  ];
}

/** A soft copy of a picture as a CSS image: 40 pixels wide, blurred, a few hundred bytes. It stands there until the picture arrives. */
export function preview(name: keyof typeof PREVIEWS): string {
  const { ratio, data } = PREVIEWS[name];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 ${Math.round(400 / ratio)}'><filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='9'/><feComponentTransfer><feFuncA type='discrete' tableValues='1 1'/></feComponentTransfer></filter><image width='100%' height='100%' preserveAspectRatio='none' filter='url(#b)' href='data:image/webp;base64,${data}'/></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/[%#<>]/g, encodeURIComponent)}")`;
}

import { useEffect } from "react";
import { PHONE, topPictures, type Picture } from "@/components/site/pictures";

/** Holding on to them keeps them ready to show, so a page opens together with its painting. */
const kept: HTMLImageElement[] = [];
let started = false;

function load({ src, srcSet, sizes }: Picture) {
  return new Promise<void>((done) => {
    const image = new Image();
    image.fetchPriority = "low";
    image.onload = image.onerror = () => done();
    // The browser picks the size for this screen, the same one that the page will ask for.
    if (sizes) image.sizes = sizes;
    if (srcSet) image.srcset = srcSet;
    image.src = src;
    kept.push(image);
  });
}

/** Once this page is done, quietly fetches the paintings at the top of the other main pages, one at a time. */
export function usePicturesAhead(settled: boolean) {
  useEffect(() => {
    if (!settled || started) return;
    started = true;
    void (async () => {
      for (const picture of topPictures(window.matchMedia(PHONE).matches)) await load(picture);
    })();
  }, [settled]);
}

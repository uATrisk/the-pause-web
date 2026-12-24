import type { CSSProperties } from "react";
import { PHONE, preview, SCENES, sceneSet, type SceneName } from "./pictures";

/**
 * A painting as wide as the page, inside a `.sp-scene` section. `first` is for the top of a page: until the painting
 * arrives a soft copy stands in its place, and one that is already here is shown together with the words.
 */
export function Scene({ name, first = false }: { name: Exclude<SceneName, "boat">; first: true } | { name: SceneName; first?: false }) {
  const { width, height, phone } = SCENES[name];
  const soft = first && name !== "boat"
    ? ({ "--preview": preview(name), "--preview-phone": preview(`${name}-phone`) } as CSSProperties)
    : undefined;
  return (
    <picture>
      <source media={PHONE} srcSet={`/home/${name}-phone.webp`} width={phone[0]} height={phone[1]} />
      <img
        {...sceneSet(name)} width={width} height={height} alt="" className={soft && "soft"} style={soft}
        decoding={first ? "sync" : "async"} loading={first ? undefined : "lazy"} fetchPriority={first ? "high" : undefined}
      />
    </picture>
  );
}

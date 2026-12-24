/**
 * The first page of a visit opens with a glimpse of the name, on the paper of the site: about half a second in all.
 * The page is laid out behind it meanwhile, so it waits only for the letters, and never for a picture.
 * It runs before anything is painted and needs nothing else to load, so it can always take itself away.
 * It is not shown again in the same tab, nor to people who asked their device for less motion,
 * nor by an installed app on Android, which has an opening of its own.
 */
const SCRIPT = `(function () {
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || sessionStorage.getItem("opened")) return;
    if (matchMedia("(display-mode: standalone)").matches && !("standalone" in navigator)) return;
    sessionStorage.setItem("opened", "1");
  } catch (e) { return; }
  var box = document.createElement("div");
  box.className = "opening";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = '<img src="/brand/logo-colour.svg" alt="" width="1010" height="204">';
  document.documentElement.appendChild(box);
  var wait = function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
  var letters = new Promise(function (done) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", done); else done();
  }).then(function () { return document.fonts && document.fonts.ready; });
  // Counted from when it can be seen, which is later on a slow phone.
  var seen = new Promise(requestAnimationFrame);
  Promise.race([Promise.all([letters, seen.then(function () { return wait(320); })]), seen.then(function () { return wait(480); })]).then(function () {
    box.classList.add("opening-away");
    setTimeout(function () { box.remove(); }, 200);
  });
})();`;

export function Opening() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}

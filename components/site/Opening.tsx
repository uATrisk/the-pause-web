/** A tangled thread that loosens, like the one between the two people on the homepage. */
const THREAD =
  "M4 58Q18 60 24 56Q30 52 36 51Q42 49 39 43Q36 36 42 32Q49 29 55 31Q60 33 65 38Q69 42 66 49Q62 57 53 56Q44 55 38 50Q32 46 30 37Q28 29 36 22Q45 16 55 19Q65 22 71 29Q78 35 77 45Q77 56 67 59Q57 63 48 59Q40 56 34 49Q28 42 32 33Q36 25 44 25Q52 25 57 29Q63 33 65 40Q67 47 60 50Q54 54 48 50Q43 45 41 40Q39 35 43 29Q47 22 56 24Q64 26 67 33Q70 40 69 48Q69 56 60 61Q51 66 42 60Q33 54 30 46Q28 38 31 28Q34 19 45 17Q56 14 63 21Q70 28 72 36Q74 44 69 52Q64 60 55 59Q46 57 43 51Q40 45 40 38Q40 32 46 28Q53 24 58 30Q63 35 62 40Q61 46 56 51Q52 56 44 54Q36 52 36 44Q35 35 40 29Q44 23 53 20Q61 17 69 24Q77 31 75 40Q73 49 67 56Q61 63 50 64Q38 64 33 56Q28 47 30 39Q33 31 40 25Q47 18 56 21Q66 23 67 31Q68 38 65 44Q62 49 55 52Q47 55 43 50Q38 44 41 39Q45 33 50 30Q55 27 63 30Q70 32 69 40Q68 49 61 52Q54 56 45 57Q37 57 56 58Q76 58 87 55Q98 52 109 47Q120 42 133 44Q146 46 159 51Q172 56 185 57Q198 58 211 52Q224 46 230 36Q236 26 229 18Q222 10 211 12Q200 14 195 24Q190 34 195 44Q200 54 208 60L216 66";

/**
 * The first page of a visit opens with the thread and the name, on the paper of the site.
 * It runs before anything is painted and needs nothing else to load, so it can always take itself away:
 * as soon as the fonts and the first pictures are there, and after 1.6 seconds whatever happens.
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
  box.innerHTML = '<svg viewBox="0 0 240 80"><path pathLength="1" d="${THREAD}"/></svg><img src="/brand/logo-colour.svg" alt="" width="1010" height="204">';
  document.documentElement.appendChild(box);
  var wait = function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
  var ready = new Promise(function (done) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", done); else done();
  }).then(function () {
    var first = [].slice.call(document.images).filter(function (i) { return i.loading !== "lazy" && !i.complete; });
    return Promise.all([document.fonts && document.fonts.ready].concat(first.map(function (i) {
      return new Promise(function (done) { i.addEventListener("load", done); i.addEventListener("error", done); });
    })));
  });
  Promise.race([Promise.all([ready, wait(800)]), wait(1600)]).then(function () {
    box.classList.add("opening-away");
    document.dispatchEvent(new Event("opening-away"));
    setTimeout(function () { box.remove(); }, 300);
  });
})();`;

export function Opening() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}

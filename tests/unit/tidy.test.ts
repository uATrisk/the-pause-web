import { describe, expect, it } from "vitest";
import { tidyLanguages, tidyLines, tidyList, tidyName, tidyNumber, tidyTitle } from "@/lib/tidy";

describe("typed answers are written one way", () => {
  it("gives languages one spelling and one order, each once", () => {
    expect(tidyLanguages(["english,hindi"])).toEqual(["English", "Hindi"]);
    expect(tidyLanguages(["HINDI / Eng", "hindi"])).toEqual(["English", "Hindi"]);
    expect(tidyLanguages(["Tamil and english & oriya; panjabi."])).toEqual(["English", "Punjabi", "Tamil", "Odia"]);
    expect(tidyLanguages(["english hindi"])).toEqual(["English", "Hindi"]);
    expect(tidyLanguages(["indian sign language"])).toEqual(["Indian Sign Language"]);
    expect(tidyLanguages([" ", ",", "-", "12"])).toEqual([]);
  });

  it("keeps a language that is not on the list, after the others", () => {
    expect(tidyLanguages(["french", "Hindi", "FRENCH", "Swiss German"])).toEqual(["Hindi", "French", "Swiss German"]);
  });

  it("adds capitals to a name only when none were chosen", () => {
    expect(tidyName("  ansh   tomar ")).toBe("Ansh Tomar");
    expect(tidyName("ANSH TOMAR")).toBe("Ansh Tomar");
    expect(tidyName("dr. anita d’souza-rao,")).toBe("Dr. Anita D’Souza-Rao");
    expect(tidyName("Ravi de Souza")).toBe("Ravi de Souza");
    expect(tidyName("A K")).toBe("A K");
    expect(tidyName("आशा शर्मा")).toBe("आशा शर्मा");
  });

  it("never changes a letter or a number of a qualification", () => {
    expect(tidyList(" MA  Psychology ,M.Phil,, RCI licensed, ")).toBe("MA Psychology, M.Phil, RCI licensed");
    expect(tidyList("phd (AIIMS), 1,200 hours")).toBe("phd (AIIMS), 1,200 hours");
    expect(tidyTitle("clinical psychologist")).toBe("Clinical psychologist");
    expect(tidyTitle("RCI psychologist")).toBe("RCI psychologist");
  });

  it("keeps the lines of a text and drops the empty space", () => {
    expect(tidyLines("  One.  \r\n\n\n\n Two  words. ")).toBe("One.\n\nTwo words.");
  });

  it("reads a fee or a length the way people type it", () => {
    for (const typed of ["1500", "₹1,500", "Rs. 1500/-", "rs 1500", "INR 1500"]) expect(tidyNumber(typed)).toBe(1500);
    expect(tidyNumber("50 min")).toBe(50);
    expect(tidyNumber("50 minutes")).toBe(50);
    for (const typed of ["", "abc", "-5", "12-15", "1e5"]) expect(tidyNumber(typed)).toBeNaN();
  });

  it("changes nothing the second time", () => {
    for (const name of ["ansh tomar", "ANSH TOMAR", "d'souza"]) expect(tidyName(tidyName(name))).toBe(tidyName(name));
    const list = tidyLanguages(["english,hindi", "mizo"]);
    expect(tidyLanguages(list)).toEqual(list);
  });
});

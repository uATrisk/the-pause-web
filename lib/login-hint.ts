/** The name is older than its use. Only whether it is there counts. */
const KEY = "pause-area";

/**
 * A note in this browser that someone is logged in, so the public pages can show the profile icon at once
 * instead of "Log in". It says nothing about the person and opens nothing. The header then asks the server,
 * which is right when the note is not: see useAccount.
 */
export function rememberLogin(loggedIn: boolean) {
  document.documentElement.toggleAttribute("data-member", loggedIn);
  try {
    if (loggedIn) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be switched off. The icon then waits for the server's answer.
  }
}

/** Runs before the page is painted, so "Log in" never flashes past someone who is logged in. */
export const LOGIN_HINT_SCRIPT = `try{localStorage.getItem("${KEY}")&&document.documentElement.setAttribute("data-member","")}catch(e){}`;

/** Another tab logged in or out. */
export const isLoginChange = (event: StorageEvent) => event.key === KEY || event.key === null;

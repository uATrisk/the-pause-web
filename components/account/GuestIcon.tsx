import { ProfileFace } from "./ProfileFace";
import "./account-menu.css";

/** Before login, the same icon in the same place, so the top of every phone page is alike. Shown by phone.css. */
export function GuestIcon() {
  return <a className="account-button account-guest" href="/login" aria-label="Log in"><ProfileFace /></a>;
}

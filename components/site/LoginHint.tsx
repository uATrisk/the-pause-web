import { LOGIN_HINT_SCRIPT } from "@/lib/login-hint";

/** Must stand before the header. */
export function LoginHint() {
  return <script dangerouslySetInnerHTML={{ __html: LOGIN_HINT_SCRIPT }} />;
}

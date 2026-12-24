import type { UserRole } from "./contracts";

const KEY = "pause-area";
const LABEL: Record<UserRole, string> = { patient: "My profile", clinician: "My schedule", coordinator: "Admin" };

/**
 * A note in this browser that says which menu label to show on the public pages. It holds no name
 * and opens nothing: the link goes through /login, which checks the real login on the server.
 */
export function rememberLogin(role: UserRole | null) {
  try {
    if (role) localStorage.setItem(KEY, role);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be switched off. The menu then keeps saying "Log in", which still works.
  }
}

export function loginLabel(): string {
  try {
    return LABEL[localStorage.getItem(KEY) as UserRole] ?? "Log in";
  } catch {
    return "Log in";
  }
}

export function watchLogin(changed: () => void) {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

/**
 * Neon's address asks for `sslmode=require`. Today `pg` already checks the certificate fully for
 * that word, but warns that a later version will not. Naming the full check keeps it, and stops the warning.
 */
export function secureAddress(address: string) {
  if (/[?&]uselibpqcompat=true\b/.test(address)) return address;
  return address.replace(/([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/, "$1verify-full");
}

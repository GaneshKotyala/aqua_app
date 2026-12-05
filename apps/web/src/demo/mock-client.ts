import "server-only";
import { createDemoClient as createCore } from "./demo-core";

export { DEMO_PASSWORD, DEMO_USERS } from "./demo-core";

const DEMO_COOKIE = "ao_demo_uid";
type CookieStore = { get(name: string): { value: string } | undefined; set(name: string, value: string, opts?: object): unknown; delete(name: string): unknown };

/** Server-side demo client: the signed-in demo user is kept in an httpOnly cookie. */
export function createDemoClient(cookies: CookieStore | null) {
  return createCore(cookies ? {
    get: () => cookies.get(DEMO_COOKIE)?.value,
    set: (uid) => {
      try {
        if (uid) cookies.set(DEMO_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/" });
        else cookies.delete(DEMO_COOKIE);
      } catch { /* read-only cookie store in Server Components */ }
    },
  } : null);
}

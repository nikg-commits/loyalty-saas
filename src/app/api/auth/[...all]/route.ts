import { getAuth } from "@/server/auth";
import { withActor } from "@/server/db";
import { serverEnv } from "@/server/env";
import { isEmailSignInPath, throttledSignIn, type LoginThrottleStore } from "@/server/login-throttle";

const throttleStore: LoginThrottleStore = {
  isBlocked: (key) =>
    withActor(null, async (c) => (await c.query<{ r: boolean }>("select app.login_throttle_blocked($1) as r", [key])).rows[0].r),
  recordFailure: async (key) => {
    await withActor(null, (c) => c.query("select app.login_throttle_fail($1)", [key]));
  },
};

export async function GET(request: Request) {
  return getAuth().handler(request);
}

export async function POST(request: Request) {
  const auth = getAuth();
  if (isEmailSignInPath(request.url)) {
    return throttledSignIn(request, (r) => auth.handler(r), throttleStore, serverEnv().IP_HASH_SECRET);
  }
  return auth.handler(request);
}

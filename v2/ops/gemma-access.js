// Server-only, for an owner-only preview on Workers Free. A token's status
// endpoint costs no inference. Never expose its value, ID or response body.
export function accessCheck(request = fetch, now = Date.now) {
  const unavailable = { ready: false, expires: null };
  const cache = new WeakMap();
  return async function check(env, invalidate = false) {
    if (invalidate) {
      cache.delete(env);
      return unavailable;
    }
    if (!/^[a-f0-9]{32}$/.test(env.LAB_ACCOUNT) || !env.LAB_AI_TOKEN)
      return unavailable;
    const hit = cache.get(env);
    if (hit && hit.until > now()) return hit.state;
    try {
      const res = await request(
        "https://api.cloudflare.com/client/v4/accounts/" +
          env.LAB_ACCOUNT +
          "/tokens/verify",
        {
          method: "GET",
          redirect: "error",
          headers: { authorization: "Bearer " + env.LAB_AI_TOKEN },
          signal: AbortSignal.timeout(3500),
        },
      );
      if (!res.ok || res.redirected) return unavailable;
      const { success, result } = await res.json();
      const expires = Date.parse(result?.expires_on);
      if (success !== true || !Number.isFinite(expires)) return unavailable;
      const ready = result.status === "active" && expires > now();
      const state = { ready, expires };
      if (ready)
        cache.set(env, { state, until: Math.min(now() + 60000, expires) });
      return state;
    } catch {
      return unavailable;
    }
  };
}

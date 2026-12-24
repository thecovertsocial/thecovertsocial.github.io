// Only public web client identifiers. Never accept an Admin credential, a
// user-supplied URL, or a production target through the staging build.
export function stagingConfig(input) {
  const allowed = ["projectId", "appId", "apiKey"];
  if (
    !input ||
    typeof input !== "object" ||
    allowed.some((key) => typeof input[key] !== "string") ||
    Object.keys(input).some((key) => !allowed.includes(key)) ||
    !/^covert-dev-[a-z0-9-]{4,18}$/.test(input.projectId) ||
    !/^1:\d{5,18}:web:[a-f0-9]{8,40}$/.test(input.appId) ||
    !/^AIza[A-Za-z0-9_-]{35}$/.test(input.apiKey)
  )
    throw Error(
      "Expected only the public client identifiers of a separate covert-dev-* project.",
    );
  return {
    projectId: input.projectId,
    appId: input.appId,
    apiKey: input.apiKey,
  };
}

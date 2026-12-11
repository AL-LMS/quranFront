export class PublicApiError extends Error {
  constructor(status, code) {
    super(code || "public_api_error");
    this.name = "PublicApiError";
    this.status = status;
    this.code = code || "public_api_error";
  }
}

export async function publicRequest(path, { signal } = {}) {
  const response = await fetch(`/api/v2/public${path}`, {
    method: "GET",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    let code = "public_api_error";
    try { code = (await response.json()).code || code; } catch { /* Do not surface response internals. */ }
    throw new PublicApiError(response.status, code);
  }
  return response.json();
}

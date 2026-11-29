import { afterEach, describe, expect, it, vi } from "vitest";
import { pilot04Login, pilot04Logout, pilot04Me } from "./pilot04Api";
import { clearPilot04Csrf, localPilotFetch, PILOT04_COOKIE_SESSION } from "./pilot04Session";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  clearPilot04Csrf();
});

describe("Pilot-04 cookie session client", () => {
  it("logs in with same-origin cookies and keeps only CSRF data in module memory", async () => {
    vi.stubEnv("VITE_ENABLE_PILOT04_AUTH", "true");
    const fetch = vi.spyOn(window, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ alias: "manager", role: "manager" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrf_token: "csrf-token-test-value-0123456789" }), { status: 200 }));
    await expect(pilot04Login("manager", "synthetic-test-password")).resolves.toEqual({ alias: "manager", role: "manager" });
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include", cache: "no-store" });
    expect(fetch.mock.calls[0][1].body).toContain("synthetic-test-password");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("uses cookie credentials for protected API calls without adding capability headers", async () => {
    vi.stubEnv("VITE_ENABLE_PILOT04_AUTH", "true");
    const fetch = vi.spyOn(window, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrf_token: "csrf-token-test-value-0123456789" }), { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    await localPilotFetch(PILOT04_COOKIE_SESSION, "/__demo/m6-management/courses", { method: "POST" }, "X-AL-LMS-Local-Admin-Token");
    const request = fetch.mock.calls[1][1];
    expect(request.credentials).toBe("include");
    expect(request.headers["X-AL-LMS-Pilot04-CSRF"]).toBe("csrf-token-test-value-0123456789");
    expect(request.headers["X-AL-LMS-Local-Admin-Token"]).toBeUndefined();
  });

  it("restores and logs out the server session without browser token storage", async () => {
    vi.stubEnv("VITE_ENABLE_PILOT04_AUTH", "true");
    const fetch = vi.spyOn(window, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ alias: "student", role: "student" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrf_token: "csrf-token-test-value-0123456789" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(pilot04Me()).resolves.toEqual({ alias: "student", role: "student" });
    await pilot04Logout();
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
    expect(fetch.mock.calls[2][1].method).toBe("POST");
    expect(fetch.mock.calls[2][1].headers["X-AL-LMS-Pilot04-CSRF"]).toBe("csrf-token-test-value-0123456789");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PilotAccessPage from "./PilotAccessPage";
import { changeCourseAccess, parsePilotAccessRequest } from "./pilotAccessApi";
import { pilotAccessPreviewEnabled } from "./pilotAccessGate";

const COURSE = "00000000-0000-0000-0000-00000000a001";
const TOKEN = "pilot-local-student-capability-test-abcdefghijklmnopqrstuvwxyz";
const ROW = { id: 1, course_id: COURSE, title: "آموزش روخوانی قرآن", status: "pending", access_active: false };

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => name === "X-AL-LMS-Data-Scope" ? "synthetic-only" : null },
    json: async () => body,
  };
}

function view(path, admin = false) {
  return render(<MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/__pilot/access/:courseId" element={<PilotAccessPage />} />
      <Route path="/__pilot/access/admin" element={<PilotAccessPage admin={admin} />} />
    </Routes>
  </MemoryRouter>);
}

afterEach(() => vi.unstubAllGlobals());

describe("Pilot-01 synthetic access flow", () => {
  it("validates the exact access DTO and retains dev-only gates", () => {
    expect(parsePilotAccessRequest(ROW)).toEqual(ROW);
    expect(() => parsePilotAccessRequest({ ...ROW, phone: "private" })).toThrow();
    expect(pilotAccessPreviewEnabled({ dev: true, accessFlag: "true", catalogFlag: "true", apiFlag: "true" })).toBe(true);
    expect(pilotAccessPreviewEnabled({ dev: false, accessFlag: "true", catalogFlag: "true", apiFlag: "true" })).toBe(false);
    expect(parsePilotAccessRequest({ ...ROW, status: "withdrawn" }).status).toBe("withdrawn");
    expect(parsePilotAccessRequest({ ...ROW, status: "revoked" }).status).toBe("revoked");
  });

  it("uses role-specific endpoints for student withdrawal and admin revocation", async () => {
    const fetcher = vi.fn(async (url) => response({ ...ROW, status: url.endsWith("/withdraw") ? "withdrawn" : "revoked" }));
    vi.stubGlobal("fetch", fetcher);
    expect((await changeCourseAccess(1, "withdraw", TOKEN)).status).toBe("withdrawn");
    expect(fetcher.mock.calls[0][0]).toContain("/student/requests/1/withdraw");
    expect(fetcher.mock.calls[0][1].headers["X-AL-LMS-Pilot-Student-Token"]).toBe(TOKEN);
    expect((await changeCourseAccess(1, "revoke", TOKEN)).status).toBe("revoked");
    expect(fetcher.mock.calls[1][0]).toContain("/admin/requests/1/revoke");
    expect(fetcher.mock.calls[1][1].headers["X-AL-LMS-Pilot-Admin-Token"]).toBe(TOKEN);
  });

  it("lets the synthetic student request access and see pending status", async () => {
    let requested = false;
    const fetcher = vi.fn(async (url, options) => {
      if (url.endsWith("/student/requests")) return response(requested ? [ROW] : []);
      if (url.endsWith("/student/grants")) return response({ course_ids: [] });
      if (url.endsWith("/requests/" + COURSE) && options.method === "POST") {
        requested = true;
        return response(ROW, 201);
      }
      throw new Error("unexpected request");
    });
    vi.stubGlobal("fetch", fetcher);
    view("/__pilot/access/" + COURSE);
    fireEvent.change(screen.getByLabelText("توکن هنرجوی محلی"), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: "اتصال به محیط آزمایشی" }));
    fireEvent.click(await screen.findByRole("button", { name: "درخواست دسترسی آزمایشی" }));
    expect(await screen.findByText("وضعیت: در انتظار بررسی")).toBeTruthy();
    expect(fetcher.mock.calls.some(([, options]) => options.headers["X-AL-LMS-Pilot-Student-Token"] === TOKEN)).toBe(true);
    expect(localStorage.length).toBe(0);
  });

  it("lets only the admin view act on a pending synthetic request", async () => {
    const approved = { ...ROW, status: "approved", access_active: true };
    let isApproved = false;
    const fetcher = vi.fn(async (url, options) => {
      if (url.endsWith("/admin/requests/1/approve")) {
        isApproved = true;
        return response(approved);
      }
      if (url.endsWith("/admin/requests")) return response([isApproved ? approved : ROW]);
      throw new Error("unexpected request");
    });
    vi.stubGlobal("fetch", fetcher);
    view("/__pilot/access/admin", true);
    fireEvent.change(screen.getByLabelText("توکن مدیر محلی"), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: "اتصال به محیط آزمایشی" }));
    fireEvent.click(await screen.findByRole("button", { name: "تأیید دسترسی آزمایشی" }));
    expect(await screen.findByText("دسترسی فعال آزمایشی")).toBeTruthy();
    await waitFor(() => expect(fetcher.mock.calls.some(([, options]) =>
      options.headers["X-AL-LMS-Pilot-Admin-Token"] === TOKEN)).toBe(true));
  });
});

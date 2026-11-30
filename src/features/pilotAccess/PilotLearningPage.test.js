import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PilotLearningPage from "./PilotLearningPage";

const COURSE = "00000000-0000-0000-0000-00000000a001";
const LESSON = "00000000-0000-0000-0000-00000000b001";
const TOKEN = "pilot-local-student-capability-test-abcdefghijklmnopqrstuvwxyz";
function response(body, status = 200) { return { ok: status < 300, status, headers: { get: (key) => key === "X-AL-LMS-Data-Scope" ? "synthetic-only" : null }, json: async () => body }; }
function view(path) { return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/__pilot/learn/:courseId" element={<PilotLearningPage />} /><Route path="/__pilot/learn/:courseId/lessons/:lessonId" element={<PilotLearningPage />} /></Routes></MemoryRouter>); }
afterEach(() => vi.unstubAllGlobals());

describe("Pilot-02 student learning", () => {
  it("shows the ordered lesson and plain text body for an authorized synthetic student", async () => {
    const page = { course: { id: COURSE, title: "آموزش قرآن" }, items: [{ id: LESSON, title: "درس نخست", position: 1 }] };
    const detail = { course_id: COURSE, course_title: "آموزش قرآن", id: LESSON, title: "درس نخست", body: "متن فارسی درس", position: 1 };
    const fetcher = vi.fn(async (url) => response(url.endsWith(`/${LESSON}`) ? detail : page)); vi.stubGlobal("fetch", fetcher);
    view(`/__pilot/learn/${COURSE}/lessons/${LESSON}`);
    fireEvent.change(screen.getByLabelText("توکن هنرجوی محلی"), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: "بررسی دسترسی و ورود به درس‌ها" }));
    expect(await screen.findByText("متن فارسی درس")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "آموزش قرآن" })).toBeTruthy();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.every(([, options]) => options.cache === "no-store" && options.credentials === "omit")).toBe(true);
  });

  it("shows a denied state when server rejects a previously used lesson link", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => response({ detail: "not found" }, 404)));
    view(`/__pilot/learn/${COURSE}/lessons/${LESSON}`);
    fireEvent.change(screen.getByLabelText("توکن هنرجوی محلی"), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: "بررسی دسترسی و ورود به درس‌ها" }));
    expect(await screen.findByText(/دسترسی رد شد/)).toBeTruthy();
  });
});

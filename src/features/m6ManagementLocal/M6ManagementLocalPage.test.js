import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import M6ManagementLocalPage from "./M6ManagementLocalPage";

const TOKEN = "m6-local-test-secret-token-abcdefghijklmnopqrstuvwxyz";
const ID = "00000000-0000-0000-0000-00000000a001";
const FIRST = { id: ID, title: "دوره تازه", status: "draft", version: 1 };
const HEADER = "X-AL-LMS-Local-Admin-Token";

function reply(body, status = 200, scope = "synthetic-only") {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name) => name === "X-AL-LMS-Data-Scope" ? scope : null },
    json: async () => body,
  };
}

function connect() {
  fireEvent.change(screen.getByLabelText("توکن مدیریت محلی"), {
    target: { value: TOKEN },
  });
  fireEvent.click(screen.getByRole("button", { name: "اتصال به محیط آزمایشی" }));
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("M6 Persian RTL local management", () => {
  it("does not call API until the user enters a temporary token", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(<M6ManagementLocalPage />);
    expect(screen.getByRole("heading", { name: "مدیریت دوره‌های قرآن" })).toBeTruthy();
    expect(screen.getByText(/پایلوت محلی.*SQLite/)).toBeTruthy();
    const tokenInput = screen.getByLabelText("توکن مدیریت محلی");
    expect(tokenInput.type).toBe("password");
    expect(screen.queryByText("ساخت پیش‌نویس")).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("creates, edits and confirms archive with exact version and token header", async () => {
    let current = null;
    const fetcher = vi.fn(async (url, options) => {
      if (url.endsWith("/lessons")) {
        return reply({ course_id: ID, course_title: FIRST.title, course_status: "draft", course_version: 1, items: [] });
      }
      if (options.method === "GET") {
        return reply({ items: current ? [current] : [], limit: 20, offset: 0 });
      }
      if (options.method === "POST" && url.endsWith("/courses")) {
        current = { ...FIRST };
        return reply(current, 201);
      }
      if (options.method === "PATCH") {
        current = { ...current, title: "عنوان ویرایش‌شده", version: 2 };
        return reply(current);
      }
      if (options.method === "POST" && url.endsWith("/archive")) {
        current = { ...current, status: "archived", version: 3 };
        return reply(current);
      }
      throw new Error("Unexpected request");
    });
    vi.stubGlobal("fetch", fetcher);
    render(<M6ManagementLocalPage />);
    connect();
    await screen.findByRole("heading", { name: "ایجاد دورهٔ جدید" });

    fireEvent.change(screen.getByRole("textbox", { name: /عنوان دورهٔ جدید/ }), {
      target: { value: FIRST.title },
    });
    fireEvent.click(screen.getByRole("button", { name: "ساخت پیش‌نویس" }));
    expect(await screen.findByText(/دورهٔ جدید به‌صورت پیش‌نویس ساخته شد/)).toBeTruthy();
    await screen.findByRole("button", { name: "مدیریت " + FIRST.title });
    expect(screen.getByRole("heading", { name: "دورهٔ انتخاب‌شده: " + FIRST.title })).toBeTruthy();
    expect(await screen.findByTestId("course-status-" + ID))
      .toHaveClass("MuiChip-colorWarning");
    expect(screen.getByTestId("selected-course-status"))
      .toHaveClass("MuiChip-colorWarning");
    expect(screen.getByRole("textbox", { name: /عنوان ویرایش/ }).value).toBe(FIRST.title);

    fireEvent.change(screen.getByRole("textbox", { name: /عنوان ویرایش/ }), {
      target: { value: "عنوان ویرایش‌شده" },
    });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ ویرایش" }));
    expect(await screen.findByText(/ویرایش ثبت شد/)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getAllByText(/v2/).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "بایگانی دوره" }));
    expect(screen.getByText(/آیا این دوره بایگانی شود/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "تأیید بایگانی" }));
    expect(await screen.findByText(/دوره بایگانی شد/)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getAllByText(/v3/).length).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(screen.getByTestId("course-status-" + ID))
        .toHaveClass("MuiChip-colorDefault");
    });
    expect(screen.getByTestId("selected-course-status"))
      .toHaveClass("MuiChip-colorDefault");
    expect(screen.queryByRole("button", { name: "ذخیرهٔ ویرایش" }).disabled).toBe(true);

    expect(screen.getByRole("heading", { name: "مدیریت دوره‌های قرآن" })).toBeTruthy();
    const allCalls = fetcher.mock.calls;
    expect(allCalls.every(([url, options]) =>
      options.credentials === "omit" &&
      options.headers[HEADER] === TOKEN &&
      !url.includes(TOKEN)
    )).toBe(true);
    const writes = allCalls
      .filter(([, options]) => options.method !== "GET")
      .map(([url, options]) => ({
        url, method: options.method, payload: JSON.parse(options.body),
      }));
    expect(writes).toEqual([
      {
        url: "/__demo/m6-management/courses", method: "POST",
        payload: { title: FIRST.title },
      },
      {
        url: "/__demo/m6-management/courses/" + ID, method: "PATCH",
        payload: { title: "عنوان ویرایش‌شده", expected_version: 1 },
      },
      {
        url: "/__demo/m6-management/courses/" + ID + "/archive", method: "POST",
        payload: { expected_version: 2 },
      },
    ]);
    fireEvent.click(screen.getByRole("button", { name: "قطع اتصال و پاک‌کردن توکن" }));
    expect(screen.getByLabelText("توکن مدیریت محلی").value).toBe("");
    expect(screen.queryByRole("button", { name: "ساخت پیش‌نویس" })).toBeNull();
  });

  it("distinguishes published courses and names the selected course", async () => {
    const published = { ...FIRST, title: "دورهٔ منتشرشده", status: "published" };
    vi.stubGlobal("fetch", vi.fn(async () => reply({ items: [published], limit: 20, offset: 0 })));
    render(<M6ManagementLocalPage />);
    connect();

    fireEvent.click(await screen.findByRole("button", { name: "مدیریت " + published.title }));
    expect(screen.getByTestId("course-status-" + ID))
      .toHaveClass("MuiChip-colorSuccess");
    expect(screen.getByTestId("selected-course-status"))
      .toHaveClass("MuiChip-colorSuccess");
    expect(screen.getByRole("heading", { name: "دورهٔ انتخاب‌شده: " + published.title })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /عنوان ویرایش/ }).value).toBe(published.title);
  });

  it("handles rejected token without displaying backend secrets", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      reply({ detail: "private server token" }, 403, null)
    );
    vi.stubGlobal("fetch", fetcher);
    render(<M6ManagementLocalPage />);
    connect();
    expect(await screen.findByText(/توکن مدیریت محلی پذیرفته نشد/)).toBeTruthy();
    expect(screen.queryByText("private server token")).toBeNull();
    expect(screen.getByLabelText("توکن مدیریت محلی").value).toBe("");
  });

  it("reports HTTP 409 without hiding or incorrectly updating the selected version", async () => {
    const fetcher = vi.fn(async (_url, options) => {
      if (_url.endsWith("/lessons")) {
        return reply({ course_id: ID, course_title: FIRST.title, course_status: "draft", course_version: 1, items: [] });
      }
      if (options.method === "GET") {
        return reply({ items: [FIRST], limit: 20, offset: 0 });
      }
      if (options.method === "PATCH") {
        return reply({ detail: "database secret" }, 409, null);
      }
      throw new Error("Unexpected write");
    });
    vi.stubGlobal("fetch", fetcher);
    render(<M6ManagementLocalPage />);
    connect();
    fireEvent.click(await screen.findByRole("button", { name: "مدیریت " + FIRST.title }));
    fireEvent.change(screen.getByRole("textbox", { name: /عنوان ویرایش/ }), {
      target: { value: "عنوان اصلاح شده" },
    });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ ویرایش" }));
    expect(await screen.findByText(/نسخه یا وضعیت دوره تغییر کرده است/)).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /عنوان ویرایش/ }).value).toBe("عنوان اصلاح شده");
    expect(screen.queryByText("database secret")).toBeNull();
  });
});

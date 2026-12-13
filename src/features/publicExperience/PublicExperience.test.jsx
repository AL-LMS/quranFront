import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicHomePage, PublicCourseCatalogPage } from "./PublicExperience";
import { PublicLayout } from "./PublicLayout";
import { publicRequest } from "./publicApi";

vi.mock("./publicApi", () => ({ publicRequest: vi.fn() }));

function renderPage(element) {
  return render(<MemoryRouter>{element}</MemoryRouter>);
}

describe("public experience uses the real public HTTP contract", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders real approved catalog projections and public profiles", async () => {
    publicRequest.mockImplementation((path) => {
      if (path.startsWith("/categories")) return Promise.resolve({ items: ["علوم قرآنی"] });
      if (path.startsWith("/courses")) return Promise.resolve({ items: [{
        id: "course-1", title: "آشنایی با تجوید", category: "علوم قرآنی", featured: true,
        owner_name: "مربی نمونه", available_class_count: 2,
      }], total: 1, limit: 6, offset: 0 });
      if (path.startsWith("/teachers")) return Promise.resolve({ items: [{
        slug: "teacher-demo", display_name: "مربی نمونه", tagline: "آموزش تجوید", category: "قرآن",
      }] });
      if (path.startsWith("/institutions")) return Promise.resolve({ items: [{
        slug: "institution-demo", display_name: "مؤسسه نمونه", tagline: "یادگیری همراه", category: "قرآن",
      }] });
      return Promise.reject(new Error("unknown endpoint"));
    });
    renderPage(<PublicHomePage />);

    expect(await screen.findByRole("heading", { name: /راهی روشن برای.*یادگیریِ قرآن/ })).toBeInTheDocument();
    expect(await screen.findByText("آشنایی با تجوید")).toBeInTheDocument();
    expect(screen.getAllByText("مربی نمونه").length).toBeGreaterThan(0);
    expect(screen.getByText("مؤسسه نمونه")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /ثبت‌نام/ })[0]).toHaveAttribute("href", "/signup");
  });

  it("searches the real catalog and shows an explicit error instead of mock content", async () => {
    publicRequest.mockImplementation((path) => {
      if (path.startsWith("/categories")) return Promise.resolve({ items: [] });
      if (path.includes("search=unknown")) return Promise.reject(new Error("backend unavailable"));
      return Promise.resolve({ items: [], total: 0, limit: 24, offset: 0 });
    });
    renderPage(<PublicCourseCatalogPage />);
    fireEvent.change(screen.getByRole("textbox", { name: "جست‌وجوی دوره" }), { target: { value: "unknown" } });
    fireEvent.click(screen.getByRole("button", { name: "جست‌وجو" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("فهرست عمومی در دسترس نیست");
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("search=unknown"), expect.any(Object)));
    expect(screen.queryByText("دورهٔ نمونه")).not.toBeInTheDocument();
  });

  it("routes homepage course searches into the existing API-backed catalog", async () => {
    publicRequest.mockImplementation((path) => {
      if (path.startsWith("/categories")) return Promise.resolve({ items: ["تجوید"] });
      if (path.startsWith("/teachers") || path.startsWith("/institutions")) return Promise.resolve({ items: [] });
      return Promise.resolve({ items: [], total: 0, limit: 24, offset: 0 });
    });
    render(<MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<PublicHomePage />} />
        <Route path="/courses" element={<PublicCourseCatalogPage />} />
      </Routes>
    </MemoryRouter>);

    fireEvent.change(screen.getByRole("textbox", { name: "جست‌وجوی دوره در صفحهٔ نخست" }), { target: { value: "روخوانی قرآن" } });
    fireEvent.click(screen.getByRole("button", { name: "جست‌وجوی دوره‌ها" }));

    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("search=%D8%B1%D9%88%D8%AE%D9%88%D8%A7%D9%86%DB%8C+%D9%82%D8%B1%D8%A2%D9%86"), expect.any(Object)));
    expect(await screen.findByRole("heading", { name: "دوره‌ای برای مسیر شما" })).toBeInTheDocument();
  });
});

describe("public navigation accessibility", () => {
  beforeEach(() => localStorage.clear());

  function renderShell(initialEntry = "/") {
    return render(<MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="*" element={<PublicLayout><h1>صفحهٔ عمومی</h1></PublicLayout>} />
      </Routes>
    </MemoryRouter>);
  }

  it("provides mobile login and closes the menu with Escape, restoring focus", () => {
    renderShell();
    const menuButton = screen.getByRole("button", { name: "نمایش فهرست" });
    fireEvent.click(menuButton);

    expect(screen.getByRole("link", { name: "ورود به حساب" })).toHaveAttribute("href", "/login");
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });

    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveFocus();
  });

  it("dismisses the mobile menu after outside interaction and route navigation", () => {
    renderShell();
    const menuButton = screen.getByRole("button", { name: "نمایش فهرست" });
    fireEvent.click(menuButton);
    fireEvent.pointerDown(document.body);
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(menuButton);
    fireEvent.click(screen.getAllByRole("link", { name: "دوره‌ها" })[0]);
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });
});

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicHomePage, PublicAboutPage, PublicHelpPage, PublicCourseCatalogPage, PublicCourseDetailPage, PublicTeacherDirectoryPage, PublicInstitutionDirectoryPage, PublicTeacherProfilePage, PublicInstitutionProfilePage } from "./PublicExperience";
import { PublicCourseArtwork, PublicCourseCard, PublicReveal } from "./PublicComponents";
import { PublicLayout } from "./PublicLayout";
import { publicRequest } from "./publicApi";

const enrollmentApi = vi.hoisted(() => ({
  profile: vi.fn(), studentEnrollmentRequests: vi.fn(), requestClassEnrollment: vi.fn(),
}));

vi.mock("./publicApi", () => ({ publicRequest: vi.fn() }));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => enrollmentApi,
  greenfield07ErrorMessage: () => "خطای سرویس",
}));

const COURSE_ID = "6b3e7242-5589-4dec-8816-2113993092d4";
const CLASS_ID = "c680a3d8-6e91-4df2-9127-4a7604c362ef";

function detailPayload() {
  return {
    id: COURSE_ID, title: "دورهٔ روخوانی", category: "روخوانی قرآن", featured: false,
    owner_type: "institution", owner_slug: "darolquran", owner_name: "مؤسسهٔ دارالقرآن",
    summary: "آشنایی با شیوهٔ صحیح روخوانی قرآن.", available_class_count: 1,
    classes: [{ id: CLASS_ID, title: "کلاس نوبت عصر", capacity: 12, start_date: "2027-03-21", end_date: "2027-05-01",
      weekly_schedule: [{ day_of_week: 0, starts_at: "16:30", ends_at: "17:15" }] }],
  };
}

function renderPage(element) {
  return render(<MemoryRouter>{element}</MemoryRouter>);
}

async function submitEnrollmentRequest() {
  fireEvent.click(await screen.findByRole("button", { name: /درخواست ثبت‌نام/ }));
  fireEvent.click(await screen.findByRole("button", { name: "ارسال درخواست" }));
}

describe("public experience uses the real public HTTP contract", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    enrollmentApi.profile.mockRejectedValue({ status: 401, code: "unauthenticated" });
    enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [] });
    enrollmentApi.requestClassEnrollment.mockResolvedValue({ status: "pending" });
  });

  it.each(["constructor", "observe"])("keeps reveal content visible when IntersectionObserver.%s fails", (failurePoint) => {
    const OriginalObserver = window.IntersectionObserver;
    window.IntersectionObserver = class BrokenObserver {
      constructor() { if (failurePoint === "constructor") throw new Error("observer unavailable"); }
      observe() { if (failurePoint === "observe") throw new Error("observe unavailable"); }
      disconnect() {}
    };
    try {
      const { container } = render(<PublicReveal><p>محتوای عمومی</p></PublicReveal>);
      // Verify the wrapper's fail-open state; this is the visibility contract under test.
      // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
      expect(container.querySelector(".public-reveal")).toHaveAttribute("data-visible", "true");
      expect(screen.getByText("محتوای عمومی")).toBeVisible();
    } finally {
      if (OriginalObserver) window.IntersectionObserver = OriginalObserver;
      else delete window.IntersectionObserver;
    }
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
    expect(screen.getByRole("textbox", { name: "جست‌وجوی دوره در صفحهٔ نخست" })).toHaveAttribute("placeholder", "جست‌وجو در دوره‌های عمومی");
    expect(await screen.findByText("آشنایی با تجوید")).toBeInTheDocument();
    expect(screen.getAllByText("مربی نمونه").length).toBeGreaterThan(0);
    expect(screen.getByText("مؤسسه نمونه")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /ثبت‌نام/ })[0]).toHaveAttribute("href", "/__integration/g07-auth/signup");
  });

  it("provides public About and Help pages with confirmed product facts and no invented contact destination", () => {
    const { unmount } = renderPage(<PublicAboutPage />);
    expect(screen.getByRole("heading", { name: "یادگیری را با اطلاعات روشن آغاز کنید" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /دیدن دوره‌های عمومی/ })).toHaveAttribute("href", "/courses");
    expect(screen.getByText(/پس از پذیرش معتبر می‌شود/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /تماس|پشتیبانی/ })).not.toBeInTheDocument();

    unmount();
    renderPage(<PublicHelpPage />);
    expect(screen.getByRole("heading", { name: "پرسش‌های پرتکرار" })).toBeInTheDocument();
    expect(screen.getByText(/ظرفیت کل ثبت‌شدهٔ کلاس را نشان می‌دهد/)).toBeInTheDocument();
    expect(screen.getByText(/مقصد تماس تأییدشده‌ای در اطلاعات عمومی موجود نیست/)).toBeInTheDocument();
  });

  it("uses distinct category motifs and compact course cards without invented course fields", () => {
    const { container } = render(<MemoryRouter><>
      <PublicCourseArtwork course={{ category: "روخوانی قرآن" }} />
      <PublicCourseArtwork course={{ category: "علوم قرآنی" }} />
      <PublicCourseArtwork course={{ category: "قرائت" }} />
      <PublicCourseCard course={{ id: COURSE_ID, title: "دورهٔ روخوانی", category: "روخوانی قرآن", owner_type: "teacher", owner_name: "مربی نمونه", available_class_count: 0 }} />
    </></MemoryRouter>);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    expect([...container.querySelectorAll("[data-art]")].map((node) => node.getAttribute("data-art"))).toEqual(["quran", "sciences", "recitation", "quran"]);
    expect(screen.getByText("کلاس زمان‌بندی‌شده‌ای موجود نیست")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /مشاهدهٔ جزئیات/ })).toHaveAttribute("href", `/courses/${COURSE_ID}`);
    expect(screen.queryByText(/ستاره|امتیاز|قیمت/)).not.toBeInTheDocument();
  });

  it("keeps compact catalog filters accessible and synchronized with URL filters", async () => {
    publicRequest.mockImplementation((path) => path.startsWith("/categories")
      ? Promise.resolve({ items: ["قرآن"] })
      : Promise.resolve({ items: [], total: 0, limit: 24, offset: 0 }));
    function Location() { const location = useLocation(); return <output aria-label="نشانی">{location.search}</output>; }
    render(<MemoryRouter initialEntries={["/courses?category=قرآن"]}>
      <Routes><Route path="/courses" element={<><PublicCourseCatalogPage /><Location /></>} /></Routes>
    </MemoryRouter>);
    await screen.findByText("دوره‌ای پیدا نشد");
    const toggle = screen.getAllByRole("button", { name: /فیلترها/ })[0];
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const categorySelect = await screen.findByLabelText("دسته‌بندی");
    await waitFor(() => expect(categorySelect).toHaveValue("قرآن"));
    fireEvent.change(screen.getByLabelText("ارائه‌دهنده"), { target: { value: "teacher" } });
    await waitFor(() => expect(screen.getByLabelText("نشانی")).toHaveTextContent("provider=teacher"));
    expect(screen.getByLabelText("نشانی")).toHaveTextContent("category=");
    expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("owner_type=teacher"), expect.any(Object));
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

  it("reuses the real catalog inside the authenticated student shell with URL-backed provider filters", async () => {
    publicRequest.mockImplementation((path) => path.startsWith("/categories")
      ? Promise.resolve({ items: ["قرآن"] })
      : Promise.resolve({ items: [{ id: COURSE_ID, title: "دورهٔ روخوانی", category: "قرآن", owner_type: "teacher", owner_name: "مربی نمونه", available_class_count: 1 }], total: 1, limit: 24, offset: 0 }));
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/student/discovery?provider=teacher&category=قرآن"]}>
      <Routes><Route path="/__integration/g08-admin/student/discovery" element={<PublicCourseCatalogPage authenticated />} /></Routes>
    </MemoryRouter>);
    const heading = await screen.findByRole("heading", { name: "دوره‌ای برای مسیر شما" });
    expect(heading).toBeInTheDocument();
    // The wrapper establishes semantic public tokens for the authenticated version too.
    // eslint-disable-next-line testing-library/no-node-access
    expect(heading.closest(".public-experience")).toBeInTheDocument();
    expect(screen.getByLabelText("ارائه‌دهنده")).toHaveValue("teacher");
    expect(screen.getByRole("link", { name: /مشاهدهٔ جزئیات/ })).toHaveAttribute("href", `/__integration/g07-auth/student/discovery/courses/${COURSE_ID}`);
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("owner_type=teacher"), expect.any(Object)));
    fireEvent.change(screen.getByLabelText("ارائه‌دهنده"), { target: { value: "institution" } });
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("owner_type=institution"), expect.any(Object)));
  });

  it("keeps directory filters, result counts, and pagination connected to public endpoints", async () => {
    publicRequest.mockImplementation((path) => {
      if (path.startsWith("/teachers")) return Promise.resolve({
        items: [{ slug: "teacher-a", display_name: "مربی الف", summary: "معرفی عمومی تأییدشده", category: "قرآن" }],
        total: 14, limit: 12, offset: Number(new URLSearchParams(path.split("?")[1]).get("offset")), categories: ["قرآن"],
      });
      return Promise.resolve({ items: [], total: 0, limit: 12, offset: 0, categories: [] });
    });
    render(<MemoryRouter initialEntries={["/teachers?search=تجوید&category=قرآن"]}>
      <Routes><Route path="/teachers" element={<PublicTeacherDirectoryPage />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "همراه یادگیری خود را پیدا کنید" })).toBeInTheDocument();
    expect(screen.getByText("۱۴ مربی")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "جست‌وجو در مربیان تأییدشده" })).toHaveValue("تجوید");
    expect(screen.getByText("معرفی عمومی تأییدشده")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "بعدی" }));
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("offset=12"), expect.any(Object)));
  });

  it("loads the dedicated institution directory from its own public endpoint", async () => {
    publicRequest.mockResolvedValue({ items: [{ slug: "institution-a", display_name: "مؤسسه الف", category: "قرآن" }], total: 1, limit: 12, offset: 0, categories: ["قرآن"] });
    render(<MemoryRouter initialEntries={["/institutions"]}>
      <Routes><Route path="/institutions" element={<PublicInstitutionDirectoryPage />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "مؤسسه‌های آموزشی را بشناسید" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /مؤسسه الف/ })).toHaveAttribute("href", "/institutions/institution-a");
    expect(screen.queryByRole("navigation", { name: "صفحه‌بندی مؤسسه‌ها" })).not.toBeInTheDocument();
    expect(publicRequest).toHaveBeenCalledWith(expect.stringMatching(/^\/institutions\?/), expect.any(Object));
  });

  it("lets a visitor recover from an out-of-range directory page", async () => {
    publicRequest.mockResolvedValue({ items: [], total: 4, limit: 12, offset: 120, categories: [] });
    function UrlProbe() { return <output data-testid="directory-url">{useLocation().search}</output>; }
    render(<MemoryRouter initialEntries={["/institutions?offset=120"]}>
      <Routes><Route path="/institutions" element={<><PublicInstitutionDirectoryPage /><UrlProbe /></>} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByText("مؤسسه‌های فعال عمومی برای نمایش وجود ندارد.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "بازگشت به صفحهٔ نخست" }));
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("offset=0"), expect.any(Object)));
    await waitFor(() => expect(new URLSearchParams(screen.getByTestId("directory-url").textContent).has("offset")).toBe(false));
  });

  it("renders real profile courses, scheduled classes, and approved affiliated teachers", async () => {
    const profile = {
      slug: "darolquran", display_name: "مؤسسهٔ دارالقرآن", summary: "معرفی عمومی تأییدشده", category: "قرآن",
      affiliated_teachers: [{ slug: "teacher-a", display_name: "مربی الف", category: "قرآن" }],
      courses: [{ id: COURSE_ID, title: "دورهٔ روخوانی", category: "قرآن", owner_type: "institution", owner_slug: "darolquran", owner_name: "مؤسسهٔ دارالقرآن", available_class_count: 3,
        classes: [
          { id: CLASS_ID, title: "کلاس عصر", capacity: 12, start_date: "2027-03-21", end_date: "2027-05-01" },
          { id: "class-2", title: "کلاس صبح", capacity: 10, start_date: "2027-03-22", end_date: "2027-05-02" },
          { id: "class-3", title: "کلاس آخر هفته", capacity: 8, start_date: "2027-03-23", end_date: "2027-05-03" },
        ] }],
    };
    publicRequest.mockResolvedValue(profile);
    render(<MemoryRouter initialEntries={["/institutions/darolquran"]}>
      <Routes><Route path="/institutions/:slug" element={<PublicInstitutionProfilePage />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "مؤسسهٔ دارالقرآن" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "مربیان تأییدشدهٔ این مؤسسه" })).toBeInTheDocument();
    expect(screen.getByText("دورهٔ روخوانی")).toBeInTheDocument();
    expect(screen.getByText("کلاس عصر")).toBeInTheDocument();
    expect(screen.getByText("کلاس صبح")).toBeInTheDocument();
    expect(screen.queryByText("کلاس آخر هفته")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "جزئیات کامل دوره" })).toHaveAttribute("href", `/courses/${COURSE_ID}`);
    fireEvent.click(screen.getByRole("button", { name: "نمایش همهٔ ۳ کلاس" }));
    expect(screen.getByText("کلاس آخر هفته")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "نمایش کمتر" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("مربی الف")).toBeInTheDocument();
  });

  it("shows a not-found state for a profile removed from the approved public projection", async () => {
    publicRequest.mockRejectedValue({ status: 404, code: "not_found" });
    render(<MemoryRouter initialEntries={["/teachers/no-longer-public"]}>
      <Routes><Route path="/teachers/:slug" element={<PublicTeacherProfilePage />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByText("این صفحهٔ عمومی پیدا نشد.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "بازگشت به فهرست" })).toHaveAttribute("href", "/teachers");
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

  it("keeps catalog filters in the URL and sends only committed search values to the API", async () => {
    publicRequest.mockImplementation((path) => {
      if (path.startsWith("/categories")) return Promise.resolve({ items: ["علوم قرآنی", "روخوانی"] });
      return Promise.resolve({ items: [], total: 0, limit: 24, offset: 0 });
    });
    function UrlProbe() { return <output data-testid="catalog-url">{useLocation().search}</output>; }
    render(<MemoryRouter initialEntries={["/courses?search=تجوید&category=علوم+قرآنی"]}>
      <Routes>
        <Route path="/courses" element={<><PublicCourseCatalogPage /><UrlProbe /></>} />
      </Routes>
    </MemoryRouter>);

    expect(await screen.findByRole("combobox", { name: "دسته‌بندی" })).toHaveValue("علوم قرآنی");
    expect(screen.getByRole("textbox", { name: "جست‌وجوی دوره" })).toHaveValue("تجوید");
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("search=%D8%AA%D8%AC%D9%88%DB%8C%D8%AF"), expect.any(Object)));

    fireEvent.change(screen.getByRole("combobox", { name: "دسته‌بندی" }), { target: { value: "روخوانی" } });
    await waitFor(() => expect(new URLSearchParams(screen.getByTestId("catalog-url").textContent).get("category")).toBe("روخوانی"));
    expect(new URLSearchParams(screen.getByTestId("catalog-url").textContent).has("offset")).toBe(false);

    fireEvent.change(screen.getByRole("textbox", { name: "جست‌وجوی دوره" }), { target: { value: "حفظ" } });
    expect(publicRequest).not.toHaveBeenCalledWith(expect.stringContaining("search=%D8%AD%D9%81%D8%B8"), expect.any(Object));
    fireEvent.click(screen.getByRole("button", { name: "جست‌وجو" }));
    await waitFor(() => expect(new URLSearchParams(screen.getByTestId("catalog-url").textContent).get("search")).toBe("حفظ"));
    await waitFor(() => expect(publicRequest).toHaveBeenCalledWith(expect.stringContaining("search=%D8%AD%D9%81%D8%B8"), expect.any(Object)));
    fireEvent.click(screen.getAllByRole("button", { name: "پاک‌کردن فیلترها" })[0]);
    await waitFor(() => expect(screen.getByTestId("catalog-url")).toHaveTextContent(""));
    expect(screen.getByRole("textbox", { name: "جست‌وجوی دوره" })).toHaveValue("");
  });

  it("uses authoritative availability states and category-derived course artwork", () => {
    const base = { id: "course-1", title: "تجوید", category: "علوم قرآنی", owner_name: "مربی", owner_type: "teacher" };
    const { rerender } = render(<MemoryRouter><PublicCourseCard course={{ ...base, available_class_count: 2 }} /></MemoryRouter>);
    expect(screen.getByText("۲ کلاس زمان‌بندی‌شده")).toBeInTheDocument();
    expect(screen.getByTestId("public-course-art")).toHaveAttribute("data-art", "sciences");
    expect(screen.getByRole("link", { name: /مشاهدهٔ جزئیات/ })).toHaveAttribute("href", "/courses/course-1");

    rerender(<MemoryRouter><PublicCourseCard course={{ ...base, available_class_count: 0 }} /></MemoryRouter>);
    expect(screen.getByText("کلاس زمان‌بندی‌شده‌ای موجود نیست")).toBeInTheDocument();
    rerender(<MemoryRouter><PublicCourseCard course={base} /></MemoryRouter>);
    expect(screen.getByText("وضعیت کلاس‌ها اعلام نشده")).toBeInTheDocument();
  });

  it("renders real class metadata, Persian dates, Tehran schedule time, and selected-class auth return links", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    render(<MemoryRouter initialEntries={[`/courses/${COURSE_ID}`]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "دورهٔ روخوانی" })).toBeInTheDocument();
    expect(screen.getByText("مؤسسهٔ دارالقرآن")).toBeInTheDocument();
    expect(screen.getByText("۱ فروردین ۱۴۰۶")).toBeInTheDocument();
    expect(screen.getByText(/۱۶:۳۰ تا ۱۷:۱۵/)).toBeInTheDocument();
    expect(screen.getByText("ظرفیت کلاس: ۱۲ نفر")).toBeInTheDocument();
    const login = await screen.findByRole("link", { name: /ورود و ادامه/ });
    expect(login.getAttribute("href")).toContain("/login?");
    const loginQuery = new URLSearchParams(login.getAttribute("href").split("?")[1]);
    expect(loginQuery.get("return_to")).toBe(`/courses/${COURSE_ID}?class=${CLASS_ID}`);
  });

  it.each([["pending", "در انتظار بررسی"], ["approved", "پذیرفته‌شده"], ["rejected", "ردشده"]])(
    "shows the %s state from the student's authoritative request list", async (status, label) => {
      publicRequest.mockResolvedValue(detailPayload());
      enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
      enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [{ class_id: CLASS_ID, status }] });
      render(<MemoryRouter initialEntries={["/courses/" + COURSE_ID]}>
        <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
      </MemoryRouter>);

      expect(await screen.findByText(label)).toBeInTheDocument();
      expect(enrollmentApi.requestClassEnrollment).not.toHaveBeenCalled();
    }
  );

  it("requires an explicit confirmation, submits once, and links the resulting request to history", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [] });
    render(<MemoryRouter initialEntries={[`/courses/${COURSE_ID}?class=${CLASS_ID}`]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /درخواست ثبت‌نام/ }));
    expect(await screen.findByRole("dialog", { name: "درخواست ثبت‌نام در این کلاس؟" })).toHaveTextContent("ظرفیت کل: ۱۲ نفر");
    expect(enrollmentApi.requestClassEnrollment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "ارسال درخواست" }));
    expect(await screen.findByText("در انتظار بررسی")).toBeInTheDocument();
    expect(enrollmentApi.requestClassEnrollment).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "پیگیری درخواست‌ها" })).toHaveAttribute("href", "/__integration/g07-auth/student/requests");
  });

  it("uses the student's actual selected-class request status in the route notice", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [{ class_id: CLASS_ID, status: "pending" }] });
    render(<MemoryRouter initialEntries={[`/courses/${COURSE_ID}?class=${CLASS_ID}`]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByText(/وضعیت درخواست کلاس «کلاس نوبت عصر»: در انتظار بررسی/)).toBeInTheDocument();
  });

  it("turns an enrollment conflict without an existing request into the authoritative full state", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [] });
    enrollmentApi.requestClassEnrollment.mockRejectedValue({ status: 409, code: "class_full" });
    renderPage(<PublicCourseDetailPage />);

    await submitEnrollmentRequest();
    expect(await screen.findByText("ظرفیت این کلاس تکمیل شده است")).toBeInTheDocument();
    expect(enrollmentApi.studentEnrollmentRequests).toHaveBeenCalledTimes(1);
  });

  it("reconciles an existing request after a duplicate conflict instead of showing the class as full", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [{ class_id: CLASS_ID, status: "pending" }] });
    enrollmentApi.requestClassEnrollment.mockRejectedValue({ status: 409, code: "conflict" });
    renderPage(<PublicCourseDetailPage />);

    await submitEnrollmentRequest();
    expect(await screen.findByText("در انتظار بررسی")).toBeInTheDocument();
    expect(screen.queryByText("ظرفیت این کلاس تکمیل شده است")).not.toBeInTheDocument();
  });

  it("marks a class unavailable when the server no longer accepts requests", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests.mockResolvedValue({ items: [] });
    enrollmentApi.requestClassEnrollment.mockRejectedValue({ status: 404, code: "not_found" });
    renderPage(<PublicCourseDetailPage />);

    await submitEnrollmentRequest();
    expect(await screen.findByText("این کلاس دیگر در دسترس نیست")).toBeInTheDocument();
  });

  it("does not mislabel an unclassified conflict as a full class", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [] });
    enrollmentApi.requestClassEnrollment.mockRejectedValue({ status: 409, code: "conflict" });
    render(<MemoryRouter initialEntries={["/courses/" + COURSE_ID]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);

    await submitEnrollmentRequest();
    expect(await screen.findByText("ثبت درخواست تأیید نشد. ابتدا وضعیت درخواست را دوباره بررسی کنید.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "بررسی وضعیت" })).toBeInTheDocument();
    expect(screen.queryByText("ظرفیت این کلاس تکمیل شده است")).not.toBeInTheDocument();
  });

  it("reconciles an unknown outcome with a read and never retries the enrollment mutation automatically", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "student", approval_state: "not_required" });
    enrollmentApi.studentEnrollmentRequests
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [{ class_id: CLASS_ID, status: "pending" }] });
    enrollmentApi.requestClassEnrollment.mockRejectedValue({ status: 503, code: "enrollment_outcome_unknown" });
    render(<MemoryRouter initialEntries={["/courses/" + COURSE_ID]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);

    await submitEnrollmentRequest();
    expect(await screen.findByText(/نتیجهٔ درخواست مشخص نیست/)).toBeInTheDocument();
    expect(enrollmentApi.requestClassEnrollment).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "بررسی وضعیت ثبت" }));
    expect(await screen.findByText("در انتظار بررسی")).toBeInTheDocument();
    expect(enrollmentApi.requestClassEnrollment).toHaveBeenCalledTimes(1);
  });

  it("does not offer an enrollment sign-in loop to a non-student account", async () => {
    publicRequest.mockResolvedValue(detailPayload());
    enrollmentApi.profile.mockResolvedValue({ primary_role: "teacher", approval_state: "approved" });
    render(<MemoryRouter initialEntries={["/courses/" + COURSE_ID]}>
      <Routes><Route path="/courses/:courseId" element={<PublicCourseDetailPage />} /></Routes>
    </MemoryRouter>);

    expect(await screen.findByText("ثبت درخواست برای حساب قرآن‌آموز فعال است.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ورود و ادامه/ })).not.toBeInTheDocument();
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

    expect(screen.getByRole("link", { name: "ورود به حساب" })).toHaveAttribute("href", "/__integration/g07-auth/login");
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });

    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveFocus();
  });

  it("sets descriptive public metadata and exposes a keyboard skip link", async () => {
    renderShell("/help");
    const skipLink = await screen.findByRole("link", { name: "رفتن به محتوای اصلی" });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    const firstNavLink = within(screen.getByRole("navigation", { name: "ناوبری عمومی" })).getAllByRole("link")[0];
    expect(skipLink.compareDocumentPosition(firstNavLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await waitFor(() => expect(document.title).toContain("راهنما"));
    // eslint-disable-next-line testing-library/no-node-access
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
    // Local test builds must keep public pages non-indexable.
    // eslint-disable-next-line testing-library/no-node-access
    expect(document.head.querySelector('meta[name="description"]')?.content).toContain("درخواست ثبت‌نام");
    // eslint-disable-next-line testing-library/no-node-access
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it("replaces public login actions with the role-authorized dashboard link for a verified session", async () => {
    enrollmentApi.profile.mockResolvedValue({ primary_role: "institution", approval_state: "approved" });
    renderShell();
    expect(await screen.findByRole("link", { name: /پنل من/ })).toHaveAttribute("href", "/__integration/g07-auth/dashboard");
    const navigation = screen.getByRole("navigation", { name: "ناوبری عمومی" });
    expect(within(navigation).queryByRole("link", { name: "ورود" })).toBeNull();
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

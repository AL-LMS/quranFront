import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CourseClasses from "./CourseClasses";

const api = vi.hoisted(() => ({
  teacherCourses: vi.fn(), teacherClasses: vi.fn(), teacherCourseClasses: vi.fn(), teacherCourseClass: vi.fn(),
  teacherCreateClass: vi.fn(), teacherUpdateClass: vi.fn(), adminCourseClasses: vi.fn(), adminCourseClass: vi.fn(),
  adminCreateClass: vi.fn(), adminUpdateClass: vi.fn(), adminScopedMembers: vi.fn(), adminCourse: vi.fn(),
  adminInstitutionClassLearningWorkspace: vi.fn(), adminInstitutionAnalytics: vi.fn(),
  classEnrollmentRequests: vi.fn(), classStudents: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "خطا در دریافت اطلاعات",
}));
vi.mock("../admin/greenfield08/InstitutionAdminLayout", () => ({
  useInstitutionAdminContext: () => ({ institutionId: "institution-a", query: "?institution=institution-a" }),
}));

const course = { id: "course-a", title: "دورهٔ نمونه" };
const saved = { id: "class-a", course_id: "course-a", title: "کلاس نمونه", capacity: 20,
  start_date: "2026-12-20", end_date: "2027-02-20", weekly_schedule: [{ day_of_week: 2, starts_at: "09:00", ends_at: "10:00" }],
  status: "draft", assigned_teacher_account_id: null, revision: 1 };

function renderTeacher() {
  return render(<MemoryRouter initialEntries={["/__integration/g07-auth/teacher/courses/course-a/classes"]}>
    <Routes><Route path="/__integration/g07-auth/teacher/courses/:courseId/classes" element={<CourseClasses owner="teacher" />} /></Routes>
  </MemoryRouter>);
}
function renderInstitution() {
  return render(<MemoryRouter initialEntries={["/__integration/g07-auth/courses/course-a/classes"]}>
    <Routes><Route path="/__integration/g07-auth/courses/:courseId/classes" element={<CourseClasses owner="institution" />} /></Routes>
  </MemoryRouter>);
}
function renderTeacherDetail() {
  return render(<MemoryRouter initialEntries={["/__integration/g07-auth/teacher/courses/course-a/classes/class-a"]}>
    <Routes><Route path="/__integration/g07-auth/teacher/courses/:courseId/classes/:classId" element={<CourseClasses owner="teacher" />} /></Routes>
  </MemoryRouter>);
}
function renderTeacherDirectory(path = "/__integration/g07-auth/teacher/classes") {
  return render(<MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/__integration/g07-auth/teacher/classes" element={<CourseClasses owner="teacher" />} /></Routes>
  </MemoryRouter>);
}
function renderInstitutionDetail() {
  return render(<MemoryRouter initialEntries={["/__integration/g07-auth/courses/course-a/classes/class-a?institution=institution-a"]}>
    <Routes><Route path="/__integration/g07-auth/courses/:courseId/classes/:classId" element={<CourseClasses owner="institution" />} /></Routes>
  </MemoryRouter>);
}

describe("course-owned class pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherCourses.mockResolvedValue({ items: [course] });
    api.teacherCourseClasses.mockResolvedValue({ items: [] });
    api.teacherClasses.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 12 });
    api.teacherCourseClass.mockResolvedValue(saved);
    api.classEnrollmentRequests.mockResolvedValue({ items: [] });
    api.classStudents.mockResolvedValue({ items: [] });
    api.teacherCreateClass.mockResolvedValue(saved);
    api.adminCourseClasses.mockResolvedValue({ items: [] });
    api.adminCourseClass.mockResolvedValue(saved);
    api.adminScopedMembers.mockResolvedValue({ items: [{ account_id: "teacher-a" }] });
    api.adminCourse.mockResolvedValue(course);
    api.adminInstitutionClassLearningWorkspace.mockResolvedValue({
      class: { class_id: "class-a", teacher_name: "مربی نمونه", course_title: course.title },
      sessions: [{ session_id: "session-a", title: "جلسهٔ اول", starts_at: "2026-12-20T05:30:00Z", ends_at: "2026-12-20T06:30:00Z", status: "scheduled" }],
      materials: [{ material_id: "material-a", title: "درس اول", kind: "text", session_title: "جلسهٔ اول" }],
      assignments: [], exams: [],
    });
    api.adminInstitutionAnalytics.mockResolvedValue({ classes: [{
      class_id: "class-a", attendance: { expected: 0, recorded: 0, present: 0, late: 0, absent: 0, excused: 0, unrecorded: 0 },
      assignment_completion: { expected: 0, completed: 0, graded: 0, completion_percent: null },
      educational_performance: { mean_score_20: null, graded_outcomes: 0 },
    }] });
    api.adminCreateClass.mockResolvedValue({ ...saved, assigned_teacher_account_id: "teacher-a" });
  });

  it("creates a class for an independent teacher's own course without teacher assignment", async () => {
    renderTeacher();
    expect(await screen.findByText("دورهٔ نمونه")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("عنوان کلاس"), { target: { value: "کلاس نمونه" } });
    fireEvent.change(screen.getByLabelText("ظرفیت"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("تاریخ شروع"), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText("تاریخ پایان"), { target: { value: "2027-02-20" } });
    fireEvent.click(screen.getByRole("button", { name: "افزودن روز" }));
    fireEvent.click(screen.getByRole("button", { name: "ایجاد کلاس" }));
    await waitFor(() => expect(api.teacherCreateClass).toHaveBeenCalledWith("course-a", expect.objectContaining({
      title: "کلاس نمونه", capacity: 20, weekly_schedule: [{ day_of_week: 0, starts_at: "09:00", ends_at: "10:00" }],
    })));
    expect(api.teacherCreateClass.mock.calls[0][1]).not.toHaveProperty("assigned_teacher_account_id");
  });

  it("allows institution class creation to select only the active teacher member result", async () => {
    renderInstitution();
    expect(await screen.findByText("دورهٔ نمونه")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("عنوان کلاس"), { target: { value: "کلاس مؤسسه" } });
    fireEvent.change(screen.getByLabelText("ظرفیت"), { target: { value: "16" } });
    fireEvent.change(screen.getByLabelText("تاریخ شروع"), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText("تاریخ پایان"), { target: { value: "2027-01-20" } });
    fireEvent.change(screen.getAllByRole("combobox").at(-1), { target: { value: "teacher-a" } });
    fireEvent.click(screen.getByRole("button", { name: "افزودن روز" }));
    fireEvent.click(screen.getByRole("button", { name: "ایجاد کلاس" }));
    await waitFor(() => expect(api.adminCreateClass).toHaveBeenCalledWith("institution-a", "course-a", expect.objectContaining({
      assigned_teacher_account_id: "teacher-a", capacity: 16,
    })));
  });

  it("shows authoritative class capacity, accepted registrations and lifecycle state", async () => {
    api.adminCourseClasses.mockResolvedValue({ items: [{ ...saved, status: "scheduled", enrollment_count: 7 }] });
    renderInstitution();
    expect(await screen.findByText("کلاس نمونه")).toBeInTheDocument();
    expect(screen.getByText(/ثبت‌نام ۷ \/ ظرفیت ۲۰/)).toBeInTheDocument();
    expect(screen.getAllByText("برنامه‌ریزی‌شده").length).toBeGreaterThan(0);
  });

  it("shows assigned classes separately and routes them into the teaching workspace", async () => {
    api.teacherClasses.mockResolvedValue({ items: [{
      ...saved, owner_type: "institution", course_title: "قرائت", institution_name: "مؤسسهٔ نور",
      status: "scheduled", enrollment_count: 7, capacity: 18,
      weekly_schedule: [{ day_of_week: 0, starts_at: "09:00", ends_at: "10:00" }],
    }], total: 1, page: 1, page_size: 12 });
    renderTeacherDirectory("/__integration/g07-auth/teacher/classes?scope=assigned");
    expect(await screen.findByText("کلاس واگذارشدهٔ مؤسسهٔ نور")).toBeInTheDocument();
    expect(screen.getByText(/قرائت/)).toBeInTheDocument();
    expect(screen.getByText(/ثبت‌نام ۷ \/ ظرفیت ۱۸/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ورود به فضای تدریس" })).toHaveAttribute("href", "/__integration/g07-auth/teacher/workspace/classes/class-a");
    expect(api.teacherClasses).toHaveBeenCalledWith(expect.objectContaining({ scope: "assigned", page: 1, pageSize: 12 }));
  });

  it("shows a clear Persian error when capacity cannot cover the accepted roster", async () => {
    api.teacherUpdateClass.mockRejectedValue({ status: 409, code: "class_capacity_below_enrollment_count" });
    renderTeacherDetail();
    expect(await screen.findByDisplayValue("20")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("ظرفیت"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره تغییرات" }));
    expect((await screen.findAllByText("ظرفیت کلاس نمی‌تواند کمتر از تعداد قرآن‌آموزان پذیرفته‌شده باشد.")).length).toBeGreaterThan(0);
  });

  it("organizes institution class learning oversight into navigable sections", async () => {
    renderInstitutionDetail();
    expect(await screen.findByText("فضای مدیریت کلاس")).toBeInTheDocument();
    expect(await screen.findByText("مربی نمونه")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "جلسه‌ها" }));
    expect(screen.getByRole("button", { name: "جلسه‌ها" })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByText("جلسهٔ اول")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "محتوا" }));
    expect(await screen.findByText("محتوای آموزشی منتشرشده")).toBeInTheDocument();
    expect(await screen.findByText("درس اول")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تنظیمات کلاس" }));
    expect(await screen.findByText("مشخصات کلاس")).toBeInTheDocument();
    expect(api.adminInstitutionClassLearningWorkspace).toHaveBeenCalledWith("institution-a", "class-a");
    expect(api.adminInstitutionAnalytics).toHaveBeenCalledWith("institution-a", { classId: "class-a" });
  });

  it("renders and edits persisted weekly schedules from the older field shape", async () => {
    api.adminCourseClass.mockResolvedValue({
      ...saved,
      weekly_schedule: [{ day: "saturday", start: "10:00", end: "11:00" }],
    });
    renderInstitutionDetail();
    expect(await screen.findByText(/شنبه، ۱۰:۰۰ تا ۱۱:۰۰/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تنظیمات کلاس" }));
    expect(await screen.findByLabelText("از ساعت")).toHaveValue("10:00");
    expect(screen.getByLabelText("تا ساعت")).toHaveValue("11:00");
  });

  it("keeps institution learning oversight read-only and separate from teacher workspace APIs", async () => {
    renderInstitutionDetail();
    await screen.findByText("فضای مدیریت کلاس");
    fireEvent.click(screen.getByRole("button", { name: "حضور و غیاب" }));
    expect(await screen.findByText(/ثبت و اصلاح حضور همچنان در اختیار مربی مسئول است/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ثبت حضور/ })).not.toBeInTheDocument();
    expect(api.teacherCourseClass).not.toHaveBeenCalled();
    expect(api.adminCreateClass).not.toHaveBeenCalled();
  });
});

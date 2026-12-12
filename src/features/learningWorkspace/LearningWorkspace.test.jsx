import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentClassWorkspace, StudentLearningDashboard, TeacherClassWorkspace, TeacherLearningDashboard } from "./LearningWorkspace";

const api = vi.hoisted(() => ({
  teacherWorkspace: vi.fn(), teacherWorkspaceClass: vi.fn(), teacherWorkspaceRoster: vi.fn(), teacherWorkspaceSessions: vi.fn(),
  teacherCreateSession: vi.fn(), teacherUpdateSession: vi.fn(), teacherSetSessionStatus: vi.fn(),
  teacherSessionMaterials: vi.fn(), studentSessionMaterials: vi.fn(), teacherCreateMaterial: vi.fn(), teacherUploadMaterial: vi.fn(),
  teacherSetMaterialStatus: vi.fn(), teacherReorderMaterials: vi.fn(), teacherUpdateMaterial: vi.fn(),
  studentWorkspace: vi.fn(), studentWorkspaceClass: vi.fn(), studentDisplayName: vi.fn(), updateStudentDisplayName: vi.fn(),
  teacherSessionAttendance: vi.fn(), teacherRecordAttendanceBulk: vi.fn(), teacherClassAttendanceSummary: vi.fn(),
  teacherRecordAttendance: vi.fn(),
  studentAttendance: vi.fn(), studentClassAttendance: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "درخواست انجام نشد.",
}));

const classRow = { class_id: "class-a", class_title: "روخوانی", course_title: "قرآن", owner_type: "teacher", start_date: "۱۴۰۵/۰۹/۲۰", end_date: "۱۴۰۵/۱۰/۲۰", enrolled_count: 2, session_count: 1 };
function renderAt(path, element) {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/teacher/workspace/classes/:classId" element={<TeacherClassWorkspace />} /><Route path="/student/classes/:classId" element={<StudentClassWorkspace />} /></Routes>{element}</MemoryRouter>);
}

describe("Learning Workspace screens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherWorkspace.mockResolvedValue({ items: [classRow], class_count: 1, enrolled_count: 2 });
    api.teacherWorkspaceClass.mockResolvedValue({ ...classRow, capacity: 12, weekly_schedule: [{ day: "saturday", start: "10:00", end: "11:00" }], institution_name: null });
    api.teacherWorkspaceRoster.mockResolvedValue({ items: [{ account_id: "private-id", display_name: "آوا" }], total: 1 });
    api.teacherWorkspaceSessions.mockResolvedValue({ items: [{ session_id: "session-a", title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z", status: "scheduled", revision: 1 }] });
    api.teacherSessionMaterials.mockResolvedValue({ items: [] });
    api.studentSessionMaterials.mockResolvedValue({ items: [] });
    api.studentWorkspace.mockResolvedValue({ items: [classRow], class_count: 1 });
    api.studentAttendance.mockResolvedValue({ items: [], summary: { enrolled: 0, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 } });
    api.studentClassAttendance.mockResolvedValue({ items: [], summary: {} });
    api.teacherClassAttendanceSummary.mockResolvedValue({ sessions: [] });
    api.teacherSessionAttendance.mockResolvedValue({
      session: { status: "scheduled" }, can_record: true,
      summary: { enrolled: 1, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 1 },
      items: [{ enrollment_id: "enrollment-a", student_name: "آوا", attendance_status: "unrecorded", revision: null, note: null, history: [] }],
    });
    api.studentDisplayName.mockResolvedValue({ display_name: "آوا" });
    api.studentWorkspaceClass.mockResolvedValue({ ...classRow, sessions: [{ session_id: "session-a", title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z", status: "scheduled" }] });
  });

  it("shows real teacher-owned or institution-assigned class data", async () => {
    render(<MemoryRouter><TeacherLearningDashboard /></MemoryRouter>);
    await screen.findByText("روخوانی");
    expect(screen.getByText("2 قرآن‌آموز")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /روخوانی/ })).toHaveAttribute("href", "/__integration/g07-auth/teacher/workspace/classes/class-a");
  });

  it("lets a currently authorized teacher schedule and complete a class session", async () => {
    api.teacherCreateSession.mockResolvedValue({});
    api.teacherSetSessionStatus.mockResolvedValue({});
    renderAt("/teacher/workspace/classes/class-a", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getByText((_, element) => element.tagName === "P" && element.textContent.includes("شنبه، 10:00 تا 11:00"))).toBeInTheDocument();
    expect(screen.getByText("آوا")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "افزودن جلسه" }));
    fireEvent.change(screen.getByLabelText("عنوان جلسه"), { target: { value: "جلسهٔ دوم" } });
    fireEvent.change(screen.getByLabelText("شروع"), { target: { value: "2027-01-02T10:00" } });
    fireEvent.change(screen.getByLabelText("پایان"), { target: { value: "2027-01-02T11:00" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ جلسه" }));
    await waitFor(() => expect(api.teacherCreateSession).toHaveBeenCalledWith("class-a", expect.objectContaining({ title: "جلسهٔ دوم" })));
    await waitFor(() => expect(api.teacherWorkspaceSessions).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "ثبت برگزاری" }));
    await waitFor(() => expect(api.teacherSetSessionStatus).toHaveBeenCalledWith("class-a", "session-a", "completed", 1));
  });

  it("shows an enrolled student's schedule without exposing the class roster", async () => {
    renderAt("/student/classes/class-a", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getByText("جلسهٔ اول")).toBeInTheDocument();
    expect(screen.queryByText(/ظرفیت:.*از/)).not.toBeInTheDocument();
    expect(api.teacherWorkspaceRoster).not.toHaveBeenCalled();
  });

  it("keeps unrecorded attendance distinct and saves a correction through the bulk API", async () => {
    api.teacherRecordAttendanceBulk.mockResolvedValue({ items: [] });
    renderAt("/teacher/workspace/classes/class-a", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(await screen.findByRole("combobox", { name: "وضعیت آوا" })).toHaveValue("unrecorded");
    fireEvent.change(screen.getByLabelText("وضعیت آوا"), { target: { value: "present" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ 1 تغییر" }));
    await waitFor(() => expect(api.teacherRecordAttendanceBulk).toHaveBeenCalledWith("class-a", "session-a", [
      { enrollment_id: "enrollment-a", status: "present", note: null, expected_revision: null },
    ]));
  });

  it("shows a student's own attendance history without loading a roster", async () => {
    api.studentAttendance.mockResolvedValue({
      items: [{ session_id: "session-a", class_title: "روخوانی", session_title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", attendance_status: "late" }],
      summary: { enrolled: 1, recorded: 1, present: 0, absent: 0, late: 1, excused: 0, unrecorded: 0 },
    });
    render(<MemoryRouter><StudentLearningDashboard kind="home" /></MemoryRouter>);
    expect((await screen.findAllByText("با تأخیر")).length).toBeGreaterThan(0);
  });

  it("supports saving one student's attendance independently", async () => {
    api.teacherRecordAttendance.mockResolvedValue({ revision: 1 });
    renderAt("/teacher/workspace/classes/class-a", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.change(await screen.findByRole("combobox", { name: "وضعیت آوا" }), { target: { value: "late" } });
    fireEvent.click(screen.getByRole("button", { name: "ثبت این مورد" }));
    await waitFor(() => expect(api.teacherRecordAttendance).toHaveBeenCalledWith("class-a", "session-a", "enrollment-a", {
      status: "late", note: null, expected_revision: null,
    }));
  });

  it("updates a student's persisted display name using the authenticated API", async () => {
    api.updateStudentDisplayName.mockResolvedValue({ display_name: "نام تازه" });
    render(<MemoryRouter><StudentLearningDashboard kind="home" /></MemoryRouter>);
    const field = await screen.findByLabelText("نام نمایشی شما");
    fireEvent.change(field, { target: { value: "نام تازه" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره" }));
    await screen.findByText("نام نمایشی ذخیره شد.");
    expect(api.updateStudentDisplayName).toHaveBeenCalledWith("نام تازه");
  });

  it("creates text content as a draft and only exposes published content to students", async () => {
    api.teacherCreateMaterial.mockResolvedValue({});
    renderAt("/teacher/workspace/classes/class-a", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.change(screen.getByLabelText("نوع محتوا"), { target: { value: "text" } });
    fireEvent.change(screen.getByLabelText("عنوان", { selector: "input" }), { target: { value: "قاعدهٔ تجوید" } });
    fireEvent.change(screen.getByLabelText("متن آموزشی"), { target: { value: "نمونهٔ متن" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره به‌صورت پیش‌نویس" }));
    await waitFor(() => expect(api.teacherCreateMaterial).toHaveBeenCalledWith("class-a", "session-a", expect.objectContaining({ kind: "text", body: "نمونهٔ متن" })));
    api.studentSessionMaterials.mockResolvedValue({ items: [{ material_id: "material-a", title: "متن منتشرشده", kind: "text", body: "متن" , status: "published", sort_order: 0}] });
    renderAt("/student/classes/class-a", null);
    await screen.findByText("متن منتشرشده");
    expect(api.studentSessionMaterials).toHaveBeenCalledWith("class-a", "session-a");
  });
});

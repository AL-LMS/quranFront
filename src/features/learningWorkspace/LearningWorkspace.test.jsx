import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentClassWorkspace, StudentLearningDashboard, TeacherClassWorkspace, TeacherLearningDashboard } from "./LearningWorkspace";
import { ThemeProvider } from "../../design-system/ThemeProvider";
import { formatIsoDatePersian } from "../analytics/jalaliDateRange";
import StudentDashboard from "../enrollment/StudentDashboard";

const api = vi.hoisted(() => ({
  teacherWorkspace: vi.fn(), teacherWorkspaceClass: vi.fn(), teacherWorkspaceRoster: vi.fn(), teacherWorkspaceSessions: vi.fn(),
  teacherCreateSession: vi.fn(), teacherUpdateSession: vi.fn(), teacherSetSessionStatus: vi.fn(),
  classEnrollmentRequests: vi.fn(), reviewEnrollmentRequest: vi.fn(),
  teacherSessionMaterials: vi.fn(), studentSessionMaterials: vi.fn(), teacherCreateMaterial: vi.fn(), teacherUploadMaterial: vi.fn(),
  teacherSetMaterialStatus: vi.fn(), teacherReorderMaterials: vi.fn(), teacherUpdateMaterial: vi.fn(),
  studentWorkspace: vi.fn(), studentWorkspaceClass: vi.fn(), studentClasses: vi.fn(), studentDisplayName: vi.fn(), updateStudentDisplayName: vi.fn(),
  teacherSessionAttendance: vi.fn(), teacherRecordAttendanceBulk: vi.fn(), teacherClassAttendanceSummary: vi.fn(),
  teacherRecordAttendance: vi.fn(),
  studentAttendance: vi.fn(), studentClassAttendance: vi.fn(),
  teacherClassGradebook: vi.fn(), studentClassGradebook: vi.fn(), studentReportCards: vi.fn(),
  teacherSetGradeWeights: vi.fn(), teacherStudentSkills: vi.fn(), teacherAddSkillAssessment: vi.fn(),
  teacherGenerateReportCard: vi.fn(), teacherPublishReportCard: vi.fn(),
  teacherStudentReportCards: vi.fn(),
  teacherAssignmentSummary: vi.fn(), studentAssignmentSummary: vi.fn(),
  teacherAssignments: vi.fn(), studentAssignments: vi.fn(), teacherAssignmentSubmissions: vi.fn(),
  teacherPublishAssignment: vi.fn(), teacherCreateAssignment: vi.fn(), teacherUpdateAssignment: vi.fn(),
  studentAssignmentSubmission: vi.fn(), studentSubmitAssignmentText: vi.fn(), studentUploadAssignment: vi.fn(),
  teacherReviewAssignment: vi.fn(), teacherAssignmentFileUrl: vi.fn(), studentAssignmentFileUrl: vi.fn(),
  teacherQuestionBanks: vi.fn(), teacherClassExams: vi.fn(), teacherExamAttempts: vi.fn(), teacherExamAttempt: vi.fn(), teacherExamAudioUrl: vi.fn(), studentClassExams: vi.fn(),
  teacherExamSummary: vi.fn(), studentExamSummary: vi.fn(), studentStartExam: vi.fn(), studentResumeExam: vi.fn(), studentSaveExamAnswer: vi.fn(), studentUploadExamAudio: vi.fn(), studentSubmitExam: vi.fn(), studentExamResult: vi.fn(),
  classMessages: vi.fn(), sendClassMessage: vi.fn(), notifications: vi.fn(), notificationUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn(), createAnnouncement: vi.fn(),
  teacherAnalytics: vi.fn(), teacherAnalyticsCsvUrl: vi.fn(), studentAnalytics: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({
  createGreenfield07HttpApi: () => api,
  greenfield07ErrorMessage: () => "درخواست انجام نشد.",
}));

const classRow = { class_id: "class-a", class_title: "روخوانی", course_title: "قرآن", owner_type: "teacher", start_date: "۱۴۰۵/۰۹/۲۰", end_date: "۱۴۰۵/۱۰/۲۰", enrolled_count: 2, session_count: 1 };
function renderAt(path, element) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/teacher/workspace/classes/:classId" element={<TeacherClassWorkspace />} /><Route path="/student/classes/:classId" element={<StudentClassWorkspace />} /></Routes>{element}</MemoryRouter></ThemeProvider>);
}
function renderStudentDashboard() {
  return render(<ThemeProvider><MemoryRouter initialEntries={["/student"]}><Routes><Route path="/student" element={<Outlet context={{ profile: { display_name: "آوا" } }} />}><Route index element={<StudentDashboard />} /></Route></Routes></MemoryRouter></ThemeProvider>);
}
function renderStudentClasses(path = "/student/classes") {
  return render(<ThemeProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/student/classes" element={<StudentLearningDashboard />} /></Routes></MemoryRouter></ThemeProvider>);
}

describe("Learning Workspace screens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherWorkspace.mockResolvedValue({ items: [classRow], class_count: 1, enrolled_count: 2 });
    api.teacherWorkspaceClass.mockResolvedValue({ ...classRow, capacity: 12, weekly_schedule: [{ day: "saturday", start: "10:00", end: "11:00" }], institution_name: null });
    api.teacherWorkspaceRoster.mockResolvedValue({ items: [{ account_id: "private-id", display_name: "آوا" }], total: 1 });
    api.teacherWorkspaceSessions.mockResolvedValue({ items: [{ session_id: "session-a", title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z", status: "scheduled", revision: 1 }] });
    api.classEnrollmentRequests.mockResolvedValue({ items: [] }); api.reviewEnrollmentRequest.mockResolvedValue({ status: "approved" });
    api.teacherSessionMaterials.mockResolvedValue({ items: [] });
    api.studentSessionMaterials.mockResolvedValue({ items: [] });
    api.studentWorkspace.mockResolvedValue({ items: [classRow], class_count: 1 });
    api.studentClasses.mockResolvedValue({ items: [], total: 0, limit: 12, offset: 0 });
    api.teacherAssignmentSummary.mockResolvedValue({ published: 0, draft: 0, classes: 1 });
    api.studentAssignmentSummary.mockResolvedValue({ available: 0, needs_work: 0 });
    api.teacherAssignments.mockResolvedValue({ items: [] });
    api.studentAssignments.mockResolvedValue({ items: [] });
    api.teacherAssignmentSubmissions.mockResolvedValue({ items: [] });
    api.studentAssignmentSubmission.mockResolvedValue({ attempts: [] });
    api.teacherQuestionBanks.mockResolvedValue({ items: [] });
    api.teacherClassExams.mockResolvedValue({ items: [] });
    api.teacherExamAttempts.mockResolvedValue({ items: [] });
    api.teacherExamAttempt.mockResolvedValue({ attempt: {}, questions: [] });
    api.teacherExamAudioUrl.mockImplementation((classId, examId, attemptId, questionId) => `/teacher/${classId}/${examId}/${attemptId}/${questionId}`);
    api.studentClassExams.mockResolvedValue({ items: [] });
    api.studentStartExam.mockResolvedValue({ attempt: { exam_id: "exam-a", exam_title: "آزمون", status: "in_progress", deadline_at: "2027-01-03T10:00:00Z" }, questions: [{ question_id: "q-a", kind: "essay", prompt: "پاسخ دهید", options: [], answer: null }] });
    api.studentResumeExam.mockResolvedValue({ attempt: { exam_id: "exam-a", exam_title: "آزمون", status: "in_progress", deadline_at: "2027-01-03T10:00:00Z" }, questions: [{ question_id: "q-a", kind: "essay", prompt: "پاسخ دهید", options: [], answer: null }] });
    api.studentSaveExamAnswer.mockResolvedValue({ saved: true }); api.studentSubmitExam.mockResolvedValue({ status: "submitted" });
    api.teacherExamSummary.mockResolvedValue({ draft: 0, published: 0, attempts_pending_review: 0 });
    api.studentExamSummary.mockResolvedValue({ available: 0, results: 0 });
    api.teacherAssignmentFileUrl.mockImplementation((a, s, n) => `/teacher/${a}/${s}/${n}`);
    api.studentAssignmentFileUrl.mockImplementation((a, s, n) => `/student/${a}/${s}/${n}`);
    api.studentAttendance.mockResolvedValue({ items: [], summary: { enrolled: 0, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 } });
    api.studentClassAttendance.mockResolvedValue({ items: [], summary: {} });
    api.teacherClassAttendanceSummary.mockResolvedValue({ sessions: [] });
    api.teacherClassGradebook.mockResolvedValue({ weights:{assignment:"70",exam:"30"}, students:[] });
    api.studentClassGradebook.mockResolvedValue({ weights:{assignment:"70",exam:"30"}, students:[] });
    api.studentReportCards.mockResolvedValue({ items:[] });
    api.teacherStudentSkills.mockResolvedValue({ items:[] });
    api.teacherStudentReportCards.mockResolvedValue({ items:[] });
    api.teacherSessionAttendance.mockResolvedValue({
      session: { status: "scheduled" }, can_record: true,
      summary: { enrolled: 1, recorded: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 1 },
      items: [{ enrollment_id: "enrollment-a", student_name: "آوا", attendance_status: "unrecorded", revision: null, note: null, history: [] }],
    });
    api.studentDisplayName.mockResolvedValue({ display_name: "آوا" });
    api.studentWorkspaceClass.mockResolvedValue({ ...classRow, sessions: [{ session_id: "session-a", title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z", status: "scheduled" }] });
    api.classMessages.mockResolvedValue({ items: [], page: 1, has_more: false, unread_count: 0 });
    api.sendClassMessage.mockResolvedValue({ id: "message-a" });
    api.notifications.mockResolvedValue({ items: [] }); api.notificationUnreadCount.mockResolvedValue({ unread_count: 0 });
    api.markNotificationRead.mockResolvedValue({ read: true }); api.markAllNotificationsRead.mockResolvedValue({ marked_read: 0 });
    api.createAnnouncement.mockResolvedValue({ id: "announcement-a" });
    api.teacherAnalytics.mockResolvedValue({ metrics: {}, classes: [], students: [] });
    api.teacherAnalyticsCsvUrl.mockReturnValue("/teacher-analytics.csv");
    api.studentAnalytics.mockResolvedValue({ metrics: {}, classes: [], upcoming_assignments: [], upcoming_exams: [] });
  });

  it("renders scoped accepted classes with Persian dates, schedule and authorized workspace links", async () => {
    api.studentClasses.mockResolvedValue({ items: [{ enrollment_id: "enrollment-a", class_id: "class-a", class_title: "کلاس تجوید", course_title: "تجوید", class_status: "scheduled", owner_type: "institution", institution_name: "مؤسسهٔ نمونه", teacher_name: "مربی نمونه", start_date: "2027-03-21", end_date: "2027-05-01", capacity: 18, weekly_schedule: [{ day_of_week: 0, starts_at: "16:30", ends_at: "17:15" }], next_session_title: "جلسهٔ آینده", next_session_starts_at: "2027-03-22T13:00:00+00:00" }], total: 1, limit: 12, offset: 0 });
    renderStudentClasses("/student/classes?owner_type=institution&search=تجوید");
    expect(await screen.findByRole("heading", { name: "کلاس تجوید" })).toBeInTheDocument();
    expect(screen.getByText("مؤسسهٔ نمونه", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/۱۶:۳۰ تا ۱۷:۱۵/)).toBeInTheDocument();
    expect(screen.getByText(/جلسهٔ آینده/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ورود به فضای کلاس" })).toHaveAttribute("href", "/__integration/g07-auth/student/classes/class-a");
    expect(api.studentClasses).toHaveBeenCalledWith({ search: "تجوید", owner_type: "institution", status: "", limit: 12, offset: 0 });
    fireEvent.change(screen.getByRole("combobox", { name: "فیلتر وضعیت کلاس" }), { target: { value: "cancelled" } });
    await waitFor(() => expect(api.studentClasses).toHaveBeenLastCalledWith({ search: "تجوید", owner_type: "institution", status: "cancelled", limit: 12, offset: 0 }));
  });

  it("keeps the empty My Classes discovery action visibly styled in the authenticated shell", async () => {
    renderStudentClasses();
    expect(await screen.findByRole("heading", { name: "هنوز کلاسی ندارید" })).toBeInTheDocument();
    const discovery = screen.getByRole("link", { name: "کشف دوره‌ها" });
    expect(discovery).toHaveAttribute("href", "/__integration/g07-auth/student/discovery");
    expect(discovery).toHaveClass("student-class-empty-action");
  });

  it("shows real teacher-owned or institution-assigned class data", async () => {
    render(<ThemeProvider><MemoryRouter><TeacherLearningDashboard /></MemoryRouter></ThemeProvider>);
    await screen.findByText("روخوانی");
    const classLink = screen.getByRole("link", { name: /روخوانی/ });
    expect(classLink).toHaveAttribute("href", "/__integration/g07-auth/teacher/workspace/classes/class-a");
    expect(within(classLink).getByText("ثبت‌نام در این کلاس")).toBeInTheDocument();
    expect(screen.getByText("کلاس مستقل شما")).toBeInTheDocument();
  });

  it("formats ISO class-range dates in the Persian calendar", async () => {
    api.teacherWorkspaceClass.mockResolvedValueOnce({ ...classRow, start_date: "2026-12-20", end_date: "2027-02-20" });
    renderAt("/teacher/workspace/classes/class-a?tab=overview", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getByText(`بازهٔ کلاس: ${formatIsoDatePersian("2026-12-20")} تا ${formatIsoDatePersian("2027-02-20")}`)).toBeInTheDocument();
  });

  it("lets a currently authorized teacher schedule and complete a class session", async () => {
    api.teacherCreateSession.mockResolvedValue({});
    api.teacherSetSessionStatus.mockResolvedValue({});
    renderAt("/teacher/workspace/classes/class-a?tab=overview", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getByText((_, element) => element.tagName === "P" && element.textContent.includes("شنبه، ۱۰:۰۰ تا ۱۱:۰۰"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "جلسه‌ها" }));
    fireEvent.click(screen.getByRole("button", { name: "افزودن جلسه" }));
    fireEvent.change(screen.getByLabelText("عنوان جلسه"), { target: { value: "جلسهٔ دوم" } });
    const selectCalendarDay = async (input) => {
      fireEvent.focus(input);
      const calendar = await screen.findByTestId("calendar-container");
      const day = within(calendar).getAllByRole("gridcell").find((cell) => cell.getAttribute("aria-disabled") !== "true");
      fireEvent.click(day);
    };
    await selectCalendarDay(screen.getAllByTestId("datepicker-input")[0]);
    fireEvent.change(screen.getByLabelText("ساعت شروع (تهران)"), { target: { value: "۱۰:۰۰" } });
    await selectCalendarDay(screen.getAllByTestId("datepicker-input")[1]);
    fireEvent.change(screen.getByLabelText("ساعت پایان (تهران)"), { target: { value: "۱۱:۰۰" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ جلسه" }));
    await waitFor(() => expect(api.teacherCreateSession).toHaveBeenCalledWith("class-a", expect.objectContaining({ title: "جلسهٔ دوم" })));
    await waitFor(() => expect(api.teacherWorkspaceSessions).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "ثبت برگزاری" }));
    await waitFor(() => expect(api.teacherSetSessionStatus).toHaveBeenCalledWith("class-a", "session-a", "completed", 1));
  });

  it("formats current weekly schedules with numeric weekday and Persian 24-hour time", async () => {
    api.teacherWorkspaceClass.mockResolvedValueOnce({ ...classRow, capacity: 12, weekly_schedule: [{ day_of_week: 0, starts_at: "09:30", ends_at: "10:45" }], institution_name: null });
    renderAt("/teacher/workspace/classes/class-a?tab=overview", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getByText((_, element) => element.tagName === "P" && element.textContent.includes("شنبه، ۰۹:۳۰ تا ۱۰:۴۵"))).toBeInTheDocument();
  });

  it("keeps enrollment review available only on an independently owned teacher class", async () => {
    api.classEnrollmentRequests.mockResolvedValue({ items: [{ id: "request-a", status: "pending", student_display_name: "آوا", submitted_at: "2026-12-16T08:00:00Z" }] });
    const { unmount } = renderAt("/teacher/workspace/classes/class-a?tab=enrollments", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(await screen.findByText("آوا")).toBeInTheDocument();
    expect(api.classEnrollmentRequests).toHaveBeenCalledWith("class-a");
    fireEvent.click(screen.getByRole("button", { name: "پذیرش" }));
    expect(await screen.findByRole("dialog", { name: "پذیرش درخواست ثبت‌نام؟" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تأیید پذیرش" }));
    await waitFor(() => expect(api.reviewEnrollmentRequest).toHaveBeenCalledWith("request-a", "approve", undefined));
    await screen.findByText("درخواست ثبت‌نام پذیرفته شد.");
    unmount();
    const requestCalls = api.classEnrollmentRequests.mock.calls.length;
    api.teacherWorkspaceClass.mockResolvedValueOnce({ ...classRow, owner_type: "institution", institution_name: "مؤسسهٔ نمونه" });
    const view = renderAt("/teacher/workspace/classes/class-a?tab=enrollments", null);
    await within(view.container).findByRole("heading", { name: "روخوانی" });
    expect(within(view.container).queryByRole("heading", { name: "درخواست‌های ثبت‌نام" })).not.toBeInTheDocument();
    expect(api.classEnrollmentRequests).toHaveBeenCalledTimes(requestCalls);
    view.unmount();
  });

  it("preserves unsaved attendance edits and marks them before refresh", async () => {
    renderAt("/teacher/workspace/classes/class-a?tab=attendance", null);
    fireEvent.change(await screen.findByRole("combobox", { name: "وضعیت آوا" }), { target: { value: "present" } });
    await screen.findByText("۱ تغییر ذخیره‌نشده");
    expect(screen.getByText("۱ تغییر ذخیره‌نشده")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تازه‌سازی" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "وضعیت آوا" })).toHaveValue("present");
  });

  it("shows an enrolled student's schedule without exposing the class roster", async () => {
    renderAt("/student/classes/class-a?tab=sessions", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(screen.getAllByText("جلسهٔ اول").length).toBeGreaterThan(0);
    expect(screen.queryByText(/ظرفیت:.*از/)).not.toBeInTheDocument();
    expect(api.teacherWorkspaceRoster).not.toHaveBeenCalled();
    expect(api.teacherQuestionBanks).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "آزمون‌ها" }));
    await screen.findByRole("heading", { name: "آزمون‌ها" });
    await waitFor(() => expect(api.studentClassExams).toHaveBeenCalledWith("class-a"));
  });

  it("keeps unrecorded attendance distinct and saves a correction through the bulk API", async () => {
    api.teacherRecordAttendanceBulk.mockResolvedValue({ items: [] });
    renderAt("/teacher/workspace/classes/class-a?tab=attendance", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    expect(await screen.findByRole("combobox", { name: "وضعیت آوا" })).toHaveValue("unrecorded");
    fireEvent.change(screen.getByLabelText("وضعیت آوا"), { target: { value: "present" } });
    await waitFor(() => expect(screen.getByLabelText("وضعیت آوا")).toHaveValue("present"));
    fireEvent.click(await screen.findByRole("button", { name: "ذخیرهٔ ۱ تغییر" }));
    await waitFor(() => expect(api.teacherRecordAttendanceBulk).toHaveBeenCalledWith("class-a", "session-a", [
      { enrollment_id: "enrollment-a", status: "present", note: null, expected_revision: null },
    ]));
  });

  it("shows a student's own attendance summary without loading a roster", async () => {
    api.studentAttendance.mockResolvedValue({
      items: [{ session_id: "session-a", class_title: "روخوانی", session_title: "جلسهٔ اول", starts_at: "2027-01-01T10:00:00Z", attendance_status: "late" }],
      summary: { enrolled: 1, recorded: 1, present: 0, absent: 0, late: 1, excused: 0, unrecorded: 0 },
    });
    renderStudentDashboard();
    expect(await screen.findByText("با تأخیر")).toBeInTheDocument();
    expect(api.studentAttendance).toHaveBeenCalledTimes(1);
  });

  it("shows a reviewable audio response without rendering a null answer and uses the scoped audio route", async () => {
    api.teacherClassExams.mockResolvedValue({ items: [{
      id: "exam-a", title: "آزمون روخوانی", status: "published", results_published: true,
      opens_at: "2027-01-01T10:00:00Z", closes_at: "2027-01-02T10:00:00Z", duration_minutes: 20,
      attempt_count: 1, pending_review_count: 0, graded_attempt_count: 1, question_count: 1,
    }] });
    api.teacherExamAttempts.mockResolvedValue({ items: [{ attempt_id: "attempt-a", status: "graded", total_score: "4" }] });
    api.teacherExamAttempt.mockResolvedValue({
      attempt: { attempt_id: "attempt-a", exam_title: "آزمون روخوانی", status: "graded" },
      questions: [{ question_id: "question-a", prompt: "آیه را بخوانید", kind: "audio_recitation", answer: null, answer_id: "answer-a", points: "5" }],
    });
    renderAt("/teacher/workspace/classes/class-a?tab=exams", null);
    await screen.findByRole("heading", { name: "آزمون‌ها" });
    fireEvent.click(await screen.findByRole("button", { name: "بررسی پاسخ" }));
    expect(await screen.findByRole("dialog", { name: "بررسی پاسخ‌ها" })).toBeInTheDocument();
    expect(screen.getByText("پاسخ: پاسخ صوتی برای بازبینی")).toBeInTheDocument();
    expect(screen.queryByText("پاسخ: null")).not.toBeInTheDocument();
    const audio = screen.getByLabelText("پاسخ صوتی قرآن‌آموز");
    expect(audio).toHaveAttribute("src", "/teacher/class-a/exam-a/attempt-a/question-a");
    expect(api.teacherExamAudioUrl).toHaveBeenCalledWith("class-a", "exam-a", "attempt-a", "question-a");
  });

  it("shows the student's released exam score and feedback with a clear denominator", async () => {
    api.studentClassExams.mockResolvedValue({ items: [{ id: "exam-result", title: "آزمون تجوید", status: "published", results_published: true, opens_at: "2027-01-01T10:00:00Z", closes_at: "2027-01-02T10:00:00Z", duration_minutes: 20, attempt_id: "attempt-result", attempt_status: "graded", question_count: 1 }] });
    api.studentExamResult.mockResolvedValue({ exam_title: "آزمون تجوید", score: "17.4", questions: [{ prompt: "پرسش نمونه", points: "20", awarded_score: "17.4", feedback: "پاسخ خوبی بود" }] });
    renderAt("/student/classes/class-a?tab=exams", null);
    fireEvent.click(await screen.findByRole("button", { name: "مشاهدهٔ نتیجه" }));
    expect(await screen.findAllByText(/۱۷٫۴ از ۲۰/)).toHaveLength(2);
    expect(screen.getByText(/پاسخ خوبی بود/)).toBeInTheDocument();
    expect(api.studentExamResult).toHaveBeenCalledWith("exam-result");
  });

  it("shows a released zero assignment score instead of hiding it", async () => {
    api.studentAssignments.mockResolvedValue({ items: [{ assignment_id: "assignment-zero", title: "تمرین صفر", instructions: "بازخورد ثبت‌شده", deadline: "2027-01-03T10:00:00Z", max_score: "20", score: "0", status: "published" }] });
    renderAt("/student/classes/class-a?tab=assignments", null);
    expect((await screen.findAllByText(/۰ از ۲۰/)).length).toBeGreaterThan(0);
  });

  it("loads protected material audio duration and playback position without retaining a pooled event", async () => {
    api.studentSessionMaterials.mockResolvedValue({ items: [{ material_id: "material-a", kind: "audio", title: "نمونهٔ صوتی", has_file: true, filename: "sample.wav" }] });
    renderAt("/student/classes/class-a?tab=materials", <StudentClassWorkspace />);
    const [audio] = await screen.findAllByLabelText("پخش نمونهٔ صوتی");
    Object.defineProperty(audio, "duration", { configurable: true, value: 80 });
    fireEvent.canPlay(audio);
    expect(await screen.findByText("زمان پخش: ۰:۰۰ از ۱:۲۰")).toBeInTheDocument();
    Object.defineProperty(audio, "currentTime", { configurable: true, value: 20 });
    fireEvent.timeUpdate(audio);
    expect(screen.getByText("زمان پخش: ۰:۲۰ از ۱:۲۰")).toBeInTheDocument();
  });

  it("confirms exam start and final submission while waiting for the latest answer autosave", async () => {
    const now = Date.now();
    api.studentClassExams.mockResolvedValue({ items: [{ id: "exam-a", title: "آزمون", instructions: "آرام پاسخ دهید", status: "published", opens_at: new Date(now - 60_000).toISOString(), closes_at: new Date(now + 3_600_000).toISOString(), duration_minutes: 20, question_count: 1, attempt_id: null }] });
    api.studentStartExam.mockResolvedValue({ attempt: { exam_id: "exam-a", exam_title: "آزمون", status: "in_progress", deadline_at: new Date(now + 1_000_000).toISOString() }, questions: [{ question_id: "q-a", kind: "essay", prompt: "پاسخ دهید", options: [], answer: null }] });
    renderAt("/student/classes/class-a?tab=exams", null);
    fireEvent.click(await screen.findByRole("button", { name: "شروع آزمون" }));
    expect(await screen.findByRole("alertdialog", { name: "شروع آزمون؟" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "شروع آزمون؟" })).getByRole("button", { name: "شروع آزمون" }));
    await waitFor(() => expect(api.studentStartExam).toHaveBeenCalledWith("class-a", "exam-a"));
    fireEvent.change(await screen.findByLabelText("پاسخ"), { target: { value: "پاسخ ذخیره‌شونده" } });
    await waitFor(() => expect(api.studentSaveExamAnswer).toHaveBeenCalledWith("class-a", "exam-a", "q-a", "پاسخ ذخیره‌شونده"));
    fireEvent.click(screen.getByRole("button", { name: "ثبت نهایی آزمون" }));
    expect(await screen.findByRole("alertdialog", { name: "ثبت نهایی پاسخ‌های آزمون؟" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ثبت نهایی" }));
    await waitFor(() => expect(api.studentSubmitExam).toHaveBeenCalledWith("class-a", "exam-a"));
  });

  it("creates and publishes a class assignment through the real API adapter", async () => {
    api.teacherCreateAssignment.mockResolvedValue({ assignment_id: "assignment-a" });
    api.teacherAssignments.mockResolvedValueOnce({ items: [] }).mockResolvedValue({ items: [{
      assignment_id: "assignment-a", class_id: "class-a", title: "تمرین صوتی", instructions: "آیه را بخوانید",
      deadline: "2027-01-03T10:00:00Z", max_score: "20", status: "draft", revision: 1,
    }] });
    api.teacherPublishAssignment.mockResolvedValue({ status: "published" });
    renderAt("/teacher/workspace/classes/class-a?tab=assignments", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.click(await screen.findByRole("button", { name: "افزودن تکلیف" }));
    fireEvent.change(screen.getAllByLabelText("عنوان").at(-1), { target: { value: "تمرین صوتی" } });
    fireEvent.change(screen.getByLabelText("راهنمای تکلیف"), { target: { value: "آیه را بخوانید" } });
    fireEvent.change(screen.getByLabelText("مهلت ارسال"), { target: { value: "2027-01-03T10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" }));
    await waitFor(() => expect(api.teacherCreateAssignment).toHaveBeenCalledWith("class-a", expect.objectContaining({ title: "تمرین صوتی", max_score: 20 })));
    fireEvent.click(await screen.findByRole("button", { name: "انتشار" }));
    await waitFor(() => expect(api.teacherPublishAssignment).toHaveBeenCalledWith("class-a", "assignment-a", 1));
  });

  it("keeps assignment history and offers resubmission only after a revision request", async () => {
    api.studentAssignments.mockResolvedValue({ items: [{
      assignment_id: "assignment-a", title: "تمرین", instructions: "پاسخ دهید", deadline: "2027-01-03T10:00:00Z",
      max_score: "20", status: "published", submission_status: "revision_requested",
    }] });
    api.studentAssignmentSubmission.mockResolvedValue({ attempts: [{ submission_id: "submission-a", attempt_number: 1, kind: "text", text_response: "پاسخ اول", status: "revision_requested", feedback: "دوباره بخوانید" }] });
    api.studentSubmitAssignmentText.mockResolvedValue({ attempt_number: 2 });
    renderAt("/student/classes/class-a?tab=assignments", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.click(await screen.findByRole("button", { name: "پاسخ و تاریخچه" }));
    expect(await screen.findByText("بازخورد مربی: دوباره بخوانید")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("پاسخ"), { target: { value: "پاسخ دوم" } });
    fireEvent.click(screen.getByRole("button", { name: "ارسال پاسخ" }));
    fireEvent.click(await screen.findByRole("button", { name: "تأیید و ارسال" }));
    await waitFor(() => expect(api.studentSubmitAssignmentText).toHaveBeenCalledWith("class-a", "assignment-a", "پاسخ دوم"));
  });

  it("keeps file upload available when browser audio recording is unsupported", async () => {
    api.studentAssignments.mockResolvedValue({ items: [{ assignment_id: "assignment-a", title: "تمرین صوتی", instructions: "بخوانید", deadline: "2027-01-03T10:00:00Z", max_score: "20", status: "published" }] });
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
    vi.stubGlobal("MediaRecorder", undefined);
    try {
      renderAt("/student/classes/class-a?tab=assignments", null);
      await screen.findByRole("heading", { name: "روخوانی" });
      fireEvent.click(await screen.findByRole("button", { name: "پاسخ و تاریخچه" }));
      fireEvent.change(await screen.findByLabelText("نوع پاسخ"), { target: { value: "audio" } });
      fireEvent.click(screen.getByRole("button", { name: "ضبط پاسخ صوتی" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("ضبط صوت در این مرورگر پشتیبانی نمی‌شود");
      expect(screen.getByLabelText("بارگذاری فایل پاسخ")).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      if (descriptor) Object.defineProperty(navigator, "mediaDevices", descriptor);
      else delete navigator.mediaDevices;
    }
  });

  it("explains microphone permission denial and leaves audio upload available", async () => {
    api.studentAssignments.mockResolvedValue({ items: [{ assignment_id: "assignment-a", title: "تمرین صوتی", instructions: "بخوانید", deadline: "2027-01-03T10:00:00Z", max_score: "20", status: "published" }] });
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockRejectedValue(Object.assign(new Error("denied"), { name: "NotAllowedError" })) } });
    vi.stubGlobal("MediaRecorder", class { static isTypeSupported() { return false; } });
    try {
      renderAt("/student/classes/class-a?tab=assignments", null);
      await screen.findByRole("heading", { name: "روخوانی" });
      fireEvent.click(await screen.findByRole("button", { name: "پاسخ و تاریخچه" }));
      fireEvent.change(await screen.findByLabelText("نوع پاسخ"), { target: { value: "audio" } });
      fireEvent.click(screen.getByRole("button", { name: "ضبط پاسخ صوتی" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("دسترسی میکروفون داده نشد");
      expect(screen.getByLabelText("بارگذاری فایل پاسخ")).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      if (descriptor) Object.defineProperty(navigator, "mediaDevices", descriptor);
      else delete navigator.mediaDevices;
    }
  });

  it("supports saving one student's attendance independently", async () => {
    api.teacherRecordAttendance.mockResolvedValue({ revision: 1 });
    renderAt("/teacher/workspace/classes/class-a?tab=attendance", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.change(await screen.findByRole("combobox", { name: "وضعیت آوا" }), { target: { value: "late" } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "وضعیت آوا" })).toHaveValue("late"));
    fireEvent.click(await screen.findByRole("button", { name: "ثبت این مورد" }));
    await waitFor(() => expect(api.teacherRecordAttendance).toHaveBeenCalledWith("class-a", "session-a", "enrollment-a", {
      status: "late", note: null, expected_revision: null,
    }));
  });

  it("keeps profile actions in shared navigation instead of repeating account summary on the dashboard", async () => {
    renderStudentDashboard();
    expect(await screen.findByRole("heading", { name: /خوش آمدید/ })).toBeInTheDocument();
    expect(screen.queryByText("نام نمایشی")).not.toBeInTheDocument();
    expect(api.updateStudentDisplayName).not.toHaveBeenCalled();
  });

  it("creates text content as a draft and only exposes published content to students", async () => {
    api.teacherCreateMaterial.mockResolvedValue({});
    renderAt("/teacher/workspace/classes/class-a?tab=materials", null);
    await screen.findByRole("heading", { name: "روخوانی" });
    fireEvent.change(screen.getByLabelText("نوع محتوا"), { target: { value: "text" } });
    fireEvent.change(screen.getByLabelText("عنوان", { selector: "input" }), { target: { value: "قاعدهٔ تجوید" } });
    fireEvent.change(screen.getByLabelText("متن آموزشی"), { target: { value: "نمونهٔ متن" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره به‌صورت پیش‌نویس" }));
    await waitFor(() => expect(api.teacherCreateMaterial).toHaveBeenCalledWith("class-a", "session-a", expect.objectContaining({ kind: "text", body: "نمونهٔ متن" })));
    api.studentSessionMaterials.mockResolvedValue({ items: [{ material_id: "material-a", title: "متن منتشرشده", kind: "text", body: "متن" , status: "published", sort_order: 0}] });
    renderAt("/student/classes/class-a?tab=materials", null);
    await screen.findByText("متن منتشرشده");
    expect(api.studentSessionMaterials).toHaveBeenCalledWith("class-a", "session-a");
  });
});

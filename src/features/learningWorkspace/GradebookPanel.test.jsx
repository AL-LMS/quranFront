import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import GradebookPanel from "./GradebookPanel";

const api = vi.hoisted(() => ({
  teacherClassGradebook: vi.fn(), studentClassGradebook: vi.fn(), studentReportCards: vi.fn(),
  teacherSetGradeWeights: vi.fn(), teacherStudentSkills: vi.fn(), teacherAddSkillAssessment: vi.fn(),
  teacherGenerateReportCard: vi.fn(), teacherPublishReportCard: vi.fn(),
  teacherStudentReportCards: vi.fn(),
}));
vi.mock("../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "خطا" }));

describe("GradebookPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.teacherClassGradebook.mockResolvedValue({ weights:{assignment:"70",exam:"30"}, students:[{account_id:"s1",display_name:"قرآن‌آموز نمونه",grade_status:"incomplete",academic_score_20:null,categories:[{category:"assignment",mean_20:"0.00",items:[{source_id:"a1",title:"تکلیف اول",status:"graded",score_20:"0.00"}]},{category:"exam",mean_20:null,items:[{source_id:"e1",title:"آزمون",status:"unpublished",score_20:null}]}]}] });
    api.studentClassGradebook.mockResolvedValue({ students:[] });
    api.studentReportCards.mockResolvedValue({ items:[] });
    api.teacherStudentReportCards.mockResolvedValue({ items:[] });
    api.teacherStudentSkills.mockResolvedValue({ items:[] });
  });

  it("keeps a graded zero distinct from a missing final score and unpublished exam", async () => {
    render(<MemoryRouter><GradebookPanel audience="teacher" classId="class1" /></MemoryRouter>);
    expect((await screen.findAllByText(/۰ از ۲۰/)).length).toBeGreaterThan(0);
    expect(screen.getByText("نتیجه منتشر نشده")).toBeInTheDocument();
    expect(screen.getByText("نمرهٔ نهایی کامل نیست")).toBeInTheDocument();
  });

  it("requires explicit review before publishing a versioned report", async () => {
    api.teacherGenerateReportCard.mockResolvedValue({ id:"r1",version:2,state:"draft",snapshot:{academic_score_20:null} });
    api.teacherPublishReportCard.mockResolvedValue({ id:"r1",version:2,state:"published",snapshot:{academic_score_20:null} });
    render(<MemoryRouter><GradebookPanel audience="teacher" classId="class1" /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name:"ساخت پیش‌نویس کارنامه" }));
    expect(await screen.findByText("بازبینی کارنامهٔ نسخهٔ 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name:"بازبینی و انتشار کارنامه" }));
    await waitFor(() => expect(api.teacherPublishReportCard).toHaveBeenCalledWith("r1"));
  });

  it("opens the linked learner on its paginated gradebook page", async () => {
    api.teacherClassGradebook.mockResolvedValueOnce({ weights:{assignment:"70",exam:"30"}, students:Array.from({ length: 7 }, (_, index) => ({
      account_id:`s${index + 1}`, display_name:`قرآن‌آموز ${index + 1}`, grade_status:"incomplete", academic_score_20:null, categories:[],
    })) });
    render(<MemoryRouter initialEntries={["/?tab=gradebook&student_id=s7"]}><GradebookPanel audience="teacher" classId="class1" /></MemoryRouter>);
    expect(await screen.findByText("قرآن‌آموز 7")).toBeInTheDocument();
    expect(screen.queryByText("قرآن‌آموز 1")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "صفحه‌های قرآن‌آموزان" })).toHaveTextContent("۶–۷ از ۷ قرآن‌آموز");
  });
});

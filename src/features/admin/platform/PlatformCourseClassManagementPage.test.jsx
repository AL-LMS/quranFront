import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformCourseClassManagementPage from "./PlatformCourseClassManagementPage";

const api = vi.hoisted(() => ({
  platformCourses: vi.fn(), platformCourse: vi.fn(), platformClasses: vi.fn(), platformClass: vi.fn(),
  platformCoursePublications: vi.fn(), platformCoursePublication: vi.fn(), reviewCoursePublication: vi.fn(), profile: vi.fn(),
}));
vi.mock("../../authV2/greenfield07HttpApi", () => ({ createGreenfield07HttpApi: () => api, greenfield07ErrorMessage: () => "خطای دریافت اطلاعات" }));

const course={id:"course-a",title:"آموزش تجوید",owner_type:"institution",institution_id:"inst-a",institution_name:"مؤسسه نور",category:"تجوید",status:"published",publication_status:"not_submitted",created_at:"2026-12-01T10:00:00Z",revision:2,class_count:2,enrollment_count:12};
const classRow={id:"class-a",course_id:"course-a",title:"کلاس مقدماتی",course_title:"آموزش تجوید",owner_type:"institution",institution_id:"inst-a",institution_name:"مؤسسه نور",status:"scheduled",start_date:"2026-12-01",end_date:"2027-01-01",capacity:20,enrollment_count:12};

describe("platform course and class management",()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    api.profile.mockResolvedValue({ account_id: "platform-admin-a" });
    api.platformCourses.mockResolvedValue({items:[course],total:1,pages:1,summary:{total:10,draft:2,published:8,pending_review:1,publicly_visible:4}});
    api.platformCourse.mockResolvedValue({...course,classes:[{...classRow}],publication_history:[]});
    api.platformClasses.mockResolvedValue({items:[classRow],total:1,pages:1,summary:{total:4,scheduled:3,draft:1,cancelled:0,capacity:70,enrollments:30}});
    api.platformClass.mockResolvedValue({...classRow,session_count:3,attendance_records:24,weekly_schedule:[{day_of_week:1}]});
    api.platformCoursePublications.mockResolvedValue({items:[],total:0,pages:0,summary:{pending:0,approved:1,rejected:0,revoked:0}});
    api.platformCoursePublication.mockResolvedValue({...course,publication_status:"pending",revision:2,publication_history:[{id:"event-a",course_revision:2,event_type:"submitted",category:"تجوید",created_at:"2026-12-01T10:00:00Z"}]});
    api.reviewCoursePublication.mockResolvedValue({event_type:"approved"});
  });

  it("loads course summary, preserves server filters and opens related publication details",async()=>{
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/platform/courses?search=تجوید"]}><PlatformCourseClassManagementPage kind="courses"/></MemoryRouter>);
    expect((await screen.findAllByText("آموزش تجوید")).length).toBeGreaterThan(0);
    expect(api.platformCourses).toHaveBeenCalledWith(expect.objectContaining({search:"تجوید",page:1,page_size:20}));
    fireEvent.click(screen.getAllByRole("button",{name:"آموزش تجوید"})[0]);
    expect(await screen.findByRole("dialog",{name:"جزئیات دوره"})).toBeInTheDocument();
    expect(screen.getByText("نمایش عمومی فعلی")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"کلاس‌ها"}));
    expect(await screen.findByText("مشاهدهٔ جزئیات کلاس")).toBeInTheDocument();
  });

  it("renders real class capacity, enrollment and schedule details",async()=>{
    render(<MemoryRouter><PlatformCourseClassManagementPage kind="classes"/></MemoryRouter>);
    expect((await screen.findAllByText("کلاس مقدماتی")).length).toBeGreaterThan(0);
    expect(screen.getByText("ظرفیت کل")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button",{name:"کلاس مقدماتی"})[0]);
    expect(await screen.findByRole("dialog",{name:"جزئیات کلاس"})).toBeInTheDocument();
    expect(screen.getByText("سوابق حضور ثبت‌شده")).toBeInTheDocument();
  });

  it("keeps review submission read-only until feedback is supplied and confirms decisions",async()=>{
    api.platformCoursePublications.mockResolvedValue({items:[{...course,course_id:course.id,event_id:"event-a",course_status:"published",event_type:"rejected"}],total:1,pages:1,summary:{pending:0,approved:0,rejected:1,revoked:0}});
    api.platformCoursePublication.mockResolvedValue({...course,publication_status:"pending",revision:2,publication_history:[{id:"event-a",course_revision:2,event_type:"submitted",category:"تجوید",created_at:"2026-12-01T10:00:00Z"}]});
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/platform/courses?view=review"]}><PlatformCourseClassManagementPage kind="courses"/></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button",{name:"آموزش تجوید"}))[0]);
    await screen.findByRole("dialog",{name:"جزئیات دوره"});
    expect(api.platformCoursePublications).toHaveBeenCalled();
    expect(screen.getAllByText("نیازمند اصلاح").length).toBeGreaterThan(0);
    expect(screen.getAllByText("فعال آموزشی").length).toBeGreaterThan(0);
    const feedback=screen.getByLabelText("بازخورد بررسی");
    const reject=screen.getByRole("button",{name:"رد با بازخورد"});
    expect(reject).toBeDisabled();
    fireEvent.change(feedback,{target:{value:"معرفی عمومی را اصلاح کنید"}});
    fireEvent.click(reject);
    fireEvent.click(screen.getByRole("button",{name:"ثبت رد"}));
    await waitFor(()=>expect(api.reviewCoursePublication).toHaveBeenCalledWith("course-a","reject","معرفی عمومی را اصلاح کنید",expect.any(String)));
  });

  it("reuses the same actor/course/decision/payload key after an uncertain committed response",async()=>{
    api.platformCoursePublications.mockResolvedValue({items:[{...course,course_id:course.id,event_id:"event-a",course_status:"published",event_type:"rejected"}],total:1,pages:1,summary:{pending:1,approved:0,rejected:0,revoked:0}});
    api.platformCoursePublication.mockResolvedValue({...course,publication_status:"pending",revision:2,publication_history:[{id:"event-a",course_revision:2,event_type:"submitted",category:"تجوید",created_at:"2026-12-01T10:00:00Z"}]});
    api.reviewCoursePublication.mockRejectedValueOnce({status:0,code:"network_error"}).mockResolvedValueOnce({event_type:"rejected"});
    render(<MemoryRouter initialEntries={["/__integration/g08-admin/platform/courses?view=review"]}><PlatformCourseClassManagementPage kind="courses"/></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole("button",{name:"آموزش تجوید"}))[0]);
    await screen.findByRole("dialog",{name:"جزئیات دوره"});
    fireEvent.change(screen.getByLabelText("بازخورد بررسی"),{target:{value:"  معرفی را اصلاح کنید  "}});
    fireEvent.click(screen.getByRole("button",{name:"رد با بازخورد"}));
    fireEvent.click(screen.getByRole("button",{name:"ثبت رد"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("خطای دریافت اطلاعات");
    let retry;
    await waitFor(()=>{ retry=screen.getByRole("button",{name:"ثبت رد"}); expect(retry).toBeEnabled(); });
    fireEvent.click(retry);
    await waitFor(()=>expect(api.reviewCoursePublication).toHaveBeenCalledTimes(2));
    const first = api.reviewCoursePublication.mock.calls[0];
    const second = api.reviewCoursePublication.mock.calls[1];
    expect(first.slice(0,3)).toEqual(["course-a","reject","معرفی را اصلاح کنید"]);
    expect(second.slice(0,3)).toEqual(first.slice(0,3));
    expect(second[3]).toBe(first[3]);
  });

  it("shows server errors with a retry instead of substituting synthetic records",async()=>{
    api.platformClasses.mockRejectedValueOnce(new Error("unavailable"));
    render(<MemoryRouter><PlatformCourseClassManagementPage kind="classes"/></MemoryRouter>);
    expect(await screen.findByText("دریافت فهرست ممکن نشد")).toBeInTheDocument();
    expect(screen.getByText("خطای دریافت اطلاعات")).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"تلاش دوباره"})).toBeEnabled();
  });
});

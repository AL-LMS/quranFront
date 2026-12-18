import { authenticatedRootFromPathname } from "../publicExperience/publicExperienceGate";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import { EmptyState, ErrorState, PageHeader, Skeleton } from "../../design-system/adminComponents";
import { CommunicationCenter } from "../communication/CommunicationCenter";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./studentCommunication.css";

const api = createGreenfield07HttpApi();
const ROOT = typeof window !== "undefined" ? authenticatedRootFromPathname(window.location.pathname) : "/__integration/g07-auth";

export default function StudentCommunicationPage() {
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setState((old) => ({ ...old, loading: true, error: "" }));
    api.studentWorkspace().then((data) => { if (active) setState({ loading: false, items: data.items || [], error: "" }); })
      .catch((failure) => { if (active) setState({ loading: false, items: [], error: greenfield07ErrorMessage(failure) }); });
    return () => { active = false; };
  }, [retry]);
  return <main className="student-communication-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="ارتباط در کلاس‌های شما" title="گفت‌وگو و اعلان‌ها" description="پیام‌های کلاس‌های پذیرفته‌شده و تاریخچهٔ اعلان‌های حساب خود را از اینجا دنبال کنید." />
    <section className="student-communication-classes"><header><ForumOutlined aria-hidden="true" /><div><h2>گفت‌وگوی کلاس</h2><p>برای مشاهدهٔ گفت‌وگوی هر کلاس، وارد همان فضای مجاز شوید.</p></div></header>
      {state.loading && <Skeleton lines={3} label="در حال دریافت کلاس‌های شما" />}
      {state.error && <ErrorState title="کلاس‌ها دریافت نشدند" description={state.error} onRetry={() => setRetry((value) => value + 1)} retrying={state.loading} />}
      {!state.loading && !state.error && (state.items.length ? <div className="student-communication-class-list">{state.items.map((item) => <Link key={item.class_id} to={`${ROOT}/student/classes/${encodeURIComponent(item.class_id)}?tab=communication`}><strong>{item.class_title}</strong><span>{item.course_title}</span><b>ورود به گفت‌وگو</b></Link>)}</div> : <EmptyState title="کلاس پذیرفته‌شده‌ای ندارید" description="پس از پذیرفته‌شدن ثبت‌نام، گفت‌وگوی کلاس از اینجا در دسترس می‌شود." action={<Link className="al-button" to={`${ROOT}/student/discovery`}>کشف دوره‌ها</Link>} />)}
    </section>
    <section className="student-communication-notifications"><h2>تاریخچهٔ اعلان‌ها</h2><CommunicationCenter role="student" standalone /></section>
  </main>;
}

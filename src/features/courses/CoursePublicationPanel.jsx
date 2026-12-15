import { useEffect, useState } from "react";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import { StatusBadge } from "../../design-system/adminComponents";
import "./coursePublicationPanel.css";

const api = createGreenfield07HttpApi();
const labels = { not_submitted: ["ارسال نشده", "neutral"], pending: ["در انتظار بررسی", "warning"], approved: ["تأییدشده", "positive"], rejected: ["نیازمند اصلاح", "danger"], revoked: ["انتشار لغوشده", "danger"] };

export default function CoursePublicationPanel({ course, owner }) {
  const [state, setState] = useState(null);
  const [category, setCategory] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fetchState = owner === "teacher" ? api.teacherCoursePublication : api.adminCoursePublication;
  const submitState = owner === "teacher" ? api.submitTeacherCoursePublication : api.submitAdminCoursePublication;
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    fetchState(course.id).then((value) => {
      if (!active) return;
      setState(value);
      setCategory(value.category || "");
      setSummary(value.public_summary || "");
    }).catch((failure) => { if (active) setError(greenfield07ErrorMessage(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [course.id, course.revision, fetchState]);

  async function submit(event) {
    event.preventDefault();
    if (busy || course.status !== "published") return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await submitState(course.id, { category, public_summary: summary, expected_revision: course.revision });
      setState(result); setNotice("درخواست بررسی عمومی برای نسخهٔ فعلی دوره ثبت شد.");
    } catch (failure) { setError(failure?.status === 409 ? "دوره تغییر کرده یا درخواست دیگری در حال بررسی است. وضعیت را تازه‌سازی کنید." : greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  const currentStatus = state?.event_type || "not_submitted";
  const [statusLabel, tone] = labels[currentStatus] || labels.not_submitted;
  const staleApproval = currentStatus === "approved" && Number(state?.course_revision || state?.approved_revision) !== Number(course.revision);
  return <section className="course-publication-panel" aria-labelledby="course-publication-title" dir="rtl">
    <header><div><span className="g08-kicker">کاتالوگ عمومی</span><h3 id="course-publication-title">درخواست انتشار دوره</h3></div>{!loading && <StatusBadge tone={staleApproval ? "warning" : tone}>{staleApproval ? "نسخهٔ جدید نیازمند بررسی است" : statusLabel}</StatusBadge>}</header>
    {loading ? <p role="status">در حال دریافت وضعیت انتشار…</p> : <>
      {error && <p className="course-publication-error" role="alert">{error}</p>}
      {error && <button className="course-publication-retry" type="button" onClick={() => {
        setLoading(true); setError("");
        fetchState(course.id).then((value) => { setState(value); setCategory(value.category || ""); setSummary(value.public_summary || ""); })
          .catch((failure) => setError(greenfield07ErrorMessage(failure))).finally(() => setLoading(false));
      }}>تلاش دوباره برای دریافت وضعیت</button>}
      {notice && <p className="course-publication-notice" role="status">{notice}</p>}
      {state?.feedback && <div className="course-publication-feedback"><strong>بازخورد مدیر سامانه</strong><p>{state.feedback}</p></div>}
      {state?.event_type === "pending" && <p className="course-publication-help">درخواست برای بررسی ارسال شده است. تا پایان بررسی، دوره در فهرست عمومی نمایش داده نمی‌شود.</p>}
      {course.status !== "published" && <p className="course-publication-help">برای ارسال، ابتدا وضعیت چرخهٔ آموزشی دوره را «منتشرشده» کنید. این وضعیت جدا از تأیید انتشار عمومی است.</p>}
      <form onSubmit={submit}>
        <label>دسته‌بندی عمومی<input value={category} onChange={(event) => setCategory(event.target.value)} maxLength={80} required /></label>
        <label>معرفی عمومی<textarea value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={1000} rows={3} /></label>
        <small>فقط این معرفی عمومی و عنوان دوره بررسی می‌شود؛ توضیحات داخلی و محتوای آموزشی عمومی نمی‌شوند.</small>
        <button type="submit" disabled={busy || loading || Boolean(error) || course.status !== "published" || currentStatus === "pending"}>{busy ? "در حال ارسال…" : currentStatus === "rejected" ? "ارسال دوباره برای بررسی" : staleApproval || currentStatus === "revoked" ? "ارسال نسخهٔ اصلاح‌شده" : "ارسال برای بررسی"}</button>
      </form>
    </>}
  </section>;
}

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import ScoreValue from "../../design-system/ScoreValue";

const api = createGreenfield07HttpApi();
function useResource(loader, dependencies = []) {
  const [state,setState]=useState({loading:true,data:null,error:""});
  // Callers provide the resource identity (class, student and refresh version).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const refresh=useCallback(async()=>{setState((old)=>({...old,loading:true,error:""}));try{setState({loading:false,data:await loader(),error:""});}catch(error){setState({loading:false,data:null,error:greenfield07ErrorMessage(error)});}},dependencies);
  useEffect(()=>{refresh();},[refresh]);
  return {...state,refresh};
}

const SKILLS = [["reading","خواندن"],["fluency","روان‌خوانی"],["tajweed","تجوید"],["memorization","حفظ"],["articulation","مخارج حروف"]];
const STATUS = { graded:"ارزیابی‌شده", missing:"ثبت‌نشده", ungraded:"در انتظار نمره", submitted:"در انتظار بررسی", pending:"در انتظار", unpublished:"نتیجه منتشر نشده", revision_requested:"نیازمند اصلاح" };

function SkillHistory({ classId, studentId, refreshKey }) {
  const state = useResource(() => api.teacherStudentSkills(classId, studentId), [classId, studentId, refreshKey]);
  return <div className="gradebook-history">{state.loading ? <p role="status">در حال دریافت سابقه…</p> : state.error ? <p role="alert">{state.error}</p> : state.data?.items?.map((row) => <p key={row.id}><b>{SKILLS.find(([id])=>id===row.skill)?.[1] || row.skill}</b>{row.score_20 != null && <> · <ScoreValue value={row.score_20} /></>}{row.feedback && ` · ${row.feedback}`}</p>)}</div>;
}

function ReportHistory({ classId, studentId, refreshKey, onSelect }) {
  const state=useResource(()=>api.teacherStudentReportCards(classId,studentId),[classId,studentId,refreshKey]);
  return <div className="gradebook-history"><h4>نسخه‌های کارنامه</h4>{state.loading&&<p role="status">در حال دریافت نسخه‌ها…</p>}{state.error&&<p role="alert">{state.error}</p>}{state.data?.items?.length===0&&<p>هنوز پیش‌نویسی ساخته نشده است.</p>}{state.data?.items?.map((row)=><button type="button" className="learning-secondary" key={row.id} onClick={()=>onSelect(row)}>{`نسخهٔ ${row.version} · ${row.state==="published"?"منتشرشده":"پیش‌نویس"}`}</button>)}</div>;
}

function ScoreProgress({ categories }) {
  const rows = categories.flatMap((category)=>category.items.map((item)=>({ ...item, category:category.category })))
    .filter((item)=>item.score_20 != null && item.recorded_at).sort((a,b)=>new Date(a.recorded_at)-new Date(b.recorded_at));
  if (!rows.length) return <p className="gradebook-chart-empty">برای نمودار، دست‌کم یک نمرهٔ منتشرشده با تاریخ لازم است.</p>;
  const points=rows.map((row,index)=>({x:rows.length===1?150:12+index*(276/(rows.length-1)),y:124-(Number(row.score_20)/20)*108,row}));
  return <figure className="gradebook-progress"><figcaption>روند نمره‌های ثبت‌شده از ۲۰</figcaption><svg viewBox="0 0 300 145" role="img" aria-label="نمودار روند نمره‌های ثبت‌شده"><path d="M12 124H288M12 70H288M12 16H288" className="gradebook-gridline"/><text x="292" y="20">۲۰</text><text x="292" y="128">۰</text>{points.length>1&&<polyline points={points.map((p)=>`${p.x},${p.y}`).join(" ")} fill="none" className="gradebook-line"/>}{points.map((point,index)=><circle key={`${point.row.source_id}-${index}`} cx={point.x} cy={point.y} r="4" className="gradebook-dot"><title>{`${point.row.title}: ${point.row.score_20} از ۲۰ · ${new Date(point.row.recorded_at).toLocaleDateString("fa-IR")}`}</title></circle>)}</svg></figure>;
}

export default function GradebookPanel({ audience, classId }) {
  const teacher = audience === "teacher";
  const [searchParams] = useSearchParams();
  const focusedStudentId = searchParams.get("student_id") || "";
  const state = useResource(() => teacher ? api.teacherClassGradebook(classId) : api.studentClassGradebook(classId), [teacher, classId]);
  const reports = useResource(() => teacher ? Promise.resolve(null) : api.studentReportCards(), [teacher]);
  const [weights, setWeights] = useState({ assignment:"70", exam:"30" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [report, setReport] = useState(null);
  const [studentPage, setStudentPage] = useState(1);
  const pageSize = 5;
  const students = state.data?.students || [];
  const targetIndex = focusedStudentId ? students.findIndex((student) => student.account_id === focusedStudentId) : -1;
  const pageCount = Math.max(1, Math.ceil(students.length / pageSize));
  const visibleStudents = students.slice((studentPage - 1) * pageSize, studentPage * pageSize);
  useEffect(()=>{ if(state.data?.weights) setWeights({assignment:state.data.weights.assignment,exam:state.data.weights.exam}); },[state.data?.weights]);
  useEffect(() => { if (targetIndex >= 0) setStudentPage(Math.floor(targetIndex / pageSize) + 1); }, [targetIndex, pageSize]);
  useEffect(() => { if (!focusedStudentId || targetIndex < 0 || !teacher) return; document.getElementById(`gradebook-student-${focusedStudentId}`)?.scrollIntoView?.({ block: "start" }); }, [focusedStudentId, targetIndex, studentPage, teacher]);
  async function saveWeights(event) {
    event.preventDefault(); setBusy("weights"); setMessage("");
    try { await api.teacherSetGradeWeights(classId, Number(weights.assignment), Number(weights.exam)); await state.refresh(); setMessage("وزن‌دهی ذخیره شد."); }
    catch (error) { setMessage(greenfield07ErrorMessage(error)); } finally { setBusy(""); }
  }
  async function addSkill(event, studentId) {
    event.preventDefault(); const form=event.currentTarget; const data = new FormData(form); setBusy(studentId); setMessage("");
    try { await api.teacherAddSkillAssessment(classId, studentId, { skill:data.get("skill"), score_20:data.get("score") ? Number(data.get("score")) : null, feedback:data.get("feedback") || null }); form.reset(); setRefreshKey((x)=>x+1); setMessage("ارزیابی مهارتی ثبت شد."); }
    catch (error) { setMessage(greenfield07ErrorMessage(error)); } finally { setBusy(""); }
  }
  async function generate(studentId) { setBusy(studentId); setMessage(""); try { const created=await api.teacherGenerateReportCard(classId,studentId); setReport(created); setRefreshKey((x)=>x+1); } catch(error) { setMessage(greenfield07ErrorMessage(error)); } finally { setBusy(""); } }
  async function publish() { if (!report) return; setBusy("publish"); try { setReport(await api.teacherPublishReportCard(report.id)); setMessage(`گزارش نسخهٔ ${report.version} منتشر شد.`); } catch(error) { setMessage(greenfield07ErrorMessage(error)); } finally { setBusy(""); } }
  return <section className="learning-panel gradebook-panel" aria-labelledby="gradebook-heading">
    <header><div><span className="g08-kicker">کارنامه و پیشرفت</span><h2 id="gradebook-heading">دفتر نمرهٔ کلاس</h2><p>نمره‌های تکلیف و آزمون از رکوردهای اصلی خوانده می‌شوند؛ حضور و غیاب جداست.</p></div></header>
    {state.loading && <p role="status">در حال دریافت دفتر نمره…</p>}{state.error && <p role="alert" className="learning-error-text">{state.error}</p>}{message && <p role="status">{message}</p>}
    {teacher && <form className="gradebook-weights" onSubmit={saveWeights}><strong>وزن دسته‌ها (جمع ۱۰۰٪)</strong><label>تکلیف <input type="number" min="0" max="100" value={weights.assignment} onChange={(e)=>setWeights({...weights,assignment:e.target.value})}/></label><label>آزمون <input type="number" min="0" max="100" value={weights.exam} onChange={(e)=>setWeights({...weights,exam:e.target.value})}/></label><button className="g08-course-submit" disabled={busy!==""}>ذخیرهٔ وزن‌ها</button></form>}
    {state.data?.students?.length === 0 && <p className="learning-empty">هنوز قرآن‌آموز فعالی در این کلاس نیست.</p>}
    {visibleStudents.map((student,index)=><article id={`gradebook-student-${student.account_id}`} className="gradebook-student" key={student.account_id || `${student.display_name}-${index}`}>
      <header><h3>{student.display_name}</h3><span>{student.grade_status === "graded" ? <ScoreValue value={student.academic_score_20} label="میانگین کلی" /> : "نمرهٔ نهایی کامل نیست"}</span></header>
      <div className="gradebook-categories">{student.categories.map((cat)=><section key={cat.category}><h4>{cat.category === "assignment" ? "تکلیف‌ها" : "آزمون‌ها"} <small>{cat.mean_20 == null ? "—" : <ScoreValue value={cat.mean_20} label="میانگین" />}</small></h4>{cat.items.map((item)=><div className="gradebook-source" key={item.source_id}><span>{item.title}</span><span>{item.score_20 == null ? STATUS[item.status] || item.status : <ScoreValue value={item.score_20} />}</span></div>)}</section>)}</div>
      <ScoreProgress categories={student.categories}/>
      {teacher && <details className="gradebook-skills" open={focusedStudentId === student.account_id}><summary>ارزیابی مهارت‌های قرآنی و گزارش</summary><form onSubmit={(event)=>addSkill(event,student.account_id)}><label>مهارت<select name="skill">{SKILLS.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>نمره از ۲۰ (اختیاری)<input name="score" type="number" min="0" max="20" step="0.25"/></label><label>بازخورد توصیفی<textarea name="feedback" maxLength="2000"/></label><button className="g08-course-submit" disabled={busy===student.account_id}>ثبت ارزیابی</button></form><SkillHistory classId={classId} studentId={student.account_id} refreshKey={refreshKey}/><button className="learning-secondary" disabled={busy===student.account_id} onClick={()=>generate(student.account_id)}>ساخت پیش‌نویس کارنامه</button><ReportHistory classId={classId} studentId={student.account_id} refreshKey={refreshKey} onSelect={setReport}/></details>}
    </article>)}
    {teacher && students.length > pageSize && <nav className="gradebook-student-pagination" aria-label="صفحه‌های قرآن‌آموزان"><span>{new Intl.NumberFormat("fa-IR").format((studentPage - 1) * pageSize + 1)}–{new Intl.NumberFormat("fa-IR").format(Math.min(studentPage * pageSize, students.length))} از {new Intl.NumberFormat("fa-IR").format(students.length)} قرآن‌آموز</span><button type="button" className="learning-secondary" disabled={studentPage <= 1} onClick={() => setStudentPage((page) => page - 1)}>قبلی</button><button type="button" className="learning-secondary" disabled={studentPage >= pageCount} onClick={() => setStudentPage((page) => page + 1)}>بعدی</button></nav>}
    {teacher && report && <aside className="gradebook-report-review"><h3>بازبینی کارنامهٔ نسخهٔ {report.version}</h3><p>این نسخه یک تصویر ثابت از داده‌های همین لحظه است.</p><pre>{JSON.stringify(report.snapshot,null,2)}</pre>{report.state === "draft" && <button className="g08-course-submit" disabled={busy!==""} onClick={publish}>بازبینی و انتشار کارنامه</button>}</aside>}
    {!teacher && reports.data?.items?.filter((item)=>item.class_id===classId).map((item)=><article className="gradebook-report-review" key={item.id}><h3>کارنامهٔ منتشرشده · نسخهٔ {item.version}</h3><p><ScoreValue value={item.snapshot.academic_score_20} label="نمرهٔ کلی" /></p>{item.snapshot.academic?.map((category)=><div key={category.category}><strong>{category.category === "assignment" ? "تکلیف‌ها" : "آزمون‌ها"}</strong> · {category.mean_20 == null ? "نمره‌ای ثبت نشده" : <ScoreValue value={category.mean_20} label="میانگین" />}</div>)}{item.snapshot.skills?.map((skill,i)=><p key={i}>{SKILLS.find(([id])=>id===skill.skill)?.[1]} · {skill.score_20 == null ? "توصیفی" : <ScoreValue value={skill.score_20} />} {skill.feedback}</p>)}</article>)}
  </section>;
}

export function StudentReportCards() {
  const state=useResource(()=>api.studentReportCards(),[]);
  return <section className="learning-panel gradebook-panel"><h2>کارنامه‌های منتشرشده</h2>{state.loading&&<p role="status">در حال دریافت کارنامه‌ها…</p>}{state.error&&<p role="alert">{state.error}</p>}{state.data?.items?.length===0&&<p>هنوز کارنامهٔ منتشرشده‌ای ندارید.</p>}{state.data?.items?.map((row)=><article className="gradebook-report-review" key={row.id}><h3>نسخهٔ {row.version}</h3><p><ScoreValue value={row.snapshot.academic_score_20} label="نمرهٔ کلی" /></p>{row.snapshot.academic?.map((category)=><div key={category.category}>{category.category==="assignment"?"تکلیف‌ها":"آزمون‌ها"} · {category.mean_20==null?"نمره‌ای ثبت نشده":<ScoreValue value={category.mean_20} label="میانگین" />}</div>)}</article>)}</section>;
}

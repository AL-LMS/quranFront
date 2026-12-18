import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ConfirmDialog } from "../../design-system/adminComponents";
import ScoreValue from "../../design-system/ScoreValue";
import { formatIsoDateTimePersian } from "../analytics/jalaliDateRange";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";

const api = createGreenfield07HttpApi();
const kinds = { single_choice: "چهارگزینه‌ای", true_false: "درست یا نادرست", short_answer: "پاسخ کوتاه", essay: "تشریحی", audio_recitation: "روخوانی صوتی" };

function useLoad(loader, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const key = JSON.stringify(deps);
  const reload = async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try { setState({ loading: false, data: await loader(), error: "" }); }
    catch (error) { setState({ loading: false, data: null, error: greenfield07ErrorMessage(error) }); }
  };
  useEffect(() => { reload(); // loader and deps are represented by stable key
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { ...state, reload };
}

function AudioCapture({ onFile }) {
  const [recording, setRecording] = useState(false);
  const [preview, setPreview] = useState("");
  const [recordError, setRecordError] = useState("");
  const [recordedFile, setRecordedFile] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploadState, setUploadState] = useState("idle");
  const [uploadPercent, setUploadPercent] = useState(0);
  const recorder = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const elapsedTimer = useRef(null);
  useEffect(() => () => {
    if (elapsedTimer.current) clearInterval(elapsedTimer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    if (preview) URL.revokeObjectURL(preview);
  // preview is managed as a media object URL and must be released on unmount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function clearPreview() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(""); setRecordedFile(null); setUploadState("idle"); setUploadPercent(0);
  }
  async function start() {
    setRecordError(""); clearPreview(); setRecordingSeconds(0);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordError("ضبط صوت در این مرورگر پشتیبانی نمی‌شود؛ فایل صوتی را بارگذاری کنید."); return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream.current); chunks.current = [];
      media.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      media.onstop = () => {
        const blob = new Blob(chunks.current, { type: media.mimeType || "audio/webm" });
        const file = new File([blob], "exam-recitation.webm", { type: blob.type });
        setRecordedFile(file); setPreview(URL.createObjectURL(blob)); setRecording(false);
        stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null;
      };
      recorder.current = media; media.start(); setRecording(true);
      elapsedTimer.current = setInterval(() => setRecordingSeconds((value) => value + 1), 1000);
    } catch (failure) {
      stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null;
      setRecording(false); setRecordError(failure?.name === "NotAllowedError" ? "دسترسی میکروفون داده نشد؛ فایل صوتی را بارگذاری کنید." : "شروع ضبط ممکن نشد؛ دسترسی میکروفون یا فایل صوتی را بررسی کنید.");
    }
  }
  function stop() { if (elapsedTimer.current) clearInterval(elapsedTimer.current); elapsedTimer.current = null; if (recorder.current?.state === "recording") recorder.current.stop(); }
  async function upload() {
    if (!recordedFile || uploadState === "uploading") return;
    setUploadState("uploading"); setUploadPercent(0); setRecordError("");
    try { await onFile(recordedFile, setUploadPercent); setUploadState("saved"); }
    catch (failure) { setUploadState("error"); setRecordError(greenfield07ErrorMessage(failure)); }
  }
  function selectFile(file) {
    clearPreview(); setRecordError("");
    if (!file) return;
    setRecordedFile(file); setPreview(URL.createObjectURL(file));
  }
  return <div className="assignment-recorder" aria-label="پاسخ صوتی">
    <div className="learning-actions"><button type="button" className={recording ? "learning-danger" : "learning-secondary"} onClick={recording ? stop : start} disabled={uploadState === "uploading"}>{recording ? "پایان ضبط" : preview ? "ضبط دوباره" : "شروع ضبط"}</button>{preview && uploadState !== "uploading" && <button type="button" className="learning-secondary" onClick={clearPreview}>حذف و ضبط دوباره</button>}</div>
    {recording && <p role="status">در حال ضبط · {new Intl.NumberFormat("fa-IR").format(recordingSeconds)} ثانیه</p>}
    {preview && <audio controls preload="metadata" src={preview} aria-label="پیش‌نمایش پاسخ صوتی" />}
    {recordedFile && <p>فایل آماده: <strong>{recordedFile.name}</strong></p>}
    {recordedFile && <button type="button" className="g08-course-submit" onClick={upload} disabled={uploadState === "uploading" || uploadState === "saved"}>{uploadState === "uploading" ? "در حال بارگذاری…" : uploadState === "saved" ? "پاسخ صوتی ذخیره شد" : "ذخیرهٔ پاسخ صوتی"}</button>}
    {uploadState === "uploading" && <progress max="100" value={uploadPercent} aria-label="پیشرفت بارگذاری پاسخ صوتی" />}
    {recordError && <p role="alert" className="learning-error-text">{recordError}</p>}
    <label>یا انتخاب فایل صوتی<input type="file" accept="audio/*,.webm" disabled={uploadState === "uploading"} onChange={(event) => selectFile(event.target.files?.[0] || null)} /></label>
  </div>;
}

export default function ExamPanel({ audience, classId }) {
  const [searchParams] = useSearchParams();
  const focusedExam = searchParams.get("exam") || "";
  const focusedAttempt = searchParams.get("attempt") || "";
  const teacher = audience === "teacher";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAuthoring, setShowAuthoring] = useState(() => searchParams.get("create") === "1");
  const [releaseExam, setReleaseExam] = useState(null);
  const [startExam, setStartExam] = useState(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const banks = useLoad(() => teacher ? api.teacherQuestionBanks() : Promise.resolve({ items: [] }), [teacher]);
  const exams = useLoad(() => teacher ? api.teacherClassExams(classId) : api.studentClassExams(classId), [teacher, classId]);
  const [bankId, setBankId] = useState(""); const [questions, setQuestions] = useState([]);
  const [bankTitle, setBankTitle] = useState(""); const [questionForm, setQuestionForm] = useState({ kind: "single_choice", prompt: "", options: "", answer_key: "", category: "", difficulty: "medium" });
  const [examForm, setExamForm] = useState({ title: "", instructions: "", opens_at: "", closes_at: "", duration_minutes: 30, question_ids: [], points: {} });
  const [attempt, setAttempt] = useState(null); const [answers, setAnswers] = useState({}); const [active, setActive] = useState(0); const [remaining, setRemaining] = useState(0);
  const [dirtyAnswer, setDirtyAnswer] = useState(null);
  const [answerSaveState, setAnswerSaveState] = useState("saved");
  const [savedAnswers, setSavedAnswers] = useState({});
  const autosave = useRef({ timer: null, marker: null, promise: null });
  const [teacherAttempt, setTeacherAttempt] = useState(null); const [scores, setScores] = useState({});
  useEffect(() => { if (teacher && searchParams.get("create") === "1") setShowAuthoring(true); }, [teacher, searchParams]);
  useEffect(() => { if (!exams.loading && focusedExam) document.getElementById(`teacher-exam-${focusedExam}`)?.scrollIntoView?.({ block: "center" }); }, [exams.loading, focusedExam]);

  useEffect(() => {
    if (teacher && bankId) api.teacherBankQuestions(bankId).then((value) => setQuestions(value.items || [])).catch((failure) => setError(greenfield07ErrorMessage(failure)));
    else setQuestions([]);
  }, [teacher, bankId]);
  useEffect(() => {
    if (!attempt?.attempt?.deadline_at || attempt.attempt.status !== "in_progress") return undefined;
    const update = () => setRemaining(Math.max(0, Math.ceil((new Date(attempt.attempt.deadline_at).getTime() - Date.now()) / 1000)));
    update(); const timer = setInterval(update, 1000); return () => clearInterval(timer);
  }, [attempt]);
  useEffect(() => {
    if (!dirtyAnswer || !attempt || attempt.attempt.status !== "in_progress") return undefined;
    const marker = dirtyAnswer;
    const timer = setTimeout(() => {
      setAnswerSaveState("saving");
      const promise = api.studentSaveExamAnswer(classId, attempt.attempt.exam_id, marker.questionId, marker.answer);
      autosave.current = { timer: null, marker, promise };
      promise.then(() => {
        setSavedAnswers((old) => ({ ...old, [marker.questionId]: marker.answer }));
        setDirtyAnswer((current) => {
          if (current === marker) { setAnswerSaveState("saved"); return null; }
          return current;
        });
      }).catch((failure) => {
        setAnswerSaveState("error"); setError(greenfield07ErrorMessage(failure));
      });
    }, 500);
    autosave.current.timer = timer;
    return () => { clearTimeout(timer); if (autosave.current.timer === timer) autosave.current.timer = null; };
  }, [dirtyAnswer, attempt, classId]);
  useEffect(() => {
    if (!attempt || attempt.attempt.status !== "in_progress" || new Date(attempt.attempt.deadline_at).getTime() > Date.now()) return;
    let active = true;
    api.studentResumeExam(classId, attempt.attempt.exam_id).then((value) => { if (active) setAttempt(value); }).catch((failure) => { if (active) setError(greenfield07ErrorMessage(failure)); });
    return () => { active = false; };
  }, [attempt, remaining, classId]);

  async function act(action) { setBusy(true); setError(""); try { await action(); } catch (failure) { setError(greenfield07ErrorMessage(failure)); } finally { setBusy(false); } }
  async function createBank(event) { event.preventDefault(); await act(async () => { await api.teacherCreateQuestionBank({ title: bankTitle, category: "عمومی" }); setBankTitle(""); await banks.reload(); }); }
  async function createQuestion(event) {
    event.preventDefault();
    const options = questionForm.options.split("|").map((item) => item.trim()).filter(Boolean);
    let answer = questionForm.answer_key;
    if (questionForm.kind === "true_false") answer = answer === "true";
    if (questionForm.kind === "short_answer") answer = questionForm.options.split("|").map((item) => item.trim()).filter(Boolean);
    await act(async () => { await api.teacherAddBankQuestion(bankId, { ...questionForm, options, answer_key: answer }); setQuestionForm((old) => ({ ...old, prompt: "", options: "", answer_key: "" })); setQuestions((await api.teacherBankQuestions(bankId)).items || []); });
  }
  async function createExam(event) {
    event.preventDefault();
    await act(async () => { await api.teacherCreateExam(classId, { ...examForm, opens_at: new Date(examForm.opens_at).toISOString(), closes_at: new Date(examForm.closes_at).toISOString(), duration_minutes: Number(examForm.duration_minutes), question_ids: examForm.question_ids, points: examForm.question_ids.map((id) => Number(examForm.points[id] || 1)) }); setExamForm((old) => ({ ...old, title: "", instructions: "", question_ids: [] })); await exams.reload(); });
  }
  async function publish(exam) { await act(async () => { await api.teacherPublishExam(classId, exam.id, exam.revision); await exams.reload(); }); }
  async function releaseResults(exam) { await act(async () => { await api.teacherPublishExamResults(classId, exam.id); setReleaseExam(null); await exams.reload(); }); }
  function canRelease(exam) { return exam.status === "published" && new Date(exam.closes_at).getTime() <= Date.now() && Number(exam.pending_review_count || 0) === 0; }
  async function start(exam) { await act(async () => { const data = await api.studentStartExam(classId, exam.id); setAttempt(data); setAnswers(Object.fromEntries(data.questions.map((q) => [q.question_id, q.answer ?? ""]))); setSavedAnswers(Object.fromEntries(data.questions.filter((q) => q.answer != null).map((q) => [q.question_id, q.answer]))); setDirtyAnswer(null); setAnswerSaveState("saved"); setActive(0); setStartExam(null); }); }
  async function resume(exam) { await act(async () => { const data = await api.studentResumeExam(classId, exam.id); setAttempt(data); setAnswers(Object.fromEntries(data.questions.map((q) => [q.question_id, q.answer ?? ""]))); setSavedAnswers(Object.fromEntries(data.questions.filter((q) => q.answer != null).map((q) => [q.question_id, q.answer]))); setDirtyAnswer(null); setAnswerSaveState("saved"); }); }
  function save(q, answer) { const marker = { questionId: q.question_id, answer }; setAnswers((old) => ({ ...old, [q.question_id]: answer })); setDirtyAnswer(marker); setAnswerSaveState("unsaved"); setError(""); }
  async function confirmFinalSubmit() {
    if (!attempt || busy) return;
    setBusy(true); setError("");
    const examId = attempt.attempt.exam_id;
    try {
      const marker = dirtyAnswer;
      if (marker) {
        if (autosave.current.timer) clearTimeout(autosave.current.timer);
        if (autosave.current.promise && autosave.current.marker === marker) await autosave.current.promise.catch(() => null);
        if (savedAnswers[marker.questionId] !== marker.answer) {
          await api.studentSaveExamAnswer(classId, examId, marker.questionId, marker.answer);
          setSavedAnswers((old) => ({ ...old, [marker.questionId]: marker.answer }));
        }
      }
      await api.studentSubmitExam(classId, examId);
      setConfirmSubmit(false); setAttempt(null); setDirtyAnswer(null); setAnswerSaveState("saved");
      await exams.reload();
    } catch (failure) { setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  function submit() { if (dirtyAnswer && answerSaveState === "error") { setError("پاسخ ذخیره‌نشده است؛ پیش از ثبت نهایی، ذخیرهٔ دوباره را انجام دهید."); return; } setConfirmSubmit(true); }
  async function retrySave() {
    if (!dirtyAnswer || busy) return;
    setBusy(true); setAnswerSaveState("saving"); setError("");
    try { await api.studentSaveExamAnswer(classId, attempt.attempt.exam_id, dirtyAnswer.questionId, dirtyAnswer.answer); setSavedAnswers((old) => ({ ...old, [dirtyAnswer.questionId]: dirtyAnswer.answer })); setDirtyAnswer(null); setAnswerSaveState("saved"); }
    catch (failure) { setAnswerSaveState("error"); setError(greenfield07ErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function loadTeacherAttempt(exam, row) { await act(async () => { setTeacherAttempt({ exam, data: await api.teacherExamAttempt(classId, exam.id, row.attempt_id) }); }); }
  async function grade() { await act(async () => { await api.teacherGradeExam(classId, teacherAttempt.exam.id, teacherAttempt.data.attempt.attempt_id, scores); setTeacherAttempt(null); await exams.reload(); }); }

  return <section className="assignment-panel exam-panel" aria-label="آزمون‌ها و بانک پرسش">
    <header><div><span className="g08-kicker">سنجش یادگیری</span><h2>آزمون‌ها</h2></div>{teacher && <button className="learning-secondary" type="button" onClick={() => setShowAuthoring((value) => !value)}>{showAuthoring ? "بستن ساخت آزمون" : "ساخت آزمون و بانک پرسش"}</button>}</header>
    {(error || banks.error || exams.error) && <p role="alert" className="learning-error-text">{error || banks.error || exams.error}</p>}
    {teacher && showAuthoring && <div className="assignment-dialog-backdrop"><section className="learning-panel assignment-dialog exam-authoring-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-exam-authoring-title">
      <header><h2 id="teacher-exam-authoring-title">ساخت بانک پرسش و آزمون</h2><button className="learning-secondary" type="button" onClick={() => setShowAuthoring(false)}>بستن</button></header>
      <form className="learning-panel assignment-form" onSubmit={createBank}><h3>بانک پرسش</h3><label>عنوان بانک<input maxLength="160" required value={bankTitle} onChange={(event) => setBankTitle(event.target.value)} /></label><button className="g08-course-submit" disabled={busy}>ساخت بانک</button></form>
      {banks.data?.items?.length > 0 && <div className="learning-panel assignment-form"><label>بانک فعال<select value={bankId} onChange={(event) => setBankId(event.target.value)}><option value="">انتخاب بانک</option>{banks.data.items.map((bank) => <option key={bank.id} value={bank.id}>{bank.title}</option>)}</select></label>
        {bankId && <form onSubmit={createQuestion}><h4>افزودن پرسش</h4><label>نوع پرسش<select value={questionForm.kind} onChange={(event) => setQuestionForm({ ...questionForm, kind: event.target.value })}>{Object.entries(kinds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>متن پرسش<textarea required value={questionForm.prompt} onChange={(event) => setQuestionForm({ ...questionForm, prompt: event.target.value })} /></label>{["single_choice", "short_answer"].includes(questionForm.kind) && <label>{questionForm.kind === "single_choice" ? "گزینه‌ها با | جدا شوند" : "پاسخ‌های پذیرفته‌شده با | جدا شوند"}<input value={questionForm.options} onChange={(event) => setQuestionForm({ ...questionForm, options: event.target.value })} placeholder="برای گزینه‌ای: گزینه ۱ | گزینه ۲" /></label>}{["single_choice", "true_false"].includes(questionForm.kind) && <label>کلید پاسخ<input required value={questionForm.answer_key} onChange={(event) => setQuestionForm({ ...questionForm, answer_key: event.target.value })} /></label>}<label>دسته‌بندی<input value={questionForm.category} onChange={(event) => setQuestionForm({ ...questionForm, category: event.target.value })} /></label><label>درجهٔ دشواری<select value={questionForm.difficulty} onChange={(event) => setQuestionForm({ ...questionForm, difficulty: event.target.value })}><option value="easy">آسان</option><option value="medium">متوسط</option><option value="hard">سخت</option></select></label><button className="g08-course-submit" disabled={busy}>ذخیرهٔ پرسش</button></form>}
        {!!questions.length && <p>{questions.length} پرسش در بانک</p>}</div>}
      <form className="learning-panel assignment-form" onSubmit={createExam}><h3>ساخت آزمون برای این کلاس</h3><label>عنوان<input required value={examForm.title} onChange={(event) => setExamForm({ ...examForm, title: event.target.value })} /></label><label>راهنما<textarea value={examForm.instructions} onChange={(event) => setExamForm({ ...examForm, instructions: event.target.value })} /></label><div className="learning-form-row"><label>شروع<input required type="datetime-local" value={examForm.opens_at} onChange={(event) => setExamForm({ ...examForm, opens_at: event.target.value })} /></label><label>پایان<input required type="datetime-local" value={examForm.closes_at} onChange={(event) => setExamForm({ ...examForm, closes_at: event.target.value })} /></label></div><label>مدت (دقیقه)<input type="number" min="1" max="600" value={examForm.duration_minutes} onChange={(event) => setExamForm({ ...examForm, duration_minutes: event.target.value })} /></label><fieldset><legend>پرسش‌ها و امتیاز</legend>{questions.map((q) => <label key={q.id}><input type="checkbox" checked={examForm.question_ids.includes(q.id)} onChange={(event) => setExamForm((old) => ({ ...old, question_ids: event.target.checked ? [...old.question_ids, q.id] : old.question_ids.filter((id) => id !== q.id) }))} />{kinds[q.kind]} · {q.prompt}<input aria-label="امتیاز پرسش" type="number" min="0.25" step="0.25" value={examForm.points[q.id] || 1} onChange={(event) => setExamForm((old) => ({ ...old, points: { ...old.points, [q.id]: event.target.value } }))} /></label>)}</fieldset><button className="g08-course-submit" disabled={busy || !examForm.question_ids.length}>ذخیرهٔ پیش‌نویس</button></form>
    </section></div>}
    {exams.loading ? <p role="status">در حال دریافت آزمون‌ها…</p> : <div className="assignment-list">{(exams.data?.items || []).map((exam) => {
      const opens = new Date(exam.opens_at).getTime(); const closes = new Date(exam.closes_at).getTime(); const current = Date.now();
      const examState = exam.attempt_status === "in_progress" ? "در حال انجام" : exam.results_published && exam.attempt_id ? "نتیجه منتشرشده" : exam.attempt_status === "submitted" || exam.attempt_status === "graded" ? "ارسال‌شده · در انتظار انتشار نتیجه" : opens > current ? "پیش‌رو" : closes <= current ? "بسته‌شده" : "در دسترس";
      return <article id={`teacher-exam-${exam.id}`} className={`learning-panel assignment-card${focusedExam === exam.id ? " teacher-assessment-focus" : ""}`} key={exam.id}><h3>{exam.title}</h3><p>{exam.instructions}</p><p>{formatIsoDateTimePersian(exam.opens_at)} تا {formatIsoDateTimePersian(exam.closes_at)} · {numberFaFormat(exam.duration_minutes)} دقیقه · {examState}</p>
      {teacher ? <><p className="exam-result-summary">{numberFaFormat(exam.attempt_count || 0)} تلاش · {numberFaFormat(exam.pending_review_count || 0)} در انتظار تصحیح · {numberFaFormat(exam.graded_attempt_count || 0)} تصحیح‌شده · {exam.results_published ? "نتایج منتشرشده" : "نتایج منتشرنشده"}</p><div className="learning-actions">{exam.status === "draft" && <button className="g08-course-submit" disabled={busy} onClick={() => publish(exam)}>انتشار آزمون</button>}{exam.status === "published" && !exam.results_published && <><button className="learning-secondary" disabled={busy || !canRelease(exam)} onClick={() => setReleaseExam(exam)}>انتشار نتایج</button>{closes > current && <small>انتشار پس از پایان زمان آزمون ممکن است.</small>}{Number(exam.pending_review_count || 0) > 0 && <small>ابتدا همهٔ تلاش‌های نیازمند تصحیح را بررسی کنید.</small>}</>}{exam.results_published && <span className="learning-status learning-status-scheduled">نتایج منتشر شده</span>}</div><TeacherAttempts api={api} classId={classId} exam={exam} onOpen={loadTeacherAttempt} focusAttemptId={focusedExam === exam.id ? focusedAttempt : ""} /></> : <><p>پرسش‌ها: {exam.question_count ?? "—"}</p>{exam.attempt_id ? <button className="g08-course-submit" onClick={() => resume(exam)} disabled={busy}>{exam.attempt_status === "in_progress" ? "ادامهٔ آزمون" : "مشاهدهٔ تلاش"}</button> : <button className="g08-course-submit" onClick={() => setStartExam(exam)} disabled={busy || opens > current || closes <= current}>{opens > current ? "هنوز باز نشده" : closes <= current ? "بازهٔ آزمون پایان یافته" : "شروع آزمون"}</button>}{exam.results_published && exam.attempt_id && <button className="learning-secondary" onClick={() => act(async () => setTeacherAttempt({ result: await api.studentExamResult(exam.id) }))}>مشاهدهٔ نتیجه</button>}</>}
    </article>;
    })}</div>}
    {releaseExam && <ConfirmDialog open title="انتشار نتیجه‌های آزمون؟" description={`نتیجهٔ نهایی ${numberFaFormat(releaseExam.attempt_count || 0)} تلاش برای قرآن‌آموزان این کلاس قابل مشاهده می‌شود. انتشار فقط پس از پایان آزمون و تصحیح همهٔ پاسخ‌های نیازمند بررسی مجاز است.`} confirmLabel="انتشار نتایج" busy={busy} onCancel={() => setReleaseExam(null)} onConfirm={() => releaseResults(releaseExam)} />}
    {startExam && <ConfirmDialog open title="شروع آزمون؟" description={`با تأیید، زمان آزمون از سرور آغاز می‌شود. بازهٔ مجاز: ${formatIsoDateTimePersian(startExam.opens_at)} تا ${formatIsoDateTimePersian(startExam.closes_at)} · مدت آزمون ${numberFaFormat(startExam.duration_minutes)} دقیقه است.`} confirmLabel="شروع آزمون" busy={busy} onCancel={() => setStartExam(null)} onConfirm={() => start(startExam)} />}
    {attempt && <div className="assignment-dialog-backdrop"><section className="learning-panel assignment-dialog exam-attempt-dialog" role="dialog" aria-modal="true" aria-labelledby="student-exam-attempt-title"><header><div><h2 id="student-exam-attempt-title">{attempt.attempt.exam_title}</h2>{attempt.attempt.status === "in_progress" && <small>پایان تلاش طبق زمان ثبت‌شدهٔ سرور: {formatIsoDateTimePersian(attempt.attempt.deadline_at)}</small>}</div>{attempt.attempt.status === "in_progress" && <strong role="timer" aria-label="زمان باقی‌مانده">{numberFaFormat(Math.floor(remaining / 60))}:{new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false }).format(remaining % 60)}</strong>}<button type="button" className="learning-secondary" onClick={() => setAttempt(null)}>خروج از صفحهٔ آزمون</button></header>
      <nav className="exam-question-nav" aria-label="پیمایش پرسش‌ها">{attempt.questions.map((q, index) => { const answer = answers[q.question_id]; const answered = q.kind === "audio_recitation" ? Boolean(q.has_file) : answer !== "" && answer != null; return <button type="button" key={q.question_id} className={`learning-secondary${answered ? " is-answered" : ""}`} aria-current={index === active ? "step" : undefined} aria-label={`پرسش ${numberFaFormat(index + 1)}، ${answered ? "پاسخ ذخیره‌شده" : "بدون پاسخ"}`} onClick={() => setActive(index)}>{numberFaFormat(index + 1)}{answered ? " ✓" : " ·"}</button>; })}</nav>
      {attempt.attempt.status === "in_progress" && <p className={`exam-save-state exam-save-${answerSaveState}`} role="status">{answerSaveState === "saving" ? "در حال ذخیرهٔ پاسخ…" : answerSaveState === "unsaved" ? "پاسخ هنوز ذخیره نشده است" : answerSaveState === "error" ? "ذخیرهٔ پاسخ ناموفق بود" : "پاسخ‌های متنی ذخیره شده‌اند"}{answerSaveState === "error" && <button type="button" className="learning-secondary" onClick={retrySave} disabled={busy}>تلاش دوباره برای ذخیره</button>}</p>}
      {attempt.questions[active] && <article className="exam-active-question"><span>{kinds[attempt.questions[active].kind]}</span><h3>{attempt.questions[active].prompt}</h3>{attempt.questions[active].has_file && <audio controls preload="metadata" src={api.studentExamAudioUrl(attempt.exam_id, attempt.questions[active].question_id)} />}{attempt.attempt.status !== "in_progress" ? <p>{typeof answers[attempt.questions[active].question_id] === "string" ? answers[attempt.questions[active].question_id] : answers[attempt.questions[active].question_id] == null ? "پاسخی ثبت نشده است" : JSON.stringify(answers[attempt.questions[active].question_id])}</p> : attempt.questions[active].kind === "single_choice" ? (attempt.questions[active].options || []).map((option) => <label key={option}><input type="radio" name={attempt.questions[active].question_id} checked={answers[attempt.questions[active].question_id] === option} onChange={() => save(attempt.questions[active], option)} />{option}</label>) : attempt.questions[active].kind === "true_false" ? [true, false].map((value) => <label key={String(value)}><input type="radio" name={attempt.questions[active].question_id} checked={answers[attempt.questions[active].question_id] === value} onChange={() => save(attempt.questions[active], value)} />{value ? "درست" : "نادرست"}</label>) : attempt.questions[active].kind === "audio_recitation" ? <AudioCapture onFile={(file, onProgress) => api.studentUploadExamAudio(classId, attempt.attempt.exam_id, attempt.questions[active].question_id, file, { onProgress }).then(() => setAttempt((current) => ({ ...current, questions: current.questions.map((question) => question.question_id === attempt.questions[active].question_id ? { ...question, has_file: true } : question) })))} /> : <label>پاسخ<textarea rows={6} value={answers[attempt.questions[active].question_id] || ""} onChange={(event) => save(attempt.questions[active], event.target.value)} onBlur={(event) => save(attempt.questions[active], event.target.value)} /></label>}</article>}
      {attempt.attempt.status === "in_progress" && <div className="learning-actions exam-attempt-actions"><button type="button" className="learning-secondary" disabled={active <= 0} onClick={() => setActive((value) => value - 1)}>قبلی</button><button type="button" className="learning-secondary" disabled={active >= attempt.questions.length - 1} onClick={() => setActive((value) => value + 1)}>بعدی</button><button type="button" className="g08-course-submit" disabled={busy || answerSaveState === "error"} onClick={submit}>ثبت نهایی آزمون</button></div>}</section></div>}
    <ConfirmDialog open={confirmSubmit} title="ثبت نهایی پاسخ‌های آزمون؟" description={`پس از ثبت نهایی، امکان تغییر پاسخ‌ها وجود ندارد. زمان پایان این تلاش را سرور تعیین می‌کند: ${attempt?.attempt?.deadline_at ? formatIsoDateTimePersian(attempt.attempt.deadline_at) : "—"}. پاسخ ذخیره‌نشده پیش از ثبت نهایی فرستاده می‌شود.`} confirmLabel="ثبت نهایی" busy={busy} onCancel={() => !busy && setConfirmSubmit(false)} onConfirm={confirmFinalSubmit} />
    {teacherAttempt?.data && <div className="assignment-dialog-backdrop"><section className="learning-panel assignment-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-exam-review-title"><header><h2 id="teacher-exam-review-title">بررسی پاسخ‌ها</h2><button className="learning-secondary" onClick={() => setTeacherAttempt(null)}>بستن</button></header>{teacherAttempt.data.questions.map((q) => <article key={q.question_id}><h3>{q.prompt}</h3><p>پاسخ: {q.kind === "audio_recitation" ? (q.answer_id ? "پاسخ صوتی برای بازبینی" : "پاسخ صوتی ثبت نشده") : typeof q.answer === "string" ? q.answer : q.answer == null ? "پاسخی ثبت نشده" : JSON.stringify(q.answer)}</p>{q.kind === "audio_recitation" && q.answer_id && <audio controls aria-label="پاسخ صوتی قرآن‌آموز" src={api.teacherExamAudioUrl(classId, teacherAttempt.exam.id, teacherAttempt.data.attempt.attempt_id, q.question_id)} />}<p>امتیاز کل: {q.points}</p>{!(["single_choice", "true_false"].includes(q.kind)) && <label>نمره<input type="number" min="0" max={q.points} value={scores[q.question_id]?.score || ""} onChange={(event) => setScores((old) => ({ ...old, [q.question_id]: { ...old[q.question_id], score: event.target.value } }))} /></label>}<label>بازخورد<textarea value={scores[q.question_id]?.feedback || ""} onChange={(event) => setScores((old) => ({ ...old, [q.question_id]: { ...old[q.question_id], feedback: event.target.value } }))} /></label></article>)}<button className="g08-course-submit" onClick={grade} disabled={busy}>ثبت نمره و بازخورد</button></section></div>}
    {teacherAttempt?.result && <article className="student-exam-result" role="status"><h3>{teacherAttempt.result.exam_title || "نتیجهٔ منتشرشدهٔ آزمون"}</h3><ScoreValue value={teacherAttempt.result.score} max={(teacherAttempt.result.questions || []).reduce((total, question) => total + Number(question.points || 0), 0)} label="نمرهٔ نهایی" />{teacherAttempt.result.questions?.map((question, index) => <section key={`${question.prompt}-${index}`}><strong>{question.prompt}</strong>{question.awarded_score != null && <ScoreValue value={question.awarded_score} max={question.points} label="نمرهٔ پرسش" />}{question.feedback && <p>بازخورد مربی: {question.feedback}</p>}</section>)}</article>}
  </section>;
}

function numberFaFormat(value) { return new Intl.NumberFormat("fa-IR").format(Number(value) || 0); }

function TeacherAttempts({ api: examApi, classId, exam, onOpen, focusAttemptId }) {
  const [items, setItems] = useState([]);
  const opened = useRef("");
  useEffect(() => { let live = true; examApi.teacherExamAttempts(classId, exam.id).then((result) => { if (live) setItems(result.items || []); }).catch(() => { if (live) setItems([]); }); return () => { live = false; }; }, [examApi, classId, exam.id]);
  useEffect(() => {
    if (!focusAttemptId || opened.current === focusAttemptId) return;
    const row = items.find((item) => item.attempt_id === focusAttemptId && item.status === "submitted");
    if (row) { opened.current = focusAttemptId; onOpen(exam, row); }
  }, [items, focusAttemptId, onOpen, exam]);
  return <div className="assignment-submissions"><h4>تلاش‌های قرآن‌آموزان</h4>{!items.length && <p>هنوز تلاشی برای این آزمون ثبت نشده است.</p>}{items.map((item) => <article className={focusAttemptId === item.attempt_id ? "teacher-assessment-focus" : ""} key={item.attempt_id}><span>{({ submitted: "در انتظار تصحیح", graded: "تصحیح‌شده", in_progress: "در حال انجام", expired: "پایان‌یافته" })[item.status] || "وضعیت نامشخص"} · {item.total_score ?? "بدون نمره"}</span><button className="learning-secondary" onClick={() => onOpen(exam, item)}>بررسی پاسخ</button></article>)}</div>;
}

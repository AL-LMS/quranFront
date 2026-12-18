import { useCallback, useEffect, useState } from "react";
import QueryStatsRounded from "@mui/icons-material/QueryStatsRounded";
import { ErrorState, Skeleton } from "../../design-system/adminComponents";
import AnalyticsPanel from "../analytics/AnalyticsPanel";
import { createGreenfield07HttpApi, greenfield07ErrorMessage } from "../authV2/greenfield07HttpApi";
import "./teacherProfile.css";

const api = createGreenfield07HttpApi();

export default function TeacherReportsPage() {
  const [state, setState] = useState({ loading: true, error: "", summary: null });
  const load = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try {
      const result = await api.teacherAssessmentCenter({ view: "grading", page: 1, page_size: 10 });
      setState({ loading: false, error: "", summary: result.summary || null });
    } catch (failure) {
      setState((old) => ({ ...old, loading: false, error: greenfield07ErrorMessage(failure) }));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  return <main className="teacher-reports-page al-lms-ui" dir="rtl" lang="fa">
    <header className="teacher-report-intro"><span><QueryStatsRounded /></span><div><h1>گزارش‌های آموزشی مربی</h1><p>شاخص‌ها از کلاس‌های مستقل و کلاس‌هایی که اکنون به شما واگذار شده‌اند خوانده می‌شوند. بازه و فیلترهای آموزشی بر گزارش‌های دوره‌ای اعمال می‌شوند.</p></div></header>
    {state.loading && !state.summary && <Skeleton lines={2} label="در حال دریافت حجم بازبینی" />}
    {state.error && !state.summary && <ErrorState title="حجم بازبینی در دسترس نیست" description={state.error} onRetry={load} retrying={state.loading} />}
    <AnalyticsPanel role="teacher" reportMode gradingSummary={state.summary} />
  </main>;
}

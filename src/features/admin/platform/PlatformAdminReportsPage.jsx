import AnalyticsPanel from "../../analytics/AnalyticsPanel";
import { PageHeader } from "../../../design-system/adminComponents";
import "./platformAdminReportsPage.css";

export default function PlatformAdminReportsPage() {
  return <main className="platform-admin-reports-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیر سامانه" title="آمار و گزارش‌ها" description="شاخص‌های تجمیعی سامانه بر پایهٔ داده‌های ثبت‌شده و بازهٔ انتخابی." />
    <AnalyticsPanel role="platform_admin" reportMode />
  </main>;
}

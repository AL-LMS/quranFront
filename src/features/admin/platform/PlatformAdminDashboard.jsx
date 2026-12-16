import AnalyticsPanel from "../../analytics/AnalyticsPanel";
import { PageHeader } from "../../../design-system/adminComponents";
import "./platformAdminDashboard.css";

export default function PlatformAdminDashboard() {
  return <section className="platform-dashboard-page" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیریت سامانه" title="نمای کلی" />
    <AnalyticsPanel role="platform_admin" />
  </section>;
}

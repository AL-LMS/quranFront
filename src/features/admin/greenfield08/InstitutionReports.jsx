import AnalyticsPanel from "../../analytics/AnalyticsPanel";
import { PageHeader } from "../../../design-system/adminComponents";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import "./institutionReports.css";

export default function InstitutionReports() {
  const { authority } = useInstitutionAdminContext();
  return <main className="institution-reports-page al-lms-ui" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیریت مؤسسه" title="گزارش‌های آموزشی" description={`گزارش‌های ثبت‌شده برای ${authority.institution_name}؛ دسترسی و محدودهٔ داده در سرور بررسی می‌شود.`} />
    <section className="institution-reports-panel" aria-label="گزارش‌های مؤسسه">
      <AnalyticsPanel role="institution" institutionId={authority.institution_id} reportMode />
    </section>
  </main>;
}

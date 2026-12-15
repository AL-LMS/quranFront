import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { PageHeader } from "../../../design-system/adminComponents";
import { CommunicationCenter } from "../../communication/CommunicationCenter";
import { useInstitutionAdminContext } from "./InstitutionAdminLayout";
import "./institutionCommunication.css";

export default function InstitutionCommunication() {
  const { institutionId, authority, loading, error } = useInstitutionAdminContext();
  if (loading) return <main className="g08-communication-page" role="status">در حال بررسی دسترسی مؤسسه…</main>;
  if (error || !institutionId) return <main className="g08-communication-page" dir="rtl"><section className="g08-communication-notice" role="alert"><strong>مرکز ارتباطات در دسترس نیست</strong><p>دسترسی جاری مؤسسه تأیید نشد.</p></section></main>;
  return <main className="g08-communication-page al-lms-ui" dir="rtl" lang="fa">
    <PageHeader eyebrow="مدیریت مؤسسه" title="ارتباطات و اطلاعیه‌ها" description={`اعلان‌های حساب و اطلاعیه‌های درون‌برنامه‌ای برای ${authority?.institution_name || "مؤسسهٔ فعال"}.`} />
    <section className="g08-communication-notice"><CampaignOutlined aria-hidden="true" /><div><strong>ارسال محدود به اعضای واجد شرایط همین مؤسسه است</strong><p>اطلاعیه درون‌برنامه‌ای است؛ پیامک و ایمیل ارسال نمی‌شود. پس از ارسال، فهرست دریافت‌کنندگان ثابت می‌ماند.</p></div></section>
    <CommunicationCenter role="institution" institutionId={institutionId} standalone />
  </main>;
}

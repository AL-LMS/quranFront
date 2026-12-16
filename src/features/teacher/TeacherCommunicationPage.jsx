import CampaignRounded from "@mui/icons-material/CampaignRounded";
import { PageHeader } from "../../design-system/adminComponents";
import { CommunicationCenter } from "../communication/CommunicationCenter";
import "./teacherProfile.css";

export default function TeacherCommunicationPage() {
  return <main className="teacher-communication-page al-lms-ui" dir="rtl" lang="fa">
    <PageHeader eyebrow="ارتباط کلاس" title="اعلان‌ها و ارتباطات" description="اعلان‌های حساب و اطلاعیه‌های درون‌برنامه‌ای کلاس‌های در دسترس شما." />
    <section className="teacher-communication-note"><CampaignRounded aria-hidden="true" /><div><strong>اطلاعیهٔ مربی فقط برای کلاس انتخاب‌شده ارسال می‌شود</strong><p>این صفحه پیامک یا ایمیل ارسال نمی‌کند. دسترسی دریافت‌کنندگان و خواندن اعلان‌ها در سرور کنترل می‌شود.</p></div></section>
    <CommunicationCenter role="teacher" standalone />
  </main>;
}

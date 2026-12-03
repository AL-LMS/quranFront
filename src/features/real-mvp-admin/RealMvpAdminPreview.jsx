import React, { useEffect, useState } from "react";
import {
  syntheticInitialAdministrator,
  syntheticInstitution,
  syntheticMemberships,
} from "./fixtures";
import "./realMvpAdminPreview.css";

const STATUS_CLASS = {
  فعال: "real-mvp-admin__status--active",
  "در انتظار بررسی": "real-mvp-admin__status--pending",
  معلق: "real-mvp-admin__status--suspended",
};

function StatusBadge({ children }) {
  return (
    <span className={`real-mvp-admin__status ${STATUS_CLASS[children] || ""}`}>
      {children}
    </span>
  );
}

function StatePanel({ state, onRetry }) {
  if (state === "loading") {
    return <div className="real-mvp-admin__state" role="status" aria-live="polite">در حال بارگذاری اطلاعات نمونه…</div>;
  }
  if (state === "empty") {
    return <div className="real-mvp-admin__state" role="status">هنوز عضوی برای نمایش وجود ندارد.</div>;
  }
  if (state === "error") {
    return (
      <div className="real-mvp-admin__state real-mvp-admin__state--error" role="alert">
        دریافت اطلاعات نمونه ناموفق بود.
        <button className="real-mvp-admin__text-button" type="button" onClick={onRetry}>تلاش دوبارهٔ نمایشی</button>
      </div>
    );
  }
  if (state === "denied") {
    return <div className="real-mvp-admin__state real-mvp-admin__state--denied" role="alert">دسترسی به پیش‌نمایش مدیریت برای این نقش نمونه مجاز نیست.</div>;
  }
  return null;
}

export default function RealMvpAdminPreview({
  viewState = "ready",
  institution = syntheticInstitution,
  initialAdministrator = syntheticInitialAdministrator,
  memberships = syntheticMemberships,
  onMembershipAction = () => {},
  onRetry = () => {},
}) {
  const [rows, setRows] = useState(memberships);
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState("");
  const [retryCompletedFor, setRetryCompletedFor] = useState(null);
  const selectedMember = rows.find((row) => row.id === selectedId);

  useEffect(() => {
    setRetryCompletedFor((current) => (current === viewState ? current : null));
  }, [viewState]);

  const displayedViewState = retryCompletedFor === viewState ? "ready" : viewState;
  const statePanel = displayedViewState !== "ready" || rows.length === 0;
  const effectiveState = displayedViewState === "ready" && rows.length === 0 ? "empty" : displayedViewState;

  function retryPreview() {
    setRetryCompletedFor(viewState);
    onRetry();
  }

  function applyMockAction(member) {
    const nextStatus = member.status === "فعال" ? "معلق" : "فعال";
    setRows((currentRows) => currentRows.map((row) => (
      row.id === member.id ? { ...row, status: nextStatus } : row
    )));
    setNotice(`وضعیت نمایشی «${member.displayName}» به «${nextStatus}» تغییر کرد؛ داده‌ای ذخیره نشد.`);
    onMembershipAction({ membershipId: member.id, status: nextStatus, synthetic: true });
  }

  return (
    <main className="real-mvp-admin" dir="rtl" aria-labelledby="real-mvp-admin-title">
      <div className="real-mvp-admin__shell">
        <header className="real-mvp-admin__header">
          <div>
            <p className="real-mvp-admin__eyebrow">پیش‌نمایش محلی · فقط دادهٔ ساختگی</p>
            <h1 id="real-mvp-admin-title">مدیریت مؤسسه</h1>
            <p className="real-mvp-admin__intro">نمای کلی حساب‌ها و عضویت‌ها در یک محیط نمایشی مستقل.</p>
          </div>
          <span className="real-mvp-admin__demo-pill">بدون اتصال به API</span>
        </header>

        <StatePanel state={effectiveState} onRetry={retryPreview} />
        {!statePanel && (
          <>
            <section className="real-mvp-admin__overview" aria-label="نمای کلی مؤسسه">
              <article className="real-mvp-admin__card real-mvp-admin__institution-card">
                <div className="real-mvp-admin__card-heading">
                  <span className="real-mvp-admin__icon" aria-hidden="true">⌂</span>
                  <div>
                    <p className="real-mvp-admin__eyebrow">مؤسسه</p>
                    <h2>{institution.name}</h2>
                  </div>
                </div>
                <dl className="real-mvp-admin__details">
                  <div><dt>شناسهٔ نمایشی</dt><dd>{institution.id}</dd></div>
                  <div><dt>کد مؤسسه</dt><dd>{institution.code}</dd></div>
                  <div><dt>محدوده</dt><dd>{institution.region}</dd></div>
                  <div><dt>وضعیت</dt><dd><StatusBadge>{institution.status}</StatusBadge></dd></div>
                </dl>
              </article>

              <article className="real-mvp-admin__card real-mvp-admin__admin-card">
                <div className="real-mvp-admin__card-heading">
                  <span className="real-mvp-admin__icon" aria-hidden="true">✦</span>
                  <div>
                    <p className="real-mvp-admin__eyebrow">اطلاعات مدیریتی نمونه</p>
                    <h2>مدیر آغازین</h2>
                  </div>
                </div>
                <p className="real-mvp-admin__admin-name">{initialAdministrator.displayName}</p>
                <p className="real-mvp-admin__muted">شناسهٔ نمونه: {initialAdministrator.accountId}</p>
                <StatusBadge>{initialAdministrator.appointmentStatus}</StatusBadge>
                <p className="real-mvp-admin__note">این نمایش، انتصاب یا اختیار واقعی ایجاد نمی‌کند.</p>
              </article>
            </section>

            <section className="real-mvp-admin__members" aria-labelledby="real-mvp-members-title">
              <div className="real-mvp-admin__section-heading">
                <div>
                  <p className="real-mvp-admin__eyebrow">فهرست ساختگی</p>
                  <h2 id="real-mvp-members-title">حساب‌ها و عضویت‌ها</h2>
                </div>
                <span className="real-mvp-admin__count">{rows.length} عضویت</span>
              </div>

              {notice && <p className="real-mvp-admin__notice" role="status">{notice}</p>}
              <div className="real-mvp-admin__table-wrap">
                <table>
                  <thead><tr><th scope="col">نام نمایشی</th><th scope="col">شناسهٔ حساب</th><th scope="col">نقش مؤسسه‌ای</th><th scope="col">وضعیت عضویت</th><th scope="col">تعامل ساختگی</th></tr></thead>
                  <tbody>
                    {rows.map((member) => (
                      <tr key={member.id} data-testid={`membership-row-${member.id}`}>
                        <td data-label="نام نمایشی">{member.displayName}</td>
                        <td data-label="شناسهٔ حساب" className="real-mvp-admin__code">{member.accountId}</td>
                        <td data-label="نقش مؤسسه‌ای">{member.roleLabel}</td>
                        <td data-label="وضعیت عضویت"><StatusBadge>{member.status}</StatusBadge></td>
                        <td data-label="تعامل ساختگی">
                          <div className="real-mvp-admin__row-actions">
                            <button
                              className="real-mvp-admin__text-button"
                              type="button"
                              aria-expanded={selectedId === member.id}
                              onClick={() => setSelectedId(selectedId === member.id ? null : member.id)}
                            >
                              {selectedId === member.id ? "بستن جزئیات" : "جزئیات نمایشی"}
                            </button>
                            <button className="real-mvp-admin__action-button" type="button" onClick={() => applyMockAction(member)}>
                              {member.status === "فعال" ? "تعلیق نمایشی" : "فعال‌سازی نمایشی"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selectedMember && (
                <aside className="real-mvp-admin__selected" aria-label="جزئیات عضویت نمونه">
                  جزئیات نمایشی {selectedMember.displayName}: عضویت در {institution.name} با نقش {selectedMember.roleLabel}.
                </aside>
              )}
            </section>
            <footer className="real-mvp-admin__footer">پیش‌نمایش ساختگی است؛ تغییرات فقط در حافظهٔ همین صفحه باقی می‌ماند.</footer>
          </>
        )}
      </div>
    </main>
  );
}

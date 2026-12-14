import { useEffect, useId, useRef } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import "./adminComponents.css";

export function PageHeader({ eyebrow, title, description, actions, className = "" }) {
  return <header className={`al-page-header ${className}`.trim()}>
    <div>{eyebrow && <span className="al-page-eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="al-page-actions">{actions}</div>}
  </header>;
}

export function StatCard({ label, value, note, icon, tone = "purple" }) {
  return <article className={`al-stat-card al-stat-${tone}`}>
    {icon && <span className="al-stat-icon" aria-hidden="true">{icon}</span>}
    <span className="al-stat-label">{label}</span><strong>{value}</strong>{note && <small>{note}</small>}
  </article>;
}

export function DataTable({ columns, rows, rowKey, empty, className = "" }) {
  if (!rows?.length) return empty || <EmptyState title="داده‌ای برای نمایش نیست" />;
  return <div className={`al-data-table-wrap ${className}`.trim()}><table className="al-data-table"><thead><tr>{columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={rowKey ? rowKey(row) : index}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function FilterBar({ children, onSubmit, className = "" }) {
  return <form className={`al-filter-bar ${className}`.trim()} onSubmit={onSubmit}>{children}</form>;
}

export function StatusBadge({ children, tone = "neutral" }) {
  return <span className={`al-status-badge al-status-${tone}`}>{children}</span>;
}

export function ChartCard({ title, description, actions, children, className = "" }) {
  const headingId = useId();
  return <section className={`al-chart-card ${className}`.trim()} aria-labelledby={headingId}>
    <header><div><h2 id={headingId}>{title}</h2>{description && <p>{description}</p>}</div>{actions}</header>{children}
  </section>;
}

export function DetailDrawer({ open, title, onClose, children, actions }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKeyDown = (event) => { if (event.key === "Escape") onClose?.(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="al-drawer-layer"><button className="al-drawer-scrim" type="button" aria-label="بستن جزئیات" onClick={onClose} />
    <section className="al-detail-drawer" role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button ref={closeRef} type="button" aria-label="بستن" onClick={onClose}><CloseRounded /></button></header>
      <div className="al-detail-drawer-content">{children}</div>{actions && <footer>{actions}</footer>}
    </section>
  </div>;
}

export function ConfirmDialog({ open, title, description, confirmLabel = "تأیید", cancelLabel = "بازگشت", busy = false, onConfirm, onCancel, tone = "warning" }) {
  const cancelRef = useRef(null);
  useEffect(() => { if (open) cancelRef.current?.focus(); }, [open]);
  if (!open) return null;
  return <div className="al-dialog-layer"><button type="button" className="al-dialog-scrim" aria-label={cancelLabel} onClick={onCancel} />
    <section className="al-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="al-confirm-title" aria-describedby="al-confirm-description">
      <span className={`al-confirm-icon al-confirm-${tone}`} aria-hidden="true"><WarningAmberRounded /></span><h2 id="al-confirm-title">{title}</h2><p id="al-confirm-description">{description}</p>
      <footer><button ref={cancelRef} className="al-button al-button-secondary" type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button><button className="al-button" type="button" disabled={busy} onClick={onConfirm}>{busy ? "در حال ثبت…" : confirmLabel}</button></footer>
    </section>
  </div>;
}

export function FormField({ label, hint, error, id, children }) {
  return <div className="al-form-field"><label htmlFor={id}>{label}</label>{children}{error ? <small className="al-form-error" role="alert">{error}</small> : hint && <small>{hint}</small>}</div>;
}

export function Skeleton({ className = "", lines = 1, label = "در حال دریافت اطلاعات" }) {
  return <div className={`al-skeleton ${className}`.trim()} role="status" aria-label={label} aria-busy="true">{Array.from({ length: lines }, (_, index) => <i key={index} />)}</div>;
}

export function EmptyState({ title, description, action }) {
  return <section className="al-admin-empty"><h2>{title}</h2>{description && <p>{description}</p>}{action}</section>;
}

export function ErrorState({ title = "اطلاعات در دسترس نیست", description, onRetry, retrying = false }) {
  return <section className="al-admin-error" role="alert"><h2>{title}</h2>{description && <p>{description}</p>}{onRetry && <button className="al-button al-button-secondary" type="button" disabled={retrying} onClick={onRetry}>{retrying ? "در حال تلاش…" : "تلاش دوباره"}</button>}</section>;
}

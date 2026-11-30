import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import { ArrowForwardRounded, RefreshRounded } from "@mui/icons-material";
import { validCourseId } from "../uuidCatalogLocal/uuidCatalogApi";
import { PILOT04_COOKIE_SESSION } from "../pilot04Auth/pilot04Session";
import {
  changeCourseAccess, decideCourseAccess, listAdminAccessRequests, listStudentAccessRequests,
  listStudentGrants, requestCourseAccess,
} from "./pilotAccessApi";

export default function PilotAccessPage({ admin = false, sessionMode = false }) {
  const CATALOG = sessionMode ? "/__pilot04/student" : "/__preview/m5-uuid";
  const { courseId = "" } = useParams();
  const [input, setInput] = useState("");
  const [token, setToken] = useState(sessionMode ? PILOT04_COOKIE_SESSION : "");
  const [items, setItems] = useState([]);
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async (currentToken = token) => {
    if (!currentToken) return;
    setLoading(true);
    setError("");
    try {
      const rows = admin
        ? await listAdminAccessRequests(currentToken)
        : await listStudentAccessRequests(currentToken);
      const active = admin ? [] : await listStudentGrants(currentToken);
      setItems(rows);
      setGrants(active);
    } catch (cause) {
      setError(cause.message || "دریافت اطلاعات دسترسی ناموفق بود.");
      if (cause.status === 403 && !sessionMode) setToken("");
    } finally { setLoading(false); }
  }, [admin, token, sessionMode]);

  useEffect(() => { if (token) refresh(token); /* token is intentionally page-memory only */ }, [token, refresh]);

  function connect(event) {
    event.preventDefault();
    const value = input.trim();
    if (!/^[A-Za-z0-9_-]{24,200}$/.test(value)) {
      setError("توکن موقت محلی معتبر نیست.");
      return;
    }
    setError(""); setInput(""); setToken(value);
  }

  async function submitRequest() {
    if (busy || !validCourseId(courseId)) return;
    setBusy("student"); setError(""); setNotice("");
    try {
      await requestCourseAccess(courseId, token);
      await refresh(token);
      setNotice("درخواست دسترسی آزمایشی ثبت شد و در انتظار بررسی مدیر است.");
    } catch (cause) { setError(cause.message || "ثبت درخواست ناموفق بود."); }
    finally { setBusy(null); }
  }

  async function decide(id, action) {
    if (busy) return;
    setBusy(id); setError(""); setNotice("");
    try {
      await decideCourseAccess(id, action, token);
      await refresh(token);
      setNotice(action === "approve" ? "دسترسی آزمایشی فعال شد." : "درخواست دسترسی آزمایشی رد شد.");
    } catch (cause) { setError(cause.message || "بررسی درخواست ناموفق بود."); }
    finally { setBusy(null); }
  }

  async function change(id, action) {
    if (busy) return;
    setBusy(id); setError(""); setNotice("");
    try {
      await changeCourseAccess(id, action, token);
      await refresh(token);
      setNotice(action === "withdraw" ? "درخواست در انتظار بررسی پس گرفته شد." : "دسترسی لغو شد و نشانی درس‌ها دیگر باز نمی‌شود.");
    } catch (cause) { setError(cause.message || "تغییر دسترسی ناموفق بود."); }
    finally { setBusy(null); }
  }

  const current = items.find((item) => item.course_id === courseId);
  const active = grants.includes(courseId);

  return (
    <Box dir="rtl" lang="fa" sx={{ minHeight: "100vh", bgcolor: "#f7f7fd", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="md">
        <Stack spacing={2.5}>
          <Button component={Link} to={CATALOG} startIcon={<ArrowForwardRounded />} sx={{ alignSelf: "flex-start" }}>
            بازگشت به فهرست دوره‌ها
          </Button>
          <Paper elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, color: "white", background: "linear-gradient(115deg,#29275e,#5544ac)" }}>
            <Typography component="h1" variant="h4" fontWeight={850}>
              {admin ? "بررسی درخواست‌های دسترسی" : "دسترسی آزمایشی به دوره"}
            </Typography>
            <Typography sx={{ mt: 1, lineHeight: 2, opacity: .92 }}>
              {admin ? "درخواست‌های ساختگی را تأیید یا رد کنید." : "یک دانشجوی ساختگی می‌تواند برای دورهٔ عمومی درخواست دسترسی بفرستد."}
              {" این محیط فقط محلی است و محتوای واقعی یا خرید ندارد."}
            </Typography>
          </Paper>
          {!token ? (
            <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, maxWidth: 620 }}>
              <Stack component="form" spacing={2} onSubmit={connect} autoComplete="off">
                <Alert severity="info">توکن موقت {admin ? "مدیر" : "هنرجو"} را از ترمینال backend وارد کنید. توکن فقط در حافظهٔ این صفحه می‌ماند.</Alert>
                <TextField label={`توکن ${admin ? "مدیر" : "هنرجوی"} محلی`} type="password" autoComplete="new-password" value={input} onChange={(event) => setInput(event.target.value)} inputProps={{ maxLength: 200 }} />
                <Button type="submit" variant="contained">اتصال به محیط آزمایشی</Button>
                {error && <Alert severity="error" role="alert">{error}</Alert>}
              </Stack>
            </Paper>
          ) : (
            <Stack spacing={2}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                <Chip label={admin ? "نقش مدیر ساختگی" : "هنرجوی ساختگی"} color="primary" />
                <Stack direction="row" gap={1}>
                  <Button onClick={() => refresh()} startIcon={<RefreshRounded />} disabled={loading || busy !== null}>تازه‌سازی</Button>
                  {!sessionMode && <Button onClick={() => { setToken(""); setItems([]); setGrants([]); setNotice(""); }}>قطع اتصال</Button>}
                </Stack>
              </Stack>
              {loading && <Box role="status" sx={{ display: "flex", gap: 1, alignItems: "center" }}><CircularProgress size={20} />در حال بارگذاری…</Box>}
              {error && <Alert severity="error" role="alert">{error}</Alert>}
              {notice && <Alert severity="success" role="status">{notice}</Alert>}
              {!admin && validCourseId(courseId) && (
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                  <Typography component="h2" variant="h6" fontWeight={800}>درخواست برای دورهٔ انتخاب‌شده</Typography>
                  {active ? <Stack spacing={1} sx={{ mt: 1 }}><Alert severity="success">دسترسی آزمایشی این دوره فعال است.</Alert><Button component={Link} to={sessionMode ? `/__pilot04/student/courses/${courseId}/learn` : `/__pilot/learn/${courseId}`} variant="contained">ورود به درس‌های دوره</Button></Stack>
                    : current ? <Alert severity={["rejected", "withdrawn", "revoked"].includes(current.status) ? "warning" : "info"} sx={{ mt: 1 }}>
                      وضعیت: {({ pending: "در انتظار بررسی", rejected: "ردشده", withdrawn: "پس‌گرفته‌شده", revoked: "لغوشده" })[current.status] || current.status}
                    </Alert> : <Button sx={{ mt: 1 }} variant="contained" disabled={busy !== null} onClick={submitRequest}>درخواست دسترسی آزمایشی</Button>}
                </Paper>
              )}
              <Stack spacing={1.5}>
                <Typography component="h2" variant="h6" fontWeight={800}>{admin ? "درخواست‌ها" : "درخواست‌های من"}</Typography>
                {!loading && items.length === 0 && <Alert severity="info">درخواستی ثبت نشده است.</Alert>}
                {items.map((item) => (
                  <Paper key={item.id} variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                    <Stack spacing={1}>
                      <Typography fontWeight={800}>{item.title}</Typography>
                      <Typography dir="ltr" fontSize=".78rem">{item.course_id}</Typography>
                      <Alert severity={item.access_active ? "success" : item.status === "rejected" ? "warning" : "info"}>
                        {item.access_active ? "دسترسی فعال آزمایشی" : ({ pending: "در انتظار بررسی", rejected: "درخواست رد شده", withdrawn: "درخواست پس گرفته شد", revoked: "دسترسی لغو شده" })[item.status]}
                      </Alert>
                      {admin && item.status === "pending" && (
                        <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
                          <Button variant="contained" disabled={busy !== null} onClick={() => decide(item.id, "approve")}>تأیید دسترسی آزمایشی</Button>
                          <Button color="error" variant="outlined" disabled={busy !== null} onClick={() => decide(item.id, "reject")}>رد درخواست</Button>
                        </Stack>
                      )}
                      {!admin && item.status === "pending" && <Button color="warning" disabled={busy !== null} onClick={() => change(item.id, "withdraw")}>پس‌گرفتن درخواست</Button>}
                      {admin && item.status === "approved" && item.access_active && <Button color="error" variant="outlined" disabled={busy !== null} onClick={() => change(item.id, "revoke")}>لغو دسترسی</Button>}
                      {!admin && item.access_active && <Button component={Link} to={sessionMode ? `/__pilot04/student/courses/${item.course_id}/learn` : `/__pilot/learn/${item.course_id}`} variant="contained">ورود به درس‌ها</Button>}
                    </Stack>
                  </Paper>
                ))}
              </Stack>
              <Alert severity="info">این مجوز فقط داده‌ای ساختگی در پایگاه محلی پایلوت است؛ هیچ درس واقعی، پرداخت یا حساب شخصی فعال نمی‌شود.</Alert>
            </Stack>
          )}
        </Stack>
      </Container>
    </Box>
  );
}

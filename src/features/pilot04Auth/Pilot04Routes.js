import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import M6ManagementLocalPage from "../m6ManagementLocal/M6ManagementLocalPage";
import M6ReviewLocalPage from "../m6ReviewLocal/M6ReviewLocalPage";
import PilotAccessPage from "../pilotAccess/PilotAccessPage";
import PilotLearningPage from "../pilotAccess/PilotLearningPage";
import UuidCatalogLocalPage from "../uuidCatalogLocal/UuidCatalogLocalPage";
import { pilot04Login, pilot04Logout, pilot04Me } from "./pilot04Api";

const Context = createContext(null);
const HOME = { manager: "/__pilot04/manager", reviewer: "/__pilot04/reviewer", admin: "/__pilot04/admin/access", student: "/__pilot04/student" };
const LABELS = { manager: "مدیر دوره", reviewer: "بازبین انتشار", admin: "مدیر دسترسی", student: "هنرجو" };
const useSession = () => useContext(Context);

function Provider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    pilot04Me().then((value) => { if (active) setUser(value); }).catch(() => {}).finally(() => { if (active) setReady(true); });
    const expired = () => { setUser(null); navigate("/__pilot04/login", { replace: true }); };
    window.addEventListener("pilot04-session-expired", expired);
    const timer = window.setInterval(() => pilot04Me().catch(expired), 60_000);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("pilot04-session-expired", expired); };
  }, [navigate]);
  const value = useMemo(() => ({ user, ready, async login(alias, password) { const next = await pilot04Login(alias, password); setUser(next); navigate(HOME[next.role], { replace: true }); }, async logout() { try { await pilot04Logout(); } finally { setUser(null); navigate("/__pilot04/login", { replace: true }); } } }), [user, ready, navigate]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function Login() {
  const { user, ready, login } = useSession();
  const [alias, setAlias] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  if (!ready) return <Box role="status" sx={{ p: 4 }}>در حال بررسی نشست…</Box>;
  if (user) return <Navigate to={HOME[user.role]} replace />;
  async function submit(event) { event.preventDefault(); if (busy) return; setBusy(true); setError(""); try { await login(alias, password); } catch (cause) { setError(cause.message || "ورود انجام نشد."); } finally { setBusy(false); setPassword(""); } }
  return <Box dir="rtl" lang="fa" sx={{ minHeight: "100vh", bgcolor: "#f5f4fa", display: "grid", placeItems: "center", p: 2 }}><Container maxWidth="sm"><Paper sx={{ p: { xs: 3, sm: 5 }, borderRadius: 4 }}><Stack component="form" spacing={2.5} onSubmit={submit}>
    <Typography component="h1" variant="h4" fontWeight={850}>ورود به پایلوت محلی AL-LMS</Typography>
    <Typography color="text.secondary" lineHeight={2}>حساب‌های ساختگی مدیر دوره، بازبین، مدیر دسترسی و هنرجو. این محیط فقط برای توسعهٔ محلی است.</Typography>
    <TextField label="نام کاربری مستعار" autoComplete="username" value={alias} onChange={(e) => setAlias(e.target.value)} required inputProps={{ maxLength: 32 }} />
    <TextField label="گذرواژه" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required inputProps={{ maxLength: 256 }} />
    {error && <Alert severity="error" role="alert">{error}</Alert>}
    <Button type="submit" variant="contained" disabled={busy}>{busy ? "در حال ورود…" : "ورود"}</Button>
  </Stack></Paper></Container></Box>;
}

function Guard({ role, children }) {
  const { user, ready, logout } = useSession();
  if (!ready) return <Box role="status" sx={{ p: 4 }}>در حال بررسی نشست…</Box>;
  if (!user) return <Navigate to="/__pilot04/login" replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return <Box dir="rtl" lang="fa"><Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ p: 1.5, bgcolor: "#25234f", color: "white" }}><Typography>{LABELS[user.role]} · {user.alias} · پایلوت محلی</Typography><Button color="inherit" onClick={logout}>خروج</Button></Stack>{children}</Box>;
}

export default function Pilot04Routes() {
  return <Provider><Routes>
    <Route path="login" element={<Login />} />
    <Route path="manager" element={<Guard role="manager"><M6ManagementLocalPage sessionMode enableLocalReview /></Guard>} />
    <Route path="reviewer" element={<Guard role="reviewer"><M6ReviewLocalPage sessionMode /></Guard>} />
    <Route path="admin/access" element={<Guard role="admin"><PilotAccessPage admin sessionMode /></Guard>} />
    <Route path="student" element={<Guard role="student"><UuidCatalogLocalPage pilot04Access /></Guard>} />
    <Route path="student/:courseId" element={<Guard role="student"><UuidCatalogLocalPage pilot04Access /></Guard>} />
    <Route path="student/courses/:courseId/access" element={<Guard role="student"><PilotAccessPage sessionMode /></Guard>} />
    <Route path="student/courses/:courseId/learn" element={<Guard role="student"><PilotLearningPage sessionMode /></Guard>} />
    <Route path="student/courses/:courseId/learn/lessons/:lessonId" element={<Guard role="student"><PilotLearningPage sessionMode /></Guard>} />
    <Route path="*" element={<Navigate to="login" replace />} />
  </Routes></Provider>;
}

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import { ArrowForwardRounded } from "@mui/icons-material";
import { validCourseId } from "../uuidCatalogLocal/uuidCatalogApi";
import { getPilotLesson, listPilotLessons } from "./pilotLearningApi";
import { PILOT04_COOKIE_SESSION } from "../pilot04Auth/pilot04Session";

export default function PilotLearningPage({ sessionMode = false }) {
  const CATALOG = sessionMode ? "/__pilot04/student" : "/__preview/m5-uuid";
  const { courseId = "", lessonId = "" } = useParams();
  const [input, setInput] = useState(""); const [token, setToken] = useState(sessionMode ? PILOT04_COOKIE_SESSION : "");
  const [page, setPage] = useState(null); const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  useEffect(() => {
    if (!token || !validCourseId(courseId)) return undefined;
    let current = true; setLoading(true); setError(""); setPage(null); setLesson(null);
    Promise.all([listPilotLessons(courseId, token), lessonId ? getPilotLesson(courseId, lessonId, token) : Promise.resolve(null)])
      .then(([lessons, selected]) => { if (current) { setPage(lessons); setLesson(selected); setLoading(false); } })
      .catch((cause) => { if (current) { setError(cause.message || "محتوای درس در دسترس نیست."); setLoading(false); } });
    return () => { current = false; };
  }, [token, courseId, lessonId]);
  function connect(event) {
    event.preventDefault(); const value = input.trim();
    if (!/^[A-Za-z0-9_-]{24,200}$/.test(value)) { setError("توکن هنرجوی محلی معتبر وارد کنید."); return; }
    setInput(""); setError(""); setToken(value);
  }
  return <Box dir="rtl" lang="fa" sx={{ minHeight: "100vh", bgcolor: "#f7f7fd", py: { xs: 3, md: 5 } }}>
    <Container maxWidth="lg"><Stack spacing={2.5}>
      <Button component={Link} to={CATALOG} startIcon={<ArrowForwardRounded />} sx={{ alignSelf: "flex-start" }}>بازگشت به فهرست دوره‌ها</Button>
      <Paper elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, color: "white", background: "linear-gradient(115deg,#29275e,#5544ac)" }}>
        <Typography component="h1" variant="h4" fontWeight={850}>{page?.course.title || "یادگیری آزمایشی"}</Typography>
        <Typography sx={{ mt: 1, lineHeight: 2, opacity: .92 }}>درس‌های متنی دوره برای هنرجوی دارای دسترسی فعال؛ دادهٔ ساختگی و فقط محلی.</Typography>
      </Paper>
      {!token ? <Paper variant="outlined" sx={{ p: 3, maxWidth: 620 }}><Stack component="form" onSubmit={connect} spacing={2}>
        <Alert severity="info">برای مشاهدهٔ درس‌ها، توکن موقت هنرجو را از ترمینال backend وارد کنید. توکن فقط در حافظهٔ همین صفحه می‌ماند.</Alert>
        <TextField label="توکن هنرجوی محلی" type="password" autoComplete="new-password" value={input} onChange={(event) => setInput(event.target.value)} />
        <Button variant="contained" type="submit">بررسی دسترسی و ورود به درس‌ها</Button>
      </Stack></Paper> : loading ? <Box role="status"><CircularProgress size={20} /> در حال بررسی دسترسی…</Box> : error ? <Alert severity="error" role="alert">دسترسی رد شد یا دوره/درس در دسترس نیست. {error}</Alert> : page && <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(230px, .65fr) 1.7fr" }, gap: 2, alignItems: "start" }}>
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}><Typography component="h2" variant="h6" fontWeight={800}>فهرست درس‌ها</Typography>
          {page.items.length === 0 ? <Alert sx={{ mt: 2 }} severity="info">هنوز درسی برای این دوره ثبت نشده است.</Alert> : <Stack spacing={1} sx={{ mt: 1.5 }}>
            {page.items.map((item, index) => <Button key={item.id} component={Link} to={sessionMode ? `/__pilot04/student/courses/${courseId}/learn/lessons/${item.id}` : `/__pilot/learn/${courseId}/lessons/${item.id}`} variant={lesson?.id === item.id ? "contained" : "outlined"} sx={{ justifyContent: "flex-start", textAlign: "right" }}>{index + 1}. {item.title}</Button>)}
          </Stack>}
        </Paper>
        <Paper variant="outlined" sx={{ p: { xs: 2.5, md: 4 }, minHeight: 260, borderRadius: 3 }}>
          {lesson ? <><Typography component="h2" variant="h5" fontWeight={800}>{lesson.title}</Typography><Typography component="div" sx={{ mt: 2.5, lineHeight: 2.2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{lesson.body}</Typography></> : <Alert severity="info">برای شروع، یک درس را از فهرست انتخاب کنید.</Alert>}
        </Paper>
      </Box>}
      <Alert severity="info">اگر دسترسی یا انتشار لغو شود، بازکردن دوبارهٔ نشانی درس نیز مسدود می‌شود؛ در حالت پایدار، داده‌ها در فایل SQLite محلی باقی می‌مانند.</Alert>
    </Stack></Container>
  </Box>;
}

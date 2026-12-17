const PREFIX = "/api/v2/auth";
const newIdempotencyKey = () => crypto.randomUUID();

export class Greenfield07ApiError extends Error {
  constructor(status, code) {
    super("Authentication request failed");
    this.name = "Greenfield07ApiError";
    this.status = status;
    this.code = code;
  }
}

export function createGreenfield07HttpApi({ fetcher = (...args) => fetch(...args), xhrFactory = () => new XMLHttpRequest() } = {}) {
  let csrfToken = "";

  async function request(path, { method = "GET", body, basePath = PREFIX, extraHeaders = {} } = {}) {
    const headers = { Accept: "application/json", ...extraHeaders };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") {
      try {
        const csrf = await fetcher(`${PREFIX}/csrf`, {
          method: "GET", credentials: "include", cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!csrf.ok) {
          let code = "csrf_unavailable";
          try { code = (await csrf.json())?.code || code; } catch { /* bounded generic response */ }
          throw new Greenfield07ApiError(csrf.status, code);
        }
        const payload = await csrf.json();
        if (typeof payload?.csrf_token !== "string" || !payload.csrf_token) {
          throw new Greenfield07ApiError(502, "csrf_unavailable");
        }
        csrfToken = payload.csrf_token;
      } catch (error) {
        if (error instanceof Greenfield07ApiError) throw error;
        throw new Greenfield07ApiError(0, "network_error");
      }
      headers["X-CSRF-Token"] = csrfToken;
    }
    let response;
    try {
      response = await fetcher(`${basePath}${path}`, {
        method, credentials: "include", cache: "no-store", headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Greenfield07ApiError(0, "network_error");
    }
    if (!response.ok) {
      let code = "request_failed";
      try { code = (await response.json())?.code || code; } catch { /* safe generic error */ }
      if (response.status === 401) csrfToken = "";
      throw new Greenfield07ApiError(response.status, code);
    }
    if (response.status === 204) return null;
    try { return await response.json(); } catch { throw new Greenfield07ApiError(502, "invalid_response"); }
  }

  function challenge(payload) {
    if (typeof payload?.challenge_id !== "string" || !payload.challenge_id ||
        typeof payload.expires_in !== "number" || payload.expires_in <= 0) {
      throw new Greenfield07ApiError(502, "invalid_response");
    }
    return { challengeId: payload.challenge_id, expiresIn: payload.expires_in };
  }

  function analyticsQuery({ dateFrom, dateTo, courseId, classId, ownership } = {}) {
    const query = new URLSearchParams();
    if (dateFrom) query.set("date_from", dateFrom);
    if (dateTo) query.set("date_to", dateTo);
    if (courseId) query.set("course_id", courseId);
    if (classId) query.set("class_id", classId);
    if (ownership && ownership !== "all") query.set("ownership", ownership);
    return query.toString();
  }

  function analyticsCsvUrl(path, filters) {
    const query = analyticsQuery(filters);
    return `/api/v2${path}/export.csv${query ? `?${query}` : ""}`;
  }

  function signedIn(payload) {
    if (payload?.authenticated !== true || typeof payload.csrf_token !== "string" || !payload.csrf_token) {
      throw new Greenfield07ApiError(502, "invalid_response");
    }
    csrfToken = payload.csrf_token;
    return { authenticated: true };
  }

  return Object.freeze({
    async signup({ phone, password, requestedRole = "student" }) {
      if (!["student", "teacher", "institution"].includes(requestedRole)) throw new Greenfield07ApiError(400, "invalid_request");
      return challenge(await request("/signup", { method: "POST", body: { phone, password, requested_role: requestedRole } }));
    },
    async requestRegistrationOtp(phone) {
      return challenge(await request("/registration/otp/request", { method: "POST", body: { phone } }));
    },
    async requestPasswordRecovery(phone) {
      return challenge(await request("/password/recovery/request", { method: "POST", body: { phone } }));
    },
    async resetPassword({ challengeId, code, password, passwordConfirmation }) {
      const payload = await request("/password/recovery/reset", {
        method: "POST", body: {
          challenge_id: challengeId, code, password,
          password_confirmation: passwordConfirmation,
        },
      });
      if (payload?.password_reset !== true) throw new Greenfield07ApiError(502, "invalid_response");
      return { passwordReset: true };
    },
    async verifyPhone(challengeId, code) {
      const payload = await request("/phone/verify", { method: "POST", body: { challenge_id: challengeId, code } });
      if (payload?.phone_verified !== true || typeof payload.account_id !== "string" ||
          !["student", "teacher", "institution"].includes(payload.primary_role) ||
          !["not_required", "pending", "approved", "rejected"].includes(payload.approval_state)) throw new Greenfield07ApiError(502, "invalid_response");
      return { accountId: payload.account_id, primaryRole: payload.primary_role, approvalState: payload.approval_state };
    },
    async signinPassword(phone, password) { return signedIn(await request("/signin/password", { method: "POST", body: { phone, password } })); },
    async requestSigninOtp(phone) { return challenge(await request("/signin/otp/request", { method: "POST", body: { phone } })); },
    async signinOtp(challengeId, code) { return signedIn(await request("/signin/otp/verify", { method: "POST", body: { challenge_id: challengeId, code } })); },
    async session() { return request("/session"); },
    async profile() { return request("/me"); },
    async securityProfile() { return request("/security/profile"); },
    async ownSessions(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/security/sessions${query.size ? `?${query}` : ""}`);
    },
    async revokeOwnSession(sessionId) { return request(`/security/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" }); },
    async requestClassEnrollment(classId) {
      return request("/requests", { method: "POST", basePath: "/api/v2/enrollment", body: { class_id: classId } });
    },
    async studentEnrollmentRequests() { return request("/enrollment-requests", { basePath: "/api/v2/student" }); },
    async studentClasses(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/classes${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/student" });
    },
    async teacherAssessmentCenter(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/assessments${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/teacher" });
    },
    async teacherWorkspace() { return request("/workspace", { basePath: "/api/v2/teacher" }); },
    async teacherProfile() { return request("/profile", { basePath: "/api/v2/teacher" }); },
    async teacherSchedule({ from, to, scope = "all", page = 1, pageSize = 50 } = {}) {
      const query = new URLSearchParams({ from, to, scope, page: String(page), page_size: String(pageSize) });
      return request(`/schedule?${query}`, { basePath: "/api/v2/teacher" });
    },
    async studentSchedule({ from, to, classId, page = 1, pageSize = 50 } = {}) {
      const query = new URLSearchParams({ from, to, page: String(page), page_size: String(pageSize) });
      if (classId) query.set("class_id", classId);
      return request(`/schedule?${query}`, { basePath: "/api/v2/student" });
    },
    async teacherWorkspaceClass(classId) { return request(`/classes/${encodeURIComponent(classId)}/workspace`, { basePath: "/api/v2/teacher" }); },
    async teacherWorkspaceRoster(classId) { return request(`/classes/${encodeURIComponent(classId)}/students`, { basePath: "/api/v2/teacher" }); },
    async teacherWorkspaceSessions(classId) { return request(`/classes/${encodeURIComponent(classId)}/sessions`, { basePath: "/api/v2/teacher" }); },
    async teacherCreateSession(classId, { title, startsAt, endsAt }) {
      return request(`/classes/${encodeURIComponent(classId)}/sessions`, { method: "POST", basePath: "/api/v2/teacher", body: { title, starts_at: startsAt, ends_at: endsAt } });
    },
    async teacherUpdateSession(classId, sessionId, { title, startsAt, endsAt, expectedRevision }) {
      return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}`, { method: "PUT", basePath: "/api/v2/teacher", body: { title, starts_at: startsAt, ends_at: endsAt, expected_revision: expectedRevision } });
    },
    async teacherSetSessionStatus(classId, sessionId, status, expectedRevision) {
      return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/status`, { method: "POST", basePath: "/api/v2/teacher", body: { status, expected_revision: expectedRevision } });
    },
    async teacherSessionMaterials(classId, sessionId) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials`, { basePath: "/api/v2/teacher" }); },
    async studentSessionMaterials(classId, sessionId) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials`, { basePath: "/api/v2/student" }); },
    async teacherCreateMaterial(classId, sessionId, payload) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherUpdateMaterial(classId, sessionId, materialId, payload) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials/${encodeURIComponent(materialId)}`, { method: "PUT", basePath: "/api/v2/teacher", body: payload }); },
    async teacherSetMaterialStatus(classId, sessionId, materialId, status, expectedRevision) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials/${encodeURIComponent(materialId)}/status`, { method: "POST", basePath: "/api/v2/teacher", body: { status, expected_revision: expectedRevision } }); },
    async teacherReorderMaterials(classId, sessionId, materialIds) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials/reorder`, { method: "POST", basePath: "/api/v2/teacher", body: { material_ids: materialIds } }); },
    async teacherUploadMaterial(classId, sessionId, { title, kind, file, onProgress = () => {} }) {
      try {
        const csrf = await fetcher(`${PREFIX}/csrf`, { method: "GET", credentials: "include", cache: "no-store", headers: { Accept: "application/json" } });
        if (!csrf.ok) throw new Greenfield07ApiError(csrf.status, "csrf_unavailable");
        const token = (await csrf.json())?.csrf_token;
        if (!token) throw new Greenfield07ApiError(502, "csrf_unavailable");
        return await new Promise((resolve, reject) => {
          const xhr = xhrFactory(); xhr.open("POST", `/api/v2/teacher/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/materials/upload`);
          xhr.withCredentials = true; xhr.setRequestHeader("X-CSRF-Token", token); xhr.setRequestHeader("Accept", "application/json");
          xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
          xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) { try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Greenfield07ApiError(502, "invalid_response")); } } else { let code = "request_failed"; try { code = JSON.parse(xhr.responseText)?.code || code; } catch {} reject(new Greenfield07ApiError(xhr.status, code)); } };
          xhr.onerror = () => reject(new Greenfield07ApiError(0, "network_error"));
          const data = new FormData(); data.append("title", title); data.append("kind", kind); data.append("file", file); xhr.send(data);
        });
      } catch (error) { if (error instanceof Greenfield07ApiError) throw error; throw new Greenfield07ApiError(0, "network_error"); }
    },
    async teacherMaterialFileUrl(materialId) { return `/api/v2/teacher/materials/${encodeURIComponent(materialId)}/file`; },
    async studentMaterialFileUrl(materialId) { return `/api/v2/student/materials/${encodeURIComponent(materialId)}/file`; },
    async studentWorkspace() { return request("/workspace", { basePath: "/api/v2/student" }); },
    async studentWorkspaceClass(classId) { return request(`/classes/${encodeURIComponent(classId)}/workspace`, { basePath: "/api/v2/student" }); },
    async teacherSessionAttendance(classId, sessionId) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/attendance`, { basePath: "/api/v2/teacher" }); },
    async teacherRecordAttendance(classId, sessionId, enrollmentId, payload) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/attendance/${encodeURIComponent(enrollmentId)}`, { method: "PUT", basePath: "/api/v2/teacher", body: payload }); },
    async teacherRecordAttendanceBulk(classId, sessionId, items) { return request(`/classes/${encodeURIComponent(classId)}/sessions/${encodeURIComponent(sessionId)}/attendance/bulk`, { method: "POST", basePath: "/api/v2/teacher", body: { items } }); },
    async teacherClassAttendanceSummary(classId) { return request(`/classes/${encodeURIComponent(classId)}/attendance-summary`, { basePath: "/api/v2/teacher" }); },
    async studentAttendance() { return request("/attendance", { basePath: "/api/v2/student" }); },
    async studentClassAttendance(classId) { return request(`/classes/${encodeURIComponent(classId)}/attendance`, { basePath: "/api/v2/student" }); },
    async teacherClassGradebook(classId) { return request(`/classes/${encodeURIComponent(classId)}/gradebook`, { basePath: "/api/v2/teacher" }); },
    async studentClassGradebook(classId) { return request(`/classes/${encodeURIComponent(classId)}/gradebook`, { basePath: "/api/v2/student" }); },
    async platformAnalytics(filters = {}) { const query = analyticsQuery(filters); return request(`/analytics${query ? `?${query}` : ""}`, { basePath: "/api/v2/platform" }); },
    platformAnalyticsCsvUrl(filters = {}) { return analyticsCsvUrl("/platform/analytics", filters); },
    async platformActivity(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/activity${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/platform" });
    },
    platformActivityCsvUrl(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return `/api/v2/platform/activity/export.csv${query.size ? `?${query}` : ""}`;
    },
    async adminInstitutionAnalytics(institutionId, filters = {}) { const query = analyticsQuery(filters); return request(`/institutions/${encodeURIComponent(institutionId)}/analytics${query ? `?${query}` : ""}`, { basePath: "/api/v2/admin" }); },
    adminInstitutionAnalyticsCsvUrl(institutionId, filters = {}) { return analyticsCsvUrl(`/admin/institutions/${encodeURIComponent(institutionId)}/analytics`, filters); },
    async teacherAnalytics(filters = {}) { const query = analyticsQuery(filters); return request(`/analytics${query ? `?${query}` : ""}`, { basePath: "/api/v2/teacher" }); },
    teacherAnalyticsCsvUrl(filters = {}) { return analyticsCsvUrl("/teacher/analytics", filters); },
    async studentAnalytics(filters = {}) { const query = analyticsQuery(filters); return request(`/analytics${query ? `?${query}` : ""}`, { basePath: "/api/v2/student" }); },
    async teacherSetGradeWeights(classId, assignmentWeight, examWeight) { return request(`/classes/${encodeURIComponent(classId)}/gradebook/weights`, { method: "PUT", basePath: "/api/v2/teacher", body: { assignment_weight: assignmentWeight, exam_weight: examWeight } }); },
    async teacherStudentSkills(classId, studentId) { return request(`/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/skills`, { basePath: "/api/v2/teacher" }); },
    async teacherAddSkillAssessment(classId, studentId, payload) { return request(`/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/skills`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherGenerateReportCard(classId, studentId) { return request(`/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/report-cards`, { method: "POST", basePath: "/api/v2/teacher", body: {} }); },
    async teacherStudentReportCards(classId, studentId) { return request(`/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}/report-cards`, { basePath: "/api/v2/teacher" }); },
    async teacherPublishReportCard(reportId) { return request(`/report-cards/${encodeURIComponent(reportId)}/publish`, { method: "POST", basePath: "/api/v2/teacher", body: {} }); },
    async studentReportCards() { return request("/report-cards", { basePath: "/api/v2/student" }); },
    async adminInstitutionAttendanceSummary(institutionId) { return request(`/institutions/${encodeURIComponent(institutionId)}/attendance-summary`, { basePath: "/api/v2/admin" }); },
    async adminInstitutionGradebookSummary(institutionId) { return request(`/institutions/${encodeURIComponent(institutionId)}/gradebook-summary`, { basePath: "/api/v2/admin" }); },
    async teacherAssignmentSummary() { return request("/assignments/summary", { basePath: "/api/v2/teacher" }); },
    async studentAssignmentSummary() { return request("/assignments/summary", { basePath: "/api/v2/student" }); },
    async studentActivities(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/activities${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/student" });
    },
    async teacherQuestionBanks() { return request("/question-banks", { basePath: "/api/v2/teacher" }); },
    async teacherExamSummary() { return request("/exams/summary", { basePath: "/api/v2/teacher" }); },
    async studentExamSummary() { return request("/exams/summary", { basePath: "/api/v2/student" }); },
    async teacherCreateQuestionBank(payload) { return request("/question-banks", { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherBankQuestions(bankId) { return request(`/question-banks/${encodeURIComponent(bankId)}/questions`, { basePath: "/api/v2/teacher" }); },
    async teacherAddBankQuestion(bankId, payload) { return request(`/question-banks/${encodeURIComponent(bankId)}/questions`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherClassExams(classId) { return request(`/classes/${encodeURIComponent(classId)}/exams`, { basePath: "/api/v2/teacher" }); },
    async teacherCreateExam(classId, payload) { return request(`/classes/${encodeURIComponent(classId)}/exams`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherPublishExam(classId, examId, expectedRevision = 1) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/publish`, { method: "POST", basePath: "/api/v2/teacher", body: { expected_revision: expectedRevision } }); },
    async teacherExamAttempts(classId, examId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/attempts`, { basePath: "/api/v2/teacher" }); },
    async teacherExamAttempt(classId, examId, attemptId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/attempts/${encodeURIComponent(attemptId)}`, { basePath: "/api/v2/teacher" }); },
    async teacherGradeExam(classId, examId, attemptId, scores) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/attempts/${encodeURIComponent(attemptId)}/grade`, { method: "POST", basePath: "/api/v2/teacher", body: { scores } }); },
    async teacherPublishExamResults(classId, examId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/publish-results`, { method: "POST", basePath: "/api/v2/teacher" }); },
    async studentClassExams(classId) { return request(`/classes/${encodeURIComponent(classId)}/exams`, { basePath: "/api/v2/student" }); },
    async studentStartExam(classId, examId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/start`, { method: "POST", basePath: "/api/v2/student" }); },
    async studentResumeExam(classId, examId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/attempt`, { basePath: "/api/v2/student" }); },
    async studentSaveExamAnswer(classId, examId, questionId, answer) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/answers/${encodeURIComponent(questionId)}`, { method: "PUT", basePath: "/api/v2/student", body: { answer } }); },
    async studentUploadExamAudio(classId, examId, questionId, file, { onProgress = () => {} } = {}) {
      const csrf = await fetcher(`${PREFIX}/csrf`, { method: "GET", credentials: "include", cache: "no-store", headers: { Accept: "application/json" } });
      if (!csrf.ok) throw new Greenfield07ApiError(csrf.status, "csrf_unavailable");
      csrfToken = (await csrf.json())?.csrf_token || "";
      if (!csrfToken) throw new Greenfield07ApiError(502, "csrf_unavailable");
      const token = csrfToken;
      return new Promise((resolve, reject) => {
        const xhr = xhrFactory(); xhr.open("POST", `/api/v2/student/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/answers/${encodeURIComponent(questionId)}/audio`);
        xhr.withCredentials = true; xhr.setRequestHeader("X-CSRF-Token", token); xhr.setRequestHeader("Accept", "application/json");
        if (xhr.upload) xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
        xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) { try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Greenfield07ApiError(502, "invalid_response")); } } else { let code = "request_failed"; try { code = JSON.parse(xhr.responseText)?.code || code; } catch {} reject(new Greenfield07ApiError(xhr.status, code)); } };
        xhr.onerror = () => reject(new Greenfield07ApiError(0, "network_error"));
        const data = new FormData(); data.append("file", file); xhr.send(data);
      });
    },
    async studentSubmitExam(classId, examId) { return request(`/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/submit`, { method: "POST", basePath: "/api/v2/student" }); },
    studentExamAudioUrl(examId, questionId) { return `/api/v2/student/exams/${encodeURIComponent(examId)}/questions/${encodeURIComponent(questionId)}/audio`; },
    teacherExamAudioUrl(classId, examId, attemptId, questionId) { return `/api/v2/teacher/classes/${encodeURIComponent(classId)}/exams/${encodeURIComponent(examId)}/attempts/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/audio`; },
    async studentExamResult(examId) { return request(`/exams/${encodeURIComponent(examId)}/result`, { basePath: "/api/v2/student" }); },
    async teacherAssignments(classId) { return request(`/classes/${encodeURIComponent(classId)}/assignments`, { basePath: "/api/v2/teacher" }); },
    async studentAssignments(classId) { return request(`/classes/${encodeURIComponent(classId)}/assignments`, { basePath: "/api/v2/student" }); },
    async teacherCreateAssignment(classId, payload) { return request(`/classes/${encodeURIComponent(classId)}/assignments`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherUpdateAssignment(classId, assignmentId, payload) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}`, { method: "PUT", basePath: "/api/v2/teacher", body: payload }); },
    async teacherPublishAssignment(classId, assignmentId, expectedRevision) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/publish`, { method: "POST", basePath: "/api/v2/teacher", body: { expected_revision: expectedRevision } }); },
    async teacherAssignmentSubmissions(classId, assignmentId) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submissions`, { basePath: "/api/v2/teacher" }); },
    async teacherReviewAssignment(classId, assignmentId, submissionId, payload) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/review`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async studentAssignmentSubmission(classId, assignmentId) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submission`, { basePath: "/api/v2/student" }); },
    async studentSubmitAssignmentText(classId, assignmentId, textResponse) { return request(`/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submissions/text`, { method: "POST", basePath: "/api/v2/student", body: { text_response: textResponse } }); },
    async studentUploadAssignment(classId, assignmentId, { kind, file, onProgress = () => {} }) {
      try {
        const csrf = await fetcher(`${PREFIX}/csrf`, { method: "GET", credentials: "include", cache: "no-store", headers: { Accept: "application/json" } });
        if (!csrf.ok) throw new Greenfield07ApiError(csrf.status, "csrf_unavailable");
        const token = (await csrf.json())?.csrf_token;
        if (!token) throw new Greenfield07ApiError(502, "csrf_unavailable");
        return await new Promise((resolve, reject) => {
          const xhr = xhrFactory(); xhr.open("POST", `/api/v2/student/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submissions/upload`);
          xhr.withCredentials = true; xhr.setRequestHeader("X-CSRF-Token", token); xhr.setRequestHeader("Accept", "application/json");
          xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
          xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) { try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Greenfield07ApiError(502, "invalid_response")); } } else { let code = "request_failed"; try { code = JSON.parse(xhr.responseText)?.code || code; } catch {} reject(new Greenfield07ApiError(xhr.status, code)); } };
          xhr.onerror = () => reject(new Greenfield07ApiError(0, "network_error"));
          const data = new FormData(); data.append("kind", kind); data.append("file", file); xhr.send(data);
        });
      } catch (error) { if (error instanceof Greenfield07ApiError) throw error; throw new Greenfield07ApiError(0, "network_error"); }
    },
    teacherAssignmentFileUrl(assignmentId, submissionId, attemptNumber) { return `/api/v2/teacher/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/attempts/${attemptNumber}/file`; },
    studentAssignmentFileUrl(assignmentId, submissionId, attemptNumber) { return `/api/v2/student/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/attempts/${attemptNumber}/file`; },
    async studentDisplayName() { return request("/profile", { basePath: "/api/v2/student" }); },
    async updateStudentDisplayName(displayName) { return request("/profile", { method: "PUT", basePath: "/api/v2/student", body: { display_name: displayName } }); },
    async classEnrollmentRequests(classId) { return request(`/classes/${encodeURIComponent(classId)}/enrollment-requests`, { basePath: "/api/v2/admin" }); },
    async classStudents(classId) { return request(`/classes/${encodeURIComponent(classId)}/students`, { basePath: "/api/v2/admin" }); },
    async reviewEnrollmentRequest(requestId, decision, reason) {
      return request(`/enrollment-requests/${encodeURIComponent(requestId)}/review`, {
        method: "POST", basePath: "/api/v2/admin", body: { decision, reason },
      });
    },
    async myApplication() { return request("/applications/me", { basePath: "/api/v2" }); },
    async updateMyApplication(fields) { return request("/applications/me", { method: "PUT", basePath: "/api/v2", body: fields }); },
    async platformApplications(filters = {}) {
      const query = new URLSearchParams();
      const values = typeof filters === "string" ? { state: filters } : filters;
      for (const [key, value] of Object.entries(values || {})) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/applications${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformApplication(id) { return request(`/platform/applications/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformAccounts(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/accounts${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformAccount(id) { return request(`/platform/accounts/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformInstitutions(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/institutions${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformInstitution(id) { return request(`/platform/institutions/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformInstitutionTeachers(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/institutions/${encodeURIComponent(id)}/teachers${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformInstitutionCourses(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/institutions/${encodeURIComponent(id)}/courses${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformInstitutionClasses(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/institutions/${encodeURIComponent(id)}/classes${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformTeachers(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/teachers${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformTeacher(id) { return request(`/platform/teachers/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformTeacherInstitutions(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/teachers/${encodeURIComponent(id)}/institutions${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformTeacherCourses(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/teachers/${encodeURIComponent(id)}/courses${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformTeacherClasses(id, filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/teachers/${encodeURIComponent(id)}/classes${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformCourses(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/courses${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformCourse(id) { return request(`/platform/courses/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformClasses(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/classes${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformClass(id) { return request(`/platform/classes/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformCoursePublications(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/course-publications${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformCoursePublication(id) { return request(`/platform/course-publications/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async reviewCoursePublication(id, decision, feedback = null, idempotencyKey = null) {
      if (!["approve", "reject", "revoke"].includes(decision)) throw new Greenfield07ApiError(400, "invalid_request");
      return request(`/platform/course-publications/${encodeURIComponent(id)}/${decision}`, {
        method: "POST", basePath: "/api/v2", body: { feedback },
        extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() },
      });
    },
    async teacherCoursePublication(id) { return request(`/teacher/courses/${encodeURIComponent(id)}/publication`, { basePath: "/api/v2" }); },
    async submitTeacherCoursePublication(id, payload) {
      return request(`/teacher/courses/${encodeURIComponent(id)}/publication`, { method: "POST", basePath: "/api/v2", body: payload, extraHeaders: { "Idempotency-Key": newIdempotencyKey() } });
    },
    async adminCoursePublication(id) { return request(`/admin/courses/${encodeURIComponent(id)}/publication`, { basePath: "/api/v2" }); },
    async submitAdminCoursePublication(id, payload) {
      return request(`/admin/courses/${encodeURIComponent(id)}/publication`, { method: "POST", basePath: "/api/v2", body: payload, extraHeaders: { "Idempotency-Key": newIdempotencyKey() } });
    },
    async approvePlatformApplication(id) { return request(`/platform/applications/${encodeURIComponent(id)}/approve`, { method: "POST", basePath: "/api/v2", body: {} }); },
    async rejectPlatformApplication(id, reason) { return request(`/platform/applications/${encodeURIComponent(id)}/reject`, { method: "POST", basePath: "/api/v2", body: { reason } }); },
    async institutionAuthority() { return request("/institution-authority"); },
    async adminInstitution() { return request("/institution", { basePath: "/api/v2/admin" }); },
    async adminSummary() { return request("/dashboard-summary", { basePath: "/api/v2/admin" }); },
    async adminMembers({ page = 1, pageSize = 25, status, role, search, sort = "joined_at", direction = "desc" } = {}) {
      const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (status) query.set("status", status);
      if (role) query.set("role", role);
      if (search) query.set("search", search);
      query.set("sort", sort); query.set("direction", direction);
      return request(`/members?${query}`, { basePath: "/api/v2/admin" });
    },
    async adminMember(accountId) {
      if (typeof accountId !== "string" || !/^[0-9a-f-]{36}$/i.test(accountId)) throw new Greenfield07ApiError(400, "invalid_request");
      return request(`/members/${encodeURIComponent(accountId)}`, { basePath: "/api/v2/admin" });
    },
    async adminInstitutions() { return request("/institutions", { basePath: "/api/v2/admin" }); },
    async adminScopedInstitution(institutionId) { return request(`/institutions/${encodeURIComponent(institutionId)}/institution`, { basePath: "/api/v2/admin" }); },
    async adminScopedSummary(institutionId) { return request(`/institutions/${encodeURIComponent(institutionId)}/dashboard-summary`, { basePath: "/api/v2/admin" }); },
    async adminScopedMembers(institutionId, { page = 1, pageSize = 25, status, role, search, name, sort = "joined_at", direction = "desc" } = {}) {
      const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (status) query.set("status", status);
      if (role) query.set("role", role);
      if (search) query.set("search", search);
      if (name) query.set("name", name);
      query.set("sort", sort); query.set("direction", direction);
      return request(`/institutions/${encodeURIComponent(institutionId)}/members?${query}`, { basePath: "/api/v2/admin" });
    },
    async adminScopedMember(institutionId, accountId) {
      if (typeof accountId !== "string" || !/^[0-9a-f-]{36}$/i.test(accountId)) throw new Greenfield07ApiError(400, "invalid_request");
      return request(`/institutions/${encodeURIComponent(institutionId)}/members/${encodeURIComponent(accountId)}`, { basePath: "/api/v2/admin" });
    },
    async adminCourses(institutionId, { status, search, sort, direction, page, pageSize } = {}) {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      if (search) query.set("search", search);
      if (sort) query.set("sort", sort);
      if (direction) query.set("direction", direction);
      if (page != null) query.set("page", String(page));
      if (pageSize != null) query.set("page_size", String(pageSize));
      const suffix = query.size ? `?${query}` : "";
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses${suffix}`, { basePath: "/api/v2/admin" });
    },
    async adminCourse(institutionId, courseId) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}`, { basePath: "/api/v2/admin" });
    },
    async adminCreateCourse(institutionId, { title, description }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses`, { method: "POST", basePath: "/api/v2/admin", body: { title, description } });
    },
    async adminUpdateCourse(institutionId, courseId, { title, description, status, expectedRevision }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}`, {
        method: "PUT", basePath: "/api/v2/admin",
        body: { title, description, status, expected_revision: expectedRevision },
      });
    },
    async teacherCourses({ status, search, sort, direction, page, pageSize } = {}) {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      if (search) query.set("search", search);
      if (sort) query.set("sort", sort);
      if (direction) query.set("direction", direction);
      if (page) query.set("page", String(page));
      if (pageSize) query.set("page_size", String(pageSize));
      return request(`/courses${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/teacher" });
    },
    async teacherCourse(courseId) {
      return request(`/courses/${encodeURIComponent(courseId)}`, { basePath: "/api/v2/teacher" });
    },
    async teacherCreateCourse({ title, description }) {
      return request("/courses", { method: "POST", basePath: "/api/v2/teacher", body: { title, description } });
    },
    async teacherUpdateCourse(courseId, { title, description, status, expectedRevision }) {
      return request(`/courses/${encodeURIComponent(courseId)}`, {
        method: "PUT", basePath: "/api/v2/teacher",
        body: { title, description, status, expected_revision: expectedRevision },
      });
    },
    async adminCourseClasses(institutionId, courseId) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}/classes`, { basePath: "/api/v2/admin" });
    },
    async adminCourseClass(institutionId, courseId, classId) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(classId)}`, { basePath: "/api/v2/admin" });
    },
    async adminInstitutionClassLearningWorkspace(institutionId, classId) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/classes/${encodeURIComponent(classId)}/learning-workspace`, { basePath: "/api/v2/admin" });
    },
    async adminCreateClass(institutionId, courseId, payload) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}/classes`, { method: "POST", basePath: "/api/v2/admin", body: payload });
    },
    async adminUpdateClass(institutionId, courseId, classId, { expectedRevision, ...payload }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(classId)}`, { method: "PUT", basePath: "/api/v2/admin", body: { ...payload, expected_revision: expectedRevision } });
    },
    async teacherClasses({ scope, status, search, sort, direction, page, pageSize } = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries({ scope, status, search, sort, direction })) if (value) query.set(key, value);
      if (page) query.set("page", String(page));
      if (pageSize) query.set("page_size", String(pageSize));
      return request(`/classes${query.size ? `?${query}` : ""}`, { basePath: "/api/v2/teacher" });
    },
    async teacherCourseClasses(courseId) { return request(`/courses/${encodeURIComponent(courseId)}/classes`, { basePath: "/api/v2/teacher" }); },
    async teacherCourseClass(courseId, classId) { return request(`/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(classId)}`, { basePath: "/api/v2/teacher" }); },
    async teacherCreateClass(courseId, payload) { return request(`/courses/${encodeURIComponent(courseId)}/classes`, { method: "POST", basePath: "/api/v2/teacher", body: payload }); },
    async teacherUpdateClass(courseId, classId, { expectedRevision, ...payload }) {
      return request(`/courses/${encodeURIComponent(courseId)}/classes/${encodeURIComponent(classId)}`, { method: "PUT", basePath: "/api/v2/teacher", body: { ...payload, expected_revision: expectedRevision } });
    },
    async adminUpdateInstitution(institutionId, { name, expectedRevision, idempotencyKey }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/institution`, { method: "PUT", basePath: "/api/v2/admin", body: { name, expected_revision: expectedRevision }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminSetMembership(institutionId, accountId, { status, expectedRevision, reasonCode, idempotencyKey }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/members/${encodeURIComponent(accountId)}/membership`, { method: "POST", basePath: "/api/v2/admin", body: { status, expected_revision: expectedRevision, reason_code: reasonCode }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminAssignRole(institutionId, accountId, role, idempotencyKey) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/members/${encodeURIComponent(accountId)}/roles`, { method: "POST", basePath: "/api/v2/admin", body: { role }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminRevokeRole(institutionId, assignmentId, { expectedRevision, reasonCode, idempotencyKey }) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/roles/${encodeURIComponent(assignmentId)}/revoke`, { method: "POST", basePath: "/api/v2/admin", body: { expected_revision: expectedRevision, reason_code: reasonCode }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminCreateInvitation(institutionId, targetAccountId, idempotencyKey) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/members/${encodeURIComponent(targetAccountId)}/invitations`, { method: "POST", basePath: "/api/v2/admin", extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminAcceptInvitation(institutionId, invitationId, invitationToken, idempotencyKey) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/invitations/${encodeURIComponent(invitationId)}/accept`, { method: "POST", basePath: "/api/v2/admin", body: { invitation_token: invitationToken }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async adminSucceedAdministrator(institutionId, successorAccountId, expectedAppointmentRevision, idempotencyKey) {
      return request(`/institutions/${encodeURIComponent(institutionId)}/appointments/succeed`, { method: "POST", basePath: "/api/v2/admin", body: { successor_account_id: successorAccountId, expected_appointment_revision: expectedAppointmentRevision, reason_code: "administrator_succession" }, extraHeaders: { "Idempotency-Key": idempotencyKey || newIdempotencyKey() } });
    },
    async classMessages(classId, peerId, { page = 1, pageSize = 30 } = {}) {
      const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (peerId) query.set("peer_id", peerId);
      return request(`/classes/${encodeURIComponent(classId)}/messages?${query}`, { basePath: "/api/v2" });
    },
    async markClassMessagesRead(classId, peerId) {
      const query = peerId ? `?peer_id=${encodeURIComponent(peerId)}` : "";
      return request(`/classes/${encodeURIComponent(classId)}/messages/read${query}`, { method: "POST", basePath: "/api/v2", body: {} });
    },
    async sendClassMessage(classId, peerId, body) {
      const query = peerId ? `?peer_id=${encodeURIComponent(peerId)}` : "";
      return request(`/classes/${encodeURIComponent(classId)}/messages${query}`, { method: "POST", basePath: "/api/v2", body: { body } });
    },
    async notifications({ page = 1, pageSize = 15, category = "all" } = {}) {
      const query = new URLSearchParams({ page: String(page), page_size: String(pageSize), category });
      return request(`/notifications?${query}`, { basePath: "/api/v2/communication" });
    },
    async notification(id) { return request(`/notifications/${encodeURIComponent(id)}`, { basePath: "/api/v2/communication" }); },
    async notificationUnreadCount() { return request("/notifications/unread-count", { basePath: "/api/v2/communication" }); },
    async markNotificationRead(notificationId) { return request(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "POST", basePath: "/api/v2/communication", body: {} }); },
    async markAllNotificationsRead() { return request("/notifications/read-all", { method: "POST", basePath: "/api/v2/communication", body: {} }); },
    async createAnnouncement({ scope_type, scope_id, title, body, idempotency_key = newIdempotencyKey() }) {
      return request("/announcements", { method: "POST", basePath: "/api/v2/communication", body: { scope_type, scope_id: scope_id || null, idempotency_key, title, body } });
    },
    async platformAnnouncements(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/announcements${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async platformAnnouncement(id) { return request(`/platform/announcements/${encodeURIComponent(id)}`, { basePath: "/api/v2" }); },
    async platformAnnouncementCandidates(filters = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
      return request(`/platform/announcements/recipient-candidates${query.size ? `?${query}` : ""}`, { basePath: "/api/v2" });
    },
    async createPlatformAnnouncement(payload) { return request("/platform/announcements", { method: "POST", basePath: "/api/v2", body: { ...payload, idempotency_key: payload.idempotency_key || newIdempotencyKey() } }); },
    async updatePlatformAnnouncement(id, payload) { return request(`/platform/announcements/${encodeURIComponent(id)}`, { method: "PUT", basePath: "/api/v2", body: payload }); },
    async previewPlatformAnnouncement(id) { return request(`/platform/announcements/${encodeURIComponent(id)}/recipient-preview`, { basePath: "/api/v2" }); },
    async publishPlatformAnnouncement(id) { return request(`/platform/announcements/${encodeURIComponent(id)}/publish`, { method: "POST", basePath: "/api/v2", body: {} }); },
    async archivePlatformAnnouncement(id) { return request(`/platform/announcements/${encodeURIComponent(id)}/archive`, { method: "POST", basePath: "/api/v2", body: {} }); },
    async csrf() {
      const payload = await request("/csrf");
      if (typeof payload?.csrf_token !== "string" || !payload.csrf_token) throw new Greenfield07ApiError(502, "invalid_response");
      csrfToken = payload.csrf_token;
      return csrfToken;
    },
    async logout() { await request("/logout", { method: "POST" }); csrfToken = ""; },
  });
}

export function selectGreenfield07Transport(mode, transports = {}) {
  if (mode === "http" && transports.http) return transports.http;
  if (mode === "synthetic" && transports.synthetic) return transports.synthetic;
  throw new Error(`Authentication transport '${mode}' is not configured`);
}

export function greenfield07ErrorMessage(error) {
  if (!(error instanceof Greenfield07ApiError)) return "درخواست انجام نشد. دوباره تلاش کنید.";
  if (error.status === 401) return "اطلاعات ورود معتبر نیست یا نشست پایان یافته است.";
  if (error.code === "csrf_rejected") return "درخواست امن تأیید نشد. وضعیت نشست بررسی شده است؛ دوباره خروج را انجام دهید.";
  if (error.status === 403) return "دسترسی به این بخش مجاز نیست.";
  if (error.status === 429) return "درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.";
  if (error.code === "mutation_outcome_unknown") return "نتیجهٔ درخواست مشخص نیست. پیش از تلاش دوباره وضعیت را بررسی کنید.";
  return "سرویس احراز هویت در دسترس نیست. لطفاً بعداً تلاش کنید.";
}

import { describe, expect, it, vi } from "vitest";
import { createGreenfield07HttpApi, Greenfield07ApiError, selectGreenfield07Transport } from "./greenfield07HttpApi";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("GREENFIELD-07 HTTP authentication transport", () => {
  it("requests bounded platform account filters and account details over same-origin cookies", async () => {
    const fetcher = vi.fn(async () => json({ items: [], total: 0, page: 1, page_size: 20, pages: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.platformAccounts({ search: "مربی", role: "teacher", status: "active", phone_state: "verified", approval_state: "approved", sort: "display_name", direction: "asc", page: 2, page_size: 10 });
    await api.platformAccount("id / one");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v2/platform/accounts?search=%D9%85%D8%B1%D8%A8%DB%8C&role=teacher&status=active&phone_state=verified&approval_state=approved&sort=display_name&direction=asc&page=2&page_size=10",
      "/api/v2/platform/accounts/id%20%2F%20one",
    ]);
    expect(fetcher.mock.calls.every(([, options]) => options.credentials === "include" && options.method === "GET")).toBe(true);
  });
  it("requests platform institution and teacher projections with same-origin GETs", async () => {
    const fetcher = vi.fn(async () => json({ items: [], total: 0, page: 1, page_size: 20, pages: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.platformInstitutions({ search: "نور", status: "active", sort: "name", direction: "asc", page: 2, page_size: 10 });
    await api.platformInstitution("institution / one");
    await api.platformInstitutionTeachers("institution-a", { page: 1, page_size: 50 });
    await api.platformTeachers({ search: "مربی", approval_state: "approved", page: 3 });
    await api.platformTeacher("teacher-a");
    await api.platformTeacherCourses("teacher-a", { page: 1, page_size: 50 });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v2/platform/institutions?search=%D9%86%D9%88%D8%B1&status=active&sort=name&direction=asc&page=2&page_size=10",
      "/api/v2/platform/institutions/institution%20%2F%20one",
      "/api/v2/platform/institutions/institution-a/teachers?page=1&page_size=50",
      "/api/v2/platform/teachers?search=%D9%85%D8%B1%D8%A8%DB%8C&approval_state=approved&page=3",
      "/api/v2/platform/teachers/teacher-a",
      "/api/v2/platform/teachers/teacher-a/courses?page=1&page_size=50",
    ]);
    expect(fetcher.mock.calls.every(([, options]) => options.method === "GET" && options.credentials === "include")).toBe(true);
  });
  it("uses the protected platform course and class projections and CSRF-protected review operations", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "review-csrf" }) : json({ items: [], total: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.platformCourses({ search: "نور", owner_type: "teacher", publication_status: "pending", page: 2 });
    await api.platformCourse("course-a");
    await api.platformClasses({ status: "scheduled", sort: "capacity" });
    await api.platformClass("class-a");
    await api.platformCoursePublications({ status: "pending" });
    await api.reviewCoursePublication("course-a", "reject", "بازخورد", "stable-reject-key");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v2/platform/courses?search=%D9%86%D9%88%D8%B1&owner_type=teacher&publication_status=pending&page=2",
      "/api/v2/platform/courses/course-a",
      "/api/v2/platform/classes?status=scheduled&sort=capacity",
      "/api/v2/platform/classes/class-a",
      "/api/v2/platform/course-publications?status=pending",
      "/api/v2/auth/csrf",
      "/api/v2/platform/course-publications/course-a/reject",
    ]);
    const [, options] = fetcher.mock.calls.at(-1);
    expect(options.method).toBe("POST");
    expect(options.headers["X-CSRF-Token"]).toBe("review-csrf");
    expect(options.headers["Idempotency-Key"]).toBe("stable-reject-key");
    expect(JSON.parse(options.body)).toEqual({ feedback: "بازخورد" });
  });
  it("uses approve, reject and revoke actions with state-independent payloads and stable retry keys", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "review-csrf" }) : json({ event_type: "approved" }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.reviewCoursePublication("course-a", "approve", null, "approve-operation-key");
    await api.reviewCoursePublication("course-a", "reject", "Reason", "reject-operation-key");
    await api.reviewCoursePublication("course-a", "revoke", null, "revoke-operation-key");
    await api.reviewCoursePublication("course-a", "revoke", null, "revoke-operation-key");
    const actions = fetcher.mock.calls.filter(([url]) => url.includes("/platform/course-publications/course-a/"));
    expect(actions.map(([url, options]) => [url, options.method, options.headers["Idempotency-Key"], JSON.parse(options.body)])).toEqual([
      ["/api/v2/platform/course-publications/course-a/approve", "POST", "approve-operation-key", { feedback: null }],
      ["/api/v2/platform/course-publications/course-a/reject", "POST", "reject-operation-key", { feedback: "Reason" }],
      ["/api/v2/platform/course-publications/course-a/revoke", "POST", "revoke-operation-key", { feedback: null }],
      ["/api/v2/platform/course-publications/course-a/revoke", "POST", "revoke-operation-key", { feedback: null }],
    ]);
  });
  it("uses the real enrollment endpoints with cookie credentials and CSRF on mutations", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf" })
      : path.endsWith("/enrollment/requests") ? json({ id: "request", status: "pending" }, 201)
        : path.endsWith("/student/classes") ? json({ items: [{ class_id: "class" }] })
          : path.endsWith("/enrollment-requests/request/review") ? json({ status: "approved" })
            : json({ items: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.requestClassEnrollment("class");
    await api.studentClasses();
    await api.classEnrollmentRequests("class");
    await api.classStudents("class");
    await api.reviewEnrollmentRequest("request", "approve", null);
    const post = fetcher.mock.calls.find(([path]) => path.endsWith("/enrollment/requests"));
    expect(post[0]).toBe("/api/v2/enrollment/requests");
    expect(JSON.parse(post[1].body)).toEqual({ class_id: "class" });
    expect(post[1].headers["X-CSRF-Token"]).toBe("csrf");
    expect(fetcher.mock.calls.every(([, options]) => options.credentials === "include")).toBe(true);
    expect(fetcher.mock.calls.some(([path]) => path === "/api/v2/student/classes")).toBe(true);
  });

  it("marks class messages read with a CSRF-protected POST rather than changing conversation GET semantics", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf")
      ? json({ csrf_token: "message-read-csrf" })
      : json({ marked_read: 2 }));
    const api = createGreenfield07HttpApi({ fetcher });
    expect(await api.markClassMessagesRead("class / one", "student?two")).toEqual({ marked_read: 2 });
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/auth/csrf",
      "/api/v2/classes/class%20%2F%20one/messages/read?peer_id=student%3Ftwo",
    ]);
    const [, options] = fetcher.mock.calls[1];
    expect(options).toMatchObject({ method: "POST", credentials: "include" });
    expect(options.headers["X-CSRF-Token"]).toBe("message-read-csrf");
    expect(JSON.parse(options.body)).toEqual({});
  });
  it("uses platform announcement management reads and CSRF-protected mutations", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "notice-csrf" }) : json({ id: "announcement-a", status: "draft" }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.platformAnnouncements({ search: "آموزشی", status: "draft", page: 2, page_size: 10 });
    await api.platformAnnouncement("announcement/a");
    await api.platformAnnouncementCandidates({ search: "نام", page: 1, page_size: 20 });
    await api.createPlatformAnnouncement({ title: "خبر", body: "متن", category: "education", priority: "normal", audience_type: "roles", roles: ["student"], account_ids: [] });
    await api.updatePlatformAnnouncement("announcement-a", { title: "خبر تازه", body: "متن", category: "general", priority: "important", audience_type: "all", roles: [], account_ids: [] });
    await api.previewPlatformAnnouncement("announcement-a");
    await api.publishPlatformAnnouncement("announcement-a");
    await api.archivePlatformAnnouncement("announcement-a");
    const paths = fetcher.mock.calls.map(([path]) => path);
    expect(paths).toContain("/api/v2/platform/announcements?search=%D8%A2%D9%85%D9%88%D8%B2%D8%B4%DB%8C&status=draft&page=2&page_size=10");
    expect(paths).toContain("/api/v2/platform/announcements/recipient-candidates?search=%D9%86%D8%A7%D9%85&page=1&page_size=20");
    const writes = fetcher.mock.calls.filter(([path, options]) => options.method === "POST" || options.method === "PUT");
    expect(writes.length).toBe(4);
    expect(writes.every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "notice-csrf")).toBe(true);
  });
  it("uses cookie credentials, obtains CSRF, never sends role or account identity, and accepts only no-bearer session responses", async () => {
    const fetcher = vi.fn(async (path) => {
      if (path.endsWith("/csrf")) return json({ csrf_token: "csrf-memory" });
      if (path.endsWith("/signin/password")) return json({ authenticated: true, csrf_token: "csrf-session" });
      if (path.endsWith("/session")) return json({ authenticated: true, account_id: "2edff5af-d232-4000-8000-000000000001" });
      throw new Error("unexpected API call");
    });
    const api = createGreenfield07HttpApi({ fetcher });
    expect(await api.signinPassword("09120000001", "not-a-real-password")).toEqual({ authenticated: true });
    expect((await api.session()).authenticated).toBe(true);
    const post = fetcher.mock.calls.find(([path]) => path.endsWith("/signin/password"));
    expect(post[1].credentials).toBe("include");
    expect(post[1].headers["X-CSRF-Token"]).toBe("csrf-memory");
    expect(JSON.parse(post[1].body)).toEqual({ phone: "09120000001", password: "not-a-real-password" });
    expect(fetcher.mock.calls.every(([, options]) => options.credentials === "include")).toBe(true);
  });

  it("uses role-scoped analytics paths and same-origin CSV links with bounded filters", async () => {
    const fetcher = vi.fn(async () => json({ scope: "teacher", classes: [], metrics: {} }));
    const api = createGreenfield07HttpApi({ fetcher });
    const filters = { dateFrom: "2026-12-01", dateTo: "2026-12-12", courseId: "course-a", classId: "class-a" };
    await api.platformAnalytics(filters);
    await api.adminInstitutionAnalytics("institution-a", filters);
    await api.teacherAnalytics(filters);
    await api.studentAnalytics(filters);
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/platform/analytics?date_from=2026-12-01&date_to=2026-12-12&course_id=course-a&class_id=class-a",
      "/api/v2/admin/institutions/institution-a/analytics?date_from=2026-12-01&date_to=2026-12-12&course_id=course-a&class_id=class-a",
      "/api/v2/teacher/analytics?date_from=2026-12-01&date_to=2026-12-12&course_id=course-a&class_id=class-a",
      "/api/v2/student/analytics?date_from=2026-12-01&date_to=2026-12-12&course_id=course-a&class_id=class-a",
    ]);
    expect(api.adminInstitutionAnalyticsCsvUrl("institution-a", filters)).toBe(
      "/api/v2/admin/institutions/institution-a/analytics/export.csv?date_from=2026-12-01&date_to=2026-12-12&course_id=course-a&class_id=class-a",
    );
    expect(fetcher.mock.calls.every(([, options]) => options.credentials === "include" && options.method === "GET")).toBe(true);
  });

  it("maps registration and OTP wire fields and accepts no browser continuity proof", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf" }) :
      path.endsWith("/signup") ? json({ challenge_id: "c1", expires_in: 300 }, 202) :
      path.endsWith("/phone/verify") ? json({ phone_verified: true, account_id: "account", primary_role: "student", approval_state: "not_required" }) :
      path.endsWith("/registration/otp/request") ? json({ accepted: true, challenge_id: "reg-resend", expires_in: 240 }, 202) :
      path.endsWith("/signin/otp/request") ? json({ accepted: true, challenge_id: "c2", expires_in: 300 }, 202) :
      path.endsWith("/signin/otp/verify") ? json({ authenticated: true, csrf_token: "csrf-session" }) : json({ code: "invalid_request" }, 400));
    const api = createGreenfield07HttpApi({ fetcher });
    expect((await api.signup({ phone: "09120000001", password: "synthetic-only-password", requestedRole: "teacher" })).challengeId).toBe("c1");
    expect(await api.verifyPhone("c1", "123456")).toEqual({ accountId: "account", primaryRole: "student", approvalState: "not_required" });
    const signup = fetcher.mock.calls.find(([path]) => path.endsWith("/signup"));
    expect(JSON.parse(signup[1].body)).toEqual({ phone: "09120000001", password: "synthetic-only-password", requested_role: "teacher" });
    expect(await api.requestRegistrationOtp("09120000001")).toEqual({ challengeId: "reg-resend", expiresIn: 240 });
    const registrationResend = fetcher.mock.calls.find(([path]) => path.endsWith("/registration/otp/request"));
    expect(JSON.parse(registrationResend[1].body)).toEqual({ phone: "09120000001" });
    expect((await api.requestSigninOtp("09120000001")).challengeId).toBe("c2");
    expect(await api.signinOtp("c2", "123456")).toEqual({ authenticated: true });
    expect(fetcher.mock.calls.every(([path]) => path.startsWith("/api/v2/auth"))).toBe(true);
  });

  it("uses CSRF-protected recovery endpoints and never sends or stores a recovery bearer", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf" })
      : path.endsWith("/password/recovery/request") ? json({ accepted: true, challenge_id: "recover-1", expires_in: 300 }, 202)
        : json({ password_reset: true }));
    const api = createGreenfield07HttpApi({ fetcher });
    expect(await api.requestPasswordRecovery("09120000001")).toEqual({ challengeId: "recover-1", expiresIn: 300 });
    expect(await api.resetPassword({ challengeId: "recover-1", code: "123456", password: "new-password-123", passwordConfirmation: "new-password-123" })).toEqual({ passwordReset: true });
    const reset = fetcher.mock.calls.find(([path]) => path.endsWith("/password/recovery/reset"));
    expect(JSON.parse(reset[1].body)).toEqual({ challenge_id: "recover-1", code: "123456", password: "new-password-123", password_confirmation: "new-password-123" });
    expect(reset[1].headers["X-CSRF-Token"]).toBe("csrf");
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/auth/csrf", "/api/v2/auth/password/recovery/request",
      "/api/v2/auth/csrf", "/api/v2/auth/password/recovery/reset",
    ]);
  });

  it("does not fall back after network or server failures", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf" }) : json({ code: "authentication_unavailable", detail: "secret" }, 503));
    const api = createGreenfield07HttpApi({ fetcher });
    await expect(api.signinPassword("09120000001", "x")).rejects.toMatchObject({ status: 503, code: "authentication_unavailable" });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(selectGreenfield07Transport("http", { http: api })).toBe(api);
    expect(() => selectGreenfield07Transport("http", { synthetic: {} })).toThrow();
  });

  it("never surfaces unsafe response bodies", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf" }) : json({ code: "invalid_credentials", detail: "password leaked" }, 401));
    const api = createGreenfield07HttpApi({ fetcher });
    let error;
    try { await api.signinPassword("09120000001", "x"); } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(Greenfield07ApiError);
    expect(error.message).not.toContain("password leaked");
  });

  it("preserves a CSRF rejection from the pre-mutation token request without sending the mutation", async () => {
    const fetcher = vi.fn(async () => json({ code: "csrf_rejected" }, 403));
    const api = createGreenfield07HttpApi({ fetcher });
    await expect(api.logout()).rejects.toMatchObject({ status: 403, code: "csrf_rejected" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toMatch(/\/csrf$/);
  });

  it("uses the same-origin v2 administration read contract with server cookies", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ items: [], page: 1, page_size: 25, total: 0 }))
      .mockResolvedValueOnce(json({ items: [], page: 1, page_size: 25, total: 0 }))
      .mockResolvedValueOnce(json({ institution_id: "target" }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminMembers({ page: 2, pageSize: 50, status: "active", role: "member", search: "abcd" });
    await api.adminScopedMembers("institution-a", { page: 1, role: "teacher", sort: "status", direction: "asc" });
    await api.adminInstitution();
    expect(fetcher.mock.calls[0][0]).toBe("/api/v2/admin/members?page=2&page_size=50&status=active&role=member&search=abcd&sort=joined_at&direction=desc");
    expect(fetcher.mock.calls[0][1]).toMatchObject({ method: "GET", credentials: "include", cache: "no-store" });
    expect(fetcher.mock.calls[1][0]).toBe("/api/v2/admin/institutions/institution-a/members?page=1&page_size=25&role=teacher&sort=status&direction=asc");
    expect(fetcher.mock.calls[2][0]).toBe("/api/v2/admin/institution");
  });

  it("maps attendance reads and correction writes to the authenticated session contract", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf-session" }) : json({ items: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.teacherSessionAttendance("class-a", "session-a");
    await api.teacherRecordAttendanceBulk("class-a", "session-a", [{ enrollment_id: "enrollment-a", status: "present", note: null, expected_revision: null }]);
    await api.studentAttendance();
    await api.adminInstitutionAttendanceSummary("institution-a");
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/teacher/classes/class-a/sessions/session-a/attendance",
      "/api/v2/auth/csrf",
      "/api/v2/teacher/classes/class-a/sessions/session-a/attendance/bulk",
      "/api/v2/student/attendance",
      "/api/v2/admin/institutions/institution-a/attendance-summary",
    ]);
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({ items: [
      { enrollment_id: "enrollment-a", status: "present", note: null, expected_revision: null },
    ] });
    expect(fetcher.mock.calls.every(([, options]) => options.credentials === "include")).toBe(true);
    expect(fetcher.mock.calls[2][1].headers["X-CSRF-Token"]).toBe("csrf-session");
  });

  it("preserves a caller-held idempotency key for an unresolved admin mutation", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ csrf_token: "csrf-session" }))
      .mockResolvedValueOnce(json({ operation_id: "operation", replayed: true }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminUpdateInstitution("institution-id", {
      name: "نام تازه", expectedRevision: 4, idempotencyKey: "stable-operation-key-001",
    });
    const [path, options] = fetcher.mock.calls[1];
    expect(path).toBe("/api/v2/admin/institutions/institution-id/institution");
    expect(options).toMatchObject({ method: "PUT", credentials: "include" });
    expect(options.headers).toMatchObject({
      "X-CSRF-Token": "csrf-session", "Idempotency-Key": "stable-operation-key-001",
    });
    expect(JSON.parse(options.body)).toEqual({ name: "نام تازه", expected_revision: 4 });
  });

  it("maps supported invitation, membership, and institution role mutations to the real scoped API", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf")
      ? json({ csrf_token: "csrf-session" })
      : json({ operation_id: "operation", invitation_id: "invitation", invitation_token: "one-time-token", assignment_id: "assignment" }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminCreateInvitation("institution-a", "account-b", "invite-idempotency-key");
    await api.adminAcceptInvitation("institution-a", "invitation-id", "one-time-token", "accept-idempotency-key");
    await api.adminSetMembership("institution-a", "account-b", {
      status: "suspended", expectedRevision: 3, reasonCode: "administrator_decision", idempotencyKey: "suspend-idempotency-key",
    });
    await api.adminAssignRole("institution-a", "account-b", "teacher", "assign-idempotency-key");
    await api.adminRevokeRole("institution-a", "assignment-id", {
      expectedRevision: 1, reasonCode: "administrator_decision", idempotencyKey: "revoke-idempotency-key",
    });

    const mutations = fetcher.mock.calls.filter(([path]) => path.startsWith("/api/v2/admin/"));
    expect(mutations.map(([path, options]) => [path, options.method, options.headers["Idempotency-Key"]])).toEqual([
      ["/api/v2/admin/institutions/institution-a/members/account-b/invitations", "POST", "invite-idempotency-key"],
      ["/api/v2/admin/institutions/institution-a/invitations/invitation-id/accept", "POST", "accept-idempotency-key"],
      ["/api/v2/admin/institutions/institution-a/members/account-b/membership", "POST", "suspend-idempotency-key"],
      ["/api/v2/admin/institutions/institution-a/members/account-b/roles", "POST", "assign-idempotency-key"],
      ["/api/v2/admin/institutions/institution-a/roles/assignment-id/revoke", "POST", "revoke-idempotency-key"],
    ]);
    expect(mutations.every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "csrf-session")).toBe(true);
    expect(JSON.parse(mutations[1][1].body)).toEqual({ invitation_token: "one-time-token" });
    expect(JSON.parse(mutations[2][1].body)).toEqual({ status: "suspended", expected_revision: 3, reason_code: "administrator_decision" });
    expect(JSON.parse(mutations[3][1].body)).toEqual({ role: "teacher" });
    expect(JSON.parse(mutations[4][1].body)).toEqual({ expected_revision: 1, reason_code: "administrator_decision" });
  });

  it("maps applicant and platform-review operations to same-origin v2 endpoints", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "csrf-session" }) :
      path.endsWith("/applications/me") ? json({ account_id: "applicant", primary_role: "institution" }) :
      path.includes("/platform/applications") ? json({ items: [], account_id: "applicant" }) : json({ code: "not_found" }, 404));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.myApplication();
    await api.updateMyApplication({ display_name: "متقاضی", summary: "معرفی نمونه" });
    await api.platformApplications("pending");
    await api.platformApplications({ state: "all", role: "teacher", search: "مربی", page: 2, page_size: 10, sort: "display_name", direction: "asc" });
    await api.platformApplication("applicant/one");
    await api.approvePlatformApplication("applicant");
    await api.rejectPlatformApplication("applicant", "نیازمند اصلاح");
    const mutations = fetcher.mock.calls.filter(([, options]) => options.method && options.method !== "GET");
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/applications/me", "/api/v2/auth/csrf", "/api/v2/applications/me",
      "/api/v2/platform/applications?state=pending", "/api/v2/platform/applications?state=all&role=teacher&search=%D9%85%D8%B1%D8%A8%DB%8C&page=2&page_size=10&sort=display_name&direction=asc", "/api/v2/platform/applications/applicant%2Fone",
      "/api/v2/auth/csrf", "/api/v2/platform/applications/applicant/approve",
      "/api/v2/auth/csrf", "/api/v2/platform/applications/applicant/reject",
    ]);
    expect(mutations.every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "csrf-session")).toBe(true);
    expect(JSON.parse(mutations[0][1].body)).toEqual({ display_name: "متقاضی", summary: "معرفی نمونه" });
    expect(JSON.parse(mutations[1][1].body)).toEqual({});
    expect(JSON.parse(mutations[2][1].body)).toEqual({ reason: "نیازمند اصلاح" });
  });

  it("maps course management to same-origin institution-scoped requests", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "bound-csrf" }) :
      path.endsWith("/courses") ? json({ items: [] }) :
      path.endsWith("/course-id") ? json({ id: "course-id", status: "draft", revision: 1 }) :
      json({ id: "course-id", status: "published", revision: 2 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminCourses("institution-id", { status: "draft" });
    await api.adminCourse("institution-id", "course-id");
    await api.adminCreateCourse("institution-id", { title: "دوره", description: "توضیح" });
    await api.adminUpdateCourse("institution-id", "course-id", {
      title: "دورهٔ تازه", description: "توضیح", status: "published", expectedRevision: 1,
    });
    const calls = fetcher.mock.calls;
    expect(calls[0][0]).toBe("/api/v2/admin/institutions/institution-id/courses?status=draft");
    expect(calls[1][0]).toBe("/api/v2/admin/institutions/institution-id/courses/course-id");
    expect(calls[2][0]).toBe("/api/v2/auth/csrf");
    expect(calls[3][0]).toBe("/api/v2/admin/institutions/institution-id/courses");
    expect(calls[4][0]).toBe("/api/v2/auth/csrf");
    expect(calls[5][0]).toBe("/api/v2/admin/institutions/institution-id/courses/course-id");
    expect(JSON.parse(calls[3][1].body)).toEqual({ title: "دوره", description: "توضیح" });
    expect(JSON.parse(calls[5][1].body)).toEqual({ title: "دورهٔ تازه", description: "توضیح", status: "published", expected_revision: 1 });
    expect(calls.every(([, options]) => options.credentials === "include")).toBe(true);
    expect(calls[3][1].headers["X-CSRF-Token"]).toBe("bound-csrf");
  });

  it("serializes bounded institution course directory filters", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "bound-csrf" }) : json({ items: [], total: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminCourses("institution-id", { status: "draft", search: "نور", sort: "title", direction: "asc", page: 2, pageSize: 12 });
    expect(fetcher.mock.calls[0][0]).toBe("/api/v2/admin/institutions/institution-id/courses?status=draft&search=%D9%86%D9%88%D8%B1&sort=title&direction=asc&page=2&page_size=12");
  });

  it("maps approved teacher course ownership to session-scoped same-origin routes", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "teacher-csrf" }) :
      path.endsWith("/courses") ? json({ items: [] }) : json({ id: "course-id", owner_type: "teacher", institution_id: null, revision: 1 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.teacherCourses({ status: "draft" });
    await api.teacherCreateCourse({ title: "دورهٔ من", description: "" });
    await api.teacherCourse("course-id");
    await api.teacherUpdateCourse("course-id", { title: "تازه", description: "", status: "draft", expectedRevision: 1 });
    const calls = fetcher.mock.calls;
    expect(calls.map(([path]) => path)).toEqual([
      "/api/v2/teacher/courses?status=draft", "/api/v2/auth/csrf",
      "/api/v2/teacher/courses", "/api/v2/teacher/courses/course-id",
      "/api/v2/auth/csrf", "/api/v2/teacher/courses/course-id",
    ]);
    expect(JSON.parse(calls[2][1].body)).toEqual({ title: "دورهٔ من", description: "" });
    expect(JSON.parse(calls[5][1].body)).toEqual({ title: "تازه", description: "", status: "draft", expected_revision: 1 });
    expect(calls.every(([, options]) => options.credentials === "include")).toBe(true);
    expect(calls[2][1].headers["X-CSRF-Token"]).toBe("teacher-csrf");
  });

  it("serializes bounded teacher course, class and schedule filters", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "teacher-csrf" }) : json({ items: [], sessions: [], recurring_schedules: [], total: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.teacherCourses({ status: "draft", search: "نور", page: 2, pageSize: 12, sort: "title", direction: "asc" });
    await api.teacherClasses({ scope: "assigned", status: "scheduled", search: "قرائت", page: 3, pageSize: 12, sort: "course_title", direction: "desc" });
    await api.teacherSchedule({ from: "2026-12-12", to: "2026-12-18", scope: "owned", page: 2, pageSize: 25 });
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual([
      "/api/v2/teacher/courses?status=draft&search=%D9%86%D9%88%D8%B1&sort=title&direction=asc&page=2&page_size=12",
      "/api/v2/teacher/classes?scope=assigned&status=scheduled&search=%D9%82%D8%B1%D8%A7%D8%A6%D8%AA&sort=course_title&direction=desc&page=3&page_size=12",
      "/api/v2/teacher/schedule?from=2026-12-12&to=2026-12-18&scope=owned&page=2&page_size=25",
    ]);
  });

  it("serializes student schedule date, class and pagination filters", async () => {
    const fetcher = vi.fn(async () => json({ sessions: [], recurring_schedules: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.studentSchedule({ from: "2026-12-12", to: "2026-12-18", classId: "class-a", page: 2, pageSize: 25 });
    expect(fetcher.mock.calls[0][0]).toBe("/api/v2/student/schedule?from=2026-12-12&to=2026-12-18&page=2&page_size=25&class_id=class-a");
  });

  it("maps institution and teacher class management to course-owned same-origin APIs", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "class-csrf" }) :
      path.endsWith("/classes") ? json({ items: [] }) : json({ id: "class-id", revision: 2 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminCourseClasses("institution-a", "course-a");
    await api.adminInstitutionClassLearningWorkspace("institution-a", "class-a");
    await api.adminCreateClass("institution-a", "course-a", { title: "کلاس", capacity: 20 });
    await api.adminUpdateClass("institution-a", "course-a", "class-a", { title: "تازه", expectedRevision: 1 });
    await api.teacherClasses();
    await api.teacherCourseClasses("course-a");
    await api.teacherCreateClass("course-a", { title: "مستقل" });
    await api.teacherUpdateClass("course-a", "class-a", { title: "تازه", expectedRevision: 1 });
    const calls = fetcher.mock.calls;
    expect(calls.map(([path]) => path)).toEqual([
      "/api/v2/admin/institutions/institution-a/courses/course-a/classes",
      "/api/v2/admin/institutions/institution-a/classes/class-a/learning-workspace",
      "/api/v2/auth/csrf", "/api/v2/admin/institutions/institution-a/courses/course-a/classes",
      "/api/v2/auth/csrf", "/api/v2/admin/institutions/institution-a/courses/course-a/classes/class-a",
      "/api/v2/teacher/classes", "/api/v2/teacher/courses/course-a/classes",
      "/api/v2/auth/csrf", "/api/v2/teacher/courses/course-a/classes",
      "/api/v2/auth/csrf", "/api/v2/teacher/courses/course-a/classes/class-a",
    ]);
    expect(JSON.parse(calls[3][1].body).title).toBe("کلاس");
    expect(JSON.parse(calls[5][1].body).expected_revision).toBe(1);
    expect(calls.filter(([, options]) => options.method && options.method !== "GET")
      .every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "class-csrf")).toBe(true);
  });

  it("searches the institution-scoped eligible-teacher directory by permitted display name", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "bound-csrf" }) : json({ items: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.adminScopedMembers("institution-a", { role: "teacher", status: "active", name: "مربی نمونه", page: 1, pageSize: 10 });
    expect(fetcher.mock.calls[0][0]).toBe("/api/v2/admin/institutions/institution-a/members?page=1&page_size=10&status=active&role=teacher&name=%D9%85%D8%B1%D8%A8%DB%8C+%D9%86%D9%85%D9%88%D9%86%D9%87&sort=joined_at&direction=desc");
  });

  it("maps the bounded teacher assessment center filters to the authenticated API", async () => {
    const fetcher = vi.fn(async () => json({ items: [], total: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.teacherAssessmentCenter({ view: "queue", search: "روخوانی", ownership: "assigned", status: "needs_review", page: 2, page_size: 30, class_id: "class/a" });
    expect(fetcher.mock.calls[0][0]).toBe("/api/v2/teacher/assessments?view=queue&search=%D8%B1%D9%88%D8%AE%D9%88%D8%A7%D9%86%DB%8C&ownership=assigned&status=needs_review&page=2&page_size=30&class_id=class%2Fa");
  });

  it("maps learning workspace reads and session mutations to same-origin cookie APIs", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "learning-csrf" }) : json({ items: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.teacherWorkspace();
    await api.teacherWorkspaceClass("class/1");
    await api.teacherWorkspaceRoster("class/1");
    await api.teacherWorkspaceSessions("class/1");
    await api.teacherCreateSession("class/1", { title: "جلسه", startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T11:00:00Z" });
    await api.teacherUpdateSession("class/1", "session/2", { title: "جلسه تازه", startsAt: "2027-01-01T10:00:00Z", endsAt: "2027-01-01T11:00:00Z", expectedRevision: 1 });
    await api.teacherSetSessionStatus("class/1", "session/2", "completed", 2);
    await api.studentWorkspace();
    await api.studentWorkspaceClass("class/1");
    await api.studentDisplayName();
    await api.updateStudentDisplayName("آوا");
    const mutations = fetcher.mock.calls.filter(([, options]) => options.method && options.method !== "GET");
    expect(fetcher.mock.calls.filter(([path]) => path.startsWith("/api/v2/") && !path.endsWith("/csrf")).map(([path]) => path)).toEqual([
      "/api/v2/teacher/workspace", "/api/v2/teacher/classes/class%2F1/workspace", "/api/v2/teacher/classes/class%2F1/students",
      "/api/v2/teacher/classes/class%2F1/sessions", "/api/v2/teacher/classes/class%2F1/sessions",
      "/api/v2/teacher/classes/class%2F1/sessions/session%2F2", "/api/v2/teacher/classes/class%2F1/sessions/session%2F2/status",
      "/api/v2/student/workspace", "/api/v2/student/classes/class%2F1/workspace", "/api/v2/student/profile", "/api/v2/student/profile",
    ]);
    expect(mutations).toHaveLength(4);
    expect(mutations.every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "learning-csrf")).toBe(true);
    expect(JSON.parse(mutations[0][1].body)).toEqual({ title: "جلسه", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z" });
    expect(JSON.parse(mutations[2][1].body)).toEqual({ status: "completed", expected_revision: 2 });
    expect(JSON.parse(mutations[3][1].body)).toEqual({ display_name: "آوا" });
  });

  it("uploads a learning file with cookie credentials, CSRF and progress reporting", async () => {
    const fetcher = vi.fn(async () => json({ csrf_token: "upload-csrf" }));
    const xhr = { upload: {}, open: vi.fn(), setRequestHeader: vi.fn(), send: vi.fn(function send() {
      this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
      this.status = 201; this.responseText = JSON.stringify({ material_id: "m1" }); this.onload();
    }) };
    const api = createGreenfield07HttpApi({ fetcher, xhrFactory: () => xhr });
    const progress = vi.fn();
    const result = await api.teacherUploadMaterial("class-a", "session-a", {
      title: "فایل درس", kind: "pdf", file: new File(["pdf"], "lesson.pdf"), onProgress: progress,
    });
    expect(result.material_id).toBe("m1");
    expect(xhr.open).toHaveBeenCalledWith("POST", "/api/v2/teacher/classes/class-a/sessions/session-a/materials/upload");
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.setRequestHeader).toHaveBeenCalledWith("X-CSRF-Token", "upload-csrf");
    expect(progress).toHaveBeenCalledWith(50);
  });

  it("maps assignment authoring, review and learner submissions to scoped same-origin APIs", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "assignment-csrf" }) : json({ items: [] }));
    const api = createGreenfield07HttpApi({ fetcher });
    expect(api.studentAssignmentFileUrl("assignment-a", "submission-a", 2)).toBe(
      "/api/v2/student/assignments/assignment-a/submissions/submission-a/attempts/2/file",
    );
    expect(api.teacherAssignmentFileUrl("assignment-a", "submission-a", 2)).toBe(
      "/api/v2/teacher/assignments/assignment-a/submissions/submission-a/attempts/2/file",
    );
    await api.teacherAssignments("class-a");
    await api.teacherCreateAssignment("class-a", { title: "تمرین", max_score: 20 });
    await api.teacherUpdateAssignment("class-a", "assignment-a", { expected_revision: 1, title: "تازه" });
    await api.teacherPublishAssignment("class-a", "assignment-a", 2);
    await api.teacherAssignmentSubmissions("class-a", "assignment-a");
    await api.teacherReviewAssignment("class-a", "assignment-a", "submission-a", { attempt_number: 1, decision: "graded", score: 18 });
    await api.studentAssignments("class-a");
    await api.studentAssignmentSubmission("class-a", "assignment-a");
    await api.studentSubmitAssignmentText("class-a", "assignment-a", "پاسخ");
    await api.studentActivities({ view: "released", search: "تجوید", class_id: "class-a", page: 2, page_size: 25 });
    const calls = fetcher.mock.calls;
    expect(calls.filter(([path]) => !path.endsWith("/csrf")).map(([path]) => path)).toEqual([
      "/api/v2/teacher/classes/class-a/assignments", "/api/v2/teacher/classes/class-a/assignments",
      "/api/v2/teacher/classes/class-a/assignments/assignment-a", "/api/v2/teacher/classes/class-a/assignments/assignment-a/publish",
      "/api/v2/teacher/classes/class-a/assignments/assignment-a/submissions",
      "/api/v2/teacher/classes/class-a/assignments/assignment-a/submissions/submission-a/review",
      "/api/v2/student/classes/class-a/assignments", "/api/v2/student/classes/class-a/assignments/assignment-a/submission",
      "/api/v2/student/classes/class-a/assignments/assignment-a/submissions/text",
      "/api/v2/student/activities?view=released&search=%D8%AA%D8%AC%D9%88%DB%8C%D8%AF&class_id=class-a&page=2&page_size=25",
    ]);
    const mutations = calls.filter(([, options]) => options.method && options.method !== "GET");
    expect(mutations.every(([, options]) => options.credentials === "include" && options.headers["X-CSRF-Token"] === "assignment-csrf")).toBe(true);
    expect(JSON.parse(mutations.at(-1)[1].body)).toEqual({ text_response: "پاسخ" });
  });

  it("maps exams, attempts, autosaved answers and private audio through the cookie API", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "exam-csrf" }) : json({ ok: true }));
    const xhr = { open: vi.fn(), setRequestHeader: vi.fn(), send: vi.fn(function send() { this.status = 201; this.responseText = '{"saved":true}'; this.onload(); }) };
    const api = createGreenfield07HttpApi({ fetcher, xhrFactory: () => xhr });
    await api.teacherCreateQuestionBank({ title: "تجوید", category: "قرائت" });
    await api.teacherAddBankQuestion("bank-a", { kind: "true_false", prompt: "درست؟", answer_key: true });
    await api.teacherCreateExam("class-a", { title: "آزمون", question_ids: ["q-a"], points: [2] });
    await api.teacherPublishExam("class-a", "exam-a", 1);
    await api.studentStartExam("class-a", "exam-a");
    await api.studentSaveExamAnswer("class-a", "exam-a", "q-a", true);
    await api.studentUploadExamAudio("class-a", "exam-a", "q-a", new File(["audio"], "response.webm"));
    await api.studentSubmitExam("class-a", "exam-a");
    expect(api.studentExamAudioUrl("exam-a", "q-a")).toBe("/api/v2/student/exams/exam-a/questions/q-a/audio");
    expect(xhr.open).toHaveBeenCalledWith("POST", "/api/v2/student/classes/class-a/exams/exam-a/answers/q-a/audio");
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.setRequestHeader).toHaveBeenCalledWith("X-CSRF-Token", "exam-csrf");
    expect(fetcher.mock.calls.filter(([path]) => path.includes("/exams/") || path.includes("question-banks")).every(([path]) => path.startsWith("/api/v2/"))).toBe(true);
  });
});

describe("Phase 9 administrator security and activity APIs", () => {
  it("loads self-only security data and revokes a session through CSRF-protected same-origin requests", async () => {
    const fetcher = vi.fn(async (path) => path.endsWith("/csrf") ? json({ csrf_token: "session-csrf" })
      : path.endsWith("/security/profile") ? json({ account_id: "account-a", phone_verified: true })
        : path.endsWith("/security/sessions") ? json({ items: [] })
          : json({ revoked: true }));
    const api = createGreenfield07HttpApi({ fetcher });
    await api.securityProfile();
    await api.ownSessions({ page: 2, page_size: 5 });
    await api.revokeOwnSession("session / one");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v2/auth/security/profile", "/api/v2/auth/security/sessions?page=2&page_size=5", "/api/v2/auth/csrf",
      "/api/v2/auth/security/sessions/session%20%2F%20one",
    ]);
    expect(fetcher.mock.calls[0][1].method).toBe("GET");
    expect(fetcher.mock.calls[1][1].method).toBe("GET");
    expect(fetcher.mock.calls.at(-1)[1].method).toBe("DELETE");
    expect(fetcher.mock.calls.at(-1)[1].headers["X-CSRF-Token"]).toBe("session-csrf");
  });

  it("sends bounded activity filters and exports with the exact same query semantics", async () => {
    const fetcher = vi.fn(async () => json({ items: [], total: 0 }));
    const api = createGreenfield07HttpApi({ fetcher });
    const filters = { date_from: "2026-12-01", date_to: "2026-12-15", q: "account-a", event_type: "session_revoked", outcome: "success", sort: "event_type", direction: "asc", page: 2, page_size: 25 };
    await api.platformActivity(filters);
    const expected = new URLSearchParams(filters).toString();
    expect(fetcher.mock.calls[0][0]).toBe(`/api/v2/platform/activity?${expected}`);
    expect(api.platformActivityCsvUrl(filters)).toBe(`/api/v2/platform/activity/export.csv?${expected}`);
  });
});

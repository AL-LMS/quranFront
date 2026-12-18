import { CacheProvider } from "@emotion/react";
import { prefixer } from "stylis";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import createCache from "@emotion/cache";
import { lazy, Suspense, useEffect } from "react";
import rtlPlugin from "stylis-plugin-rtl";
import Navbar from "./layouts/site/Navbar";
import { ToastContainer } from "react-toastify";
import CourseDetails from "./pages/site/CourseDetails";
import FAQ from "./pages/site/FAQ";
import PrivateRoutes from "./utils/PrivateRoutes";
import Login from "./pages/site/Login";
import Signup from "./pages/site/Signup";
import ConfirmPhone from "./pages/site/ConfirmPhone";
import SendOTP from "./pages/site/SendOTP";
import CheckOTP from "./pages/site/CheckOTP";
//Students dahboard
import StudentDash from "./pages/site/Course";
import Wallet from "./pages/dashboard/students/Wallet";
import Profile from "./pages/dashboard/students/Profile";
import Cart from "./pages/dashboard/students/Cart";
import MyCourse from "./pages/dashboard/students/MyCourse";
import Forum from "./pages/dashboard/students/myCourse/Forum";
import Exercise from "./pages/dashboard/students/myCourse/Exercise";
import Files from "./pages/dashboard/students/myCourse/Files";
import Videos from "./pages/dashboard/students/myCourse/Videos";
import Report from "./pages/dashboard/students/myCourse/Report";
import Payments from "./pages/dashboard/students/Payments";
import Quiz from "./pages/dashboard/students/Quiz";
import QuizDetails from "./pages/dashboard/students/quiz/QuizDetails";
import StartQuiz from "./pages/dashboard/students/quiz/StartQuiz";
import PrivacyPolicy from "./pages/dashboard/students/PrivacyPolicy";
import Notifications from "./pages/dashboard/students/Notifications";
import useAuth from "./hooks/useAuth";
import StudentCoursePage from "./pages/dashboard/students/myCourse/CoursePage";
import SCourseHomeWorks from "./pages/dashboard/students/myCourse/CoursePage/ObjectsAllShow/CourseHomeWorks";
import SCourseResources from "./pages/dashboard/students/myCourse/CoursePage/ObjectsAllShow/CourseResources";
import SCourseQuize from "./pages/dashboard/students/myCourse/CoursePage/ObjectsAllShow/CourseQuize";
import SCourseNotifes from "./pages/dashboard/students/myCourse/CoursePage/ObjectsAllShow/CourseNotifes";
//Teacher dashboard
import TeacherDash from "./pages/dashboard/teacher/Dashboard";
import TeacherCourse from "./pages/dashboard/teacher/MyCourse";
import TeacherBuyCourse from "./pages/dashboard/teacher/Course";
import TeacherNewCourse from "./pages/dashboard/teacher/createNewCourse";
import CourseHomework from "./pages/dashboard/teacher/course/CourseHomework";
import TeacherCoursePage from "./pages/dashboard/teacher/course/CoursePage";
import TeacherQuiz from "./pages/dashboard/teacher/course/Quiz";
import QuizForm from "./pages/dashboard/teacher/course/QuizForm";
import Students from "./pages/dashboard/teacher/course/Students";
import ForumList from "./pages/dashboard/students/myCourse/ForumList";
import SingleAnswer from "./pages/dashboard/students/quiz/SingleAnswer";
import Package from "./pages/dashboard/students/Package";
import PackageCourseList from "./pages/dashboard/students/PackageCoursList";
import QuizQuestion from "./pages/dashboard/teacher/course/QuizQuestion";
import Live from "./pages/dashboard/teacher/Live";
import CourseTag from "./pages/dashboard/students/myCourse/CourseTag";
import EndQuiz from "./pages/dashboard/students/quiz/EndQuiz";
import QuizTDetails from "./pages/dashboard/students/quiz/QuizTDetails";
import StartTQuiz from "./pages/dashboard/students/quiz/StartTQuiz";
import EndQT from "./pages/dashboard/students/quiz/EndQT";
import MyExercise from "./pages/dashboard/students/myCourse/MyExercise";
import QuizScore from "./pages/dashboard/students/quiz/QuizScore";
import ProfileTeacher from "./pages/dashboard/teacher/Profile";
import StudentList from "./pages/dashboard/teacher/StudentList";
import CourseHomeWorks from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseHomeWorks";
import CourseResources from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseResources";
import CourseQuize from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseQuize";
import CourseNotifes from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseNotifes";
// import Meet from "./pages/site/Room/Meet";
import CourseHomeWorksAnswer from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseHomeWorksAnswer";
import CourseQuizAnswer from "./pages/dashboard/teacher/course/CoursePage/ObjectsAllShow/CourseQuizAnswer";
import PrePayments from "./pages/dashboard/students/prePayments";
import "./App.css";
import TeachersDocument from "./pages/dashboard/teacher/TeachersDocument";
import HomePage from "./pages/site/HomePage";
import {
  PublicHomePage,
  PublicCourseCatalogPage,
  PublicCourseDetailPage,
  PublicTeacherDirectoryPage,
  PublicInstitutionDirectoryPage,
  PublicTeacherProfilePage,
  PublicInstitutionProfilePage,
  PublicAboutPage,
  PublicHelpPage,
} from "./features/publicExperience/PublicExperience";
import { clearPublicMetadata, isPublicExperiencePath, publicAccountRoutesEnabled, publicExperienceEnabled, publicIndexingEnabled } from "./features/publicExperience/publicExperienceGate";
import WebSocketDemo from "./pages/site/Websocket";
import CatalogPreviewPage from "./features/catalogPreview/CatalogPreviewPage";
import CatalogDetailPreviewPage from "./features/catalogPreview/CatalogDetailPreviewPage";
import { catalogPreviewEnabled } from "./features/catalogPreview/catalogPreviewRoutes";
import { m5UuidCatalogEnabled } from "./features/uuidCatalogLocal/uuidCatalogGate";
import { m6ManagementPreviewEnabled } from "./features/m6ManagementLocal/m6ManagementGate";
import { pilotAccessPreviewEnabledForBuild } from "./features/pilotAccess/pilotAccessGate";
import { v2AuthPreviewEnabled } from "./features/authV2/v2AuthGate";
import { greenfield07HttpAuthEnabled } from "./features/authV2/greenfield07AuthGate";
import EnrollmentPreviewPage from "./features/enrollmentPreview/EnrollmentPreviewPage";
import { enrollmentPreviewEnabledForBuild } from "./features/enrollmentPreview/enrollmentPreviewGate";
import {
  realMvpAdminPreviewEnabled,
  isRealMvpAdminPreviewPath,
  getRealMvpAdminPreviewState,
} from "./features/real-mvp-admin/realMvpAdminPreviewGate";

// Vite replaces DEV at build time, allowing Rollup to remove this demo-only chunk.
const LocalDemoAuthRoutes =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_LOCAL_DEMO_AUTH === "true"
    ? lazy(() => import("./features/localDemoAuth/LocalDemoAuthRoutes"))
    : null;
const Pilot04Routes =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_PILOT04_AUTH === "true"
    ? lazy(() => import("./features/pilot04Auth/Pilot04Routes"))
    : null;
// Never replace the legacy /login routes implicitly. No production V2 auth chunk.
const V2AuthPreviewRoutes = v2AuthPreviewEnabled({
  dev: import.meta.env.DEV,
  enabled: import.meta.env.VITE_ENABLE_M3_AUTH_V2_PREVIEW,
})
  ? lazy(() => import("./features/authV2/V2AuthPreviewRoutes"))
  : null;
const Greenfield07HttpAuthRoutes =
  greenfield07HttpAuthEnabled({
    dev: import.meta.env.DEV,
    flag: import.meta.env.VITE_ENABLE_G07_HTTP_AUTH,
  })
    ? lazy(() => import("./features/authV2/Greenfield07AuthRoutes"))
    : null;
// Reuse the accepted purple auth/admin journey with a separate fixed G08
// loopback proxy. This route is absent from production builds.
const Greenfield08AdminHttpRoutes =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_G08_ADMIN_HTTP === "true"
    ? lazy(() => import("./features/authV2/Greenfield07AuthRoutes"))
    : null;
// The explicitly enabled public-site production bundle mounts the supported
// authenticated journey at /account. Legacy /login and /signup routes remain.
const PublicAccountRoutes = publicAccountRoutesEnabled({
  dev: import.meta.env.DEV,
  publicFlag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
})
  ? lazy(() => import("./features/authV2/Greenfield07AuthRoutes"))
  : null;
// This extra opt-in is a hardcoded build-time dev gate. The chunk and route
// must not be reachable through the ordinary production app.
const M5TeacherCoursePreview =
  import.meta.env.DEV &&
  import.meta.env.VITE_ENABLE_CATALOG_UI_PREVIEW === "true" &&
  import.meta.env.VITE_ALLOW_CATALOG_LOCAL_API === "true" &&
  import.meta.env.VITE_ENABLE_M5_TEACHER_PREVIEW === "true" &&
  import.meta.env.VITE_ALLOW_M5_LOCAL_API === "true"
    ? lazy(() => import("./features/teacherCoursePreview/TeacherCoursePreviewPage"))
    : null;

// Independent, dev-only UUID catalog. Never share the integer-ID preview route.
const M5UuidLocalPreview =
  m5UuidCatalogEnabled({
    dev: import.meta.env.DEV,
    previewFlag: import.meta.env.VITE_ENABLE_M5_UUID_CATALOG_PREVIEW,
    apiFlag: import.meta.env.VITE_ALLOW_M5_UUID_LOCAL_API,
  })
    ? lazy(() => import("./features/uuidCatalogLocal/UuidCatalogLocalPage"))
    : null;

// M6 write-preview is independent, dev-only and not in a production build.
const M6ManagementLocalPreview =
  m6ManagementPreviewEnabled({
    dev: import.meta.env.DEV,
    previewFlag: import.meta.env.VITE_ENABLE_M6_MANAGEMENT_PREVIEW,
    apiFlag: import.meta.env.VITE_ALLOW_M6_LOCAL_API,
  })
    ? lazy(() => import("./features/m6ManagementLocal/M6ManagementLocalPage"))
    : null;

// A separately opted-in M6 reviewer page; always absent in production builds.
const M6ReviewLocalPreview =
  m6ManagementPreviewEnabled({
    dev: import.meta.env.DEV,
    previewFlag: import.meta.env.VITE_ENABLE_M6_MANAGEMENT_PREVIEW,
    apiFlag: import.meta.env.VITE_ALLOW_M6_LOCAL_API,
  }) && import.meta.env.VITE_ENABLE_M6_REVIEW_PREVIEW === "true"
    ? lazy(() => import("./features/m6ReviewLocal/M6ReviewLocalPage"))
    : null;
const PilotAccessPreview = pilotAccessPreviewEnabledForBuild()
  ? lazy(() => import("./features/pilotAccess/PilotAccessPage"))
  : null;
const PilotLearningPreview = pilotAccessPreviewEnabledForBuild()
  ? lazy(() => import("./features/pilotAccess/PilotLearningPage"))
  : null;
const RealMvpAdminPreview = realMvpAdminPreviewEnabled({
  dev: import.meta.env.DEV,
  flag: import.meta.env.VITE_ENABLE_REAL_MVP_ADMIN_PREVIEW,
})
  ? lazy(() => import("./features/real-mvp-admin/RealMvpAdminPreview"))
  : null;

const cacheRtl = createCache({
  key: "muirtl",
  stylisPlugins: [prefixer, rtlPlugin],
});
function App() {
  const location = useLocation();
  const { user } = useAuth();
  useEffect(() => {
    const indexingAllowed = publicIndexingEnabled({
      mode: import.meta.env.MODE,
      publicFlag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
      indexingFlag: import.meta.env.VITE_ENABLE_PUBLIC_INDEXING,
      publicSiteUrl: import.meta.env.VITE_PUBLIC_SITE_URL,
    });
    if (!indexingAllowed || !isPublicExperiencePath(location.pathname)) {
      let robots = document.head.querySelector('meta[name="robots"]');
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
      }
      robots.content = "noindex,nofollow";
      clearPublicMetadata(document);
      document.head.querySelector('meta[name="description"]')?.remove();
      if (!isPublicExperiencePath(location.pathname)) document.title = "حساب کاربری | دارالقرآن";
    }
  }, [location.pathname]);
  const showCatalogPreview = catalogPreviewEnabled({
    dev: import.meta.env.DEV,
    flag: import.meta.env.VITE_ENABLE_CATALOG_UI_PREVIEW,
  });
  const showEnrollmentPreview = enrollmentPreviewEnabledForBuild();
  const showPublicExperience = publicExperienceEnabled({
    dev: import.meta.env.DEV,
    flag: import.meta.env.VITE_ENABLE_PUBLIC_EXPERIENCE,
  });
  const localDemoAuthRouteActive =
    Boolean(LocalDemoAuthRoutes) && location.pathname.startsWith("/local-demo");
  const pilot04RouteActive = import.meta.env.DEV && Boolean(Pilot04Routes) && location.pathname.startsWith("/__pilot04");
  // The opt-in V2 preview owns its navigation. Never mount the legacy Navbar
  // here: it issues legacy /back_request calls and links outside the preview.
  const v2AuthPreviewRouteActive =
    Boolean(V2AuthPreviewRoutes) &&
    (location.pathname === "/__preview/m3-auth" ||
      location.pathname.startsWith("/__preview/m3-auth/"));
  const greenfield07HttpRouteActive = Boolean(Greenfield07HttpAuthRoutes) &&
    location.pathname.startsWith("/__integration/g07-auth");
  const greenfield08AdminHttpRouteActive = Boolean(Greenfield08AdminHttpRoutes) &&
    location.pathname.startsWith("/__integration/g08-admin");
  const m6LocalManagementRouteActive =
    Boolean(M6ManagementLocalPreview) &&
    location.pathname === "/__preview/m6-management";
  const m6LocalReviewRouteActive =
    Boolean(M6ReviewLocalPreview) &&
    location.pathname === "/__preview/m6-review";
  const realMvpAdminPreviewRouteActive = isRealMvpAdminPreviewPath({
    routeEnabled: Boolean(RealMvpAdminPreview),
    pathname: location.pathname,
  });
  const publicExperienceRouteActive = showPublicExperience && ["/", "/courses", "/teachers", "/institutions", "/about", "/help", "/FAQ"].some(
    (path) => path === "/" ? location.pathname === path : location.pathname === path || location.pathname.startsWith(`${path}/`),
  );
  const publicAccountRouteActive = Boolean(PublicAccountRoutes) && showPublicExperience &&
    (location.pathname === "/account" || location.pathname.startsWith("/account/"));
  return (
    <CacheProvider value={cacheRtl}>
      {!publicExperienceRouteActive && !publicAccountRouteActive && !localDemoAuthRouteActive && !pilot04RouteActive && !v2AuthPreviewRouteActive && !greenfield07HttpRouteActive && !greenfield08AdminHttpRouteActive && !m6LocalManagementRouteActive &&
        !m6LocalReviewRouteActive && !realMvpAdminPreviewRouteActive && !(PilotAccessPreview && (location.pathname.startsWith("/__pilot/access") || location.pathname.startsWith("/__pilot/learn"))) && <Navbar />}
      <Routes>
        {RealMvpAdminPreview && (
          <Route
            path="/__preview/real-mvp-admin"
            element={
              <Suspense fallback={<div role="status">در حال بارگذاری مدیریت مؤسسه…</div>}>
                <RealMvpAdminPreview viewState={getRealMvpAdminPreviewState(location.search)} />
              </Suspense>
            }
          />
        )}
        {Pilot04Routes && <Route path="/__pilot04/*" element={<Suspense fallback={<div role="status">در حال بررسی نشست…</div>}><Pilot04Routes /></Suspense>} />}
        {showPublicExperience ? (
          <>
            <Route path="/" element={<PublicHomePage />} />
            <Route path="/courses" element={<PublicCourseCatalogPage />} />
            <Route path="/courses/:courseId" element={<PublicCourseDetailPage />} />
            <Route path="/teachers" element={<PublicTeacherDirectoryPage />} />
            <Route path="/teachers/:slug" element={<PublicTeacherProfilePage />} />
            <Route path="/institutions" element={<PublicInstitutionDirectoryPage />} />
            <Route path="/institutions/:slug" element={<PublicInstitutionProfilePage />} />
            <Route path="/about" element={<PublicAboutPage />} />
            <Route path="/help" element={<PublicHelpPage />} />
            <Route path="/FAQ" element={<PublicHelpPage />} />
          </>
        ) : <Route path="/" element={<HomePage />} />}
        {publicAccountRouteActive && PublicAccountRoutes && (
          <Route path="/account/*" element={<Suspense fallback={<div role="status">در حال بارگذاری ورود…</div>}><PublicAccountRoutes /></Suspense>} />
        )}
        {showCatalogPreview && (
          <>
            <Route path="/__preview/catalog" element={<CatalogPreviewPage />} />
            <Route path="/__preview/catalog/:id" element={<CatalogDetailPreviewPage />} />
          </>
        )}
        {M5UuidLocalPreview && (
          <>
            <Route
              path="/__preview/m5-uuid"
              element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><M5UuidLocalPreview /></Suspense>}
            />
            <Route
              path="/__preview/m5-uuid/:courseId"
              element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><M5UuidLocalPreview /></Suspense>}
            />
          </>
        )}
        {PilotAccessPreview && (
          <>
            <Route path="/__pilot/access/:courseId" element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><PilotAccessPreview /></Suspense>} />
            <Route path="/__pilot/access/admin" element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><PilotAccessPreview admin /></Suspense>} />
            <Route path="/__pilot/learn/:courseId" element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><PilotLearningPreview /></Suspense>} />
            <Route path="/__pilot/learn/:courseId/lessons/:lessonId" element={<Suspense fallback={<div role="status">در حال بارگذاری…</div>}><PilotLearningPreview /></Suspense>} />
          </>
        )}
        {M6ManagementLocalPreview && (
          <Route
            path="/__preview/m6-management"
            element={
              <Suspense fallback={<div role="status">در حال بارگذاری مدیریت…</div>}>
                <M6ManagementLocalPreview enableLocalReview={Boolean(M6ReviewLocalPreview)} />
              </Suspense>
            }
          />
        )}
        {M6ReviewLocalPreview && (
          <Route
            path="/__preview/m6-review"
            element={
              <Suspense fallback={<div role="status">در حال بارگذاری بررسی…</div>}>
                <M6ReviewLocalPreview />
              </Suspense>
            }
          />
        )}
        {M5TeacherCoursePreview && (
          <Route
            path="/__preview/m5-02"
            element={
              <Suspense fallback={<div role="status">در حال بارگذاری پیش‌نمایش…</div>}>
                <M5TeacherCoursePreview />
              </Suspense>
            }
          />
        )}
        {showEnrollmentPreview && (
          <>
            <Route path="/__preview/requests" element={<EnrollmentPreviewPage />} />
            <Route path="/__preview/admin/requests" element={<EnrollmentPreviewPage admin />} />
          </>
        )}
        {LocalDemoAuthRoutes && (
          <Route
            path="/local-demo/*"
            element={
              <Suspense fallback={<div role="status">Loading local demo…</div>}>
                <LocalDemoAuthRoutes />
              </Suspense>
            }
          />
        )}
        {V2AuthPreviewRoutes && (
          <Route
            path="/__preview/m3-auth/*"
            element={
              <Suspense fallback={<div role="status">در حال بارگذاری ورود آزمایشی…</div>}>
                <V2AuthPreviewRoutes />
              </Suspense>
            }
          />
        )}
        {Greenfield07HttpAuthRoutes && (
          <Route
            path="/__integration/g07-auth/*"
            element={<Suspense fallback={<div role="status">در حال بررسی نشست…</div>}><Greenfield07HttpAuthRoutes /></Suspense>}
          />
        )}
        {Greenfield08AdminHttpRoutes && (
          <Route
            path="/__integration/g08-admin/*"
            element={<Suspense fallback={<div role="status">در حال بررسی نشست…</div>}><Greenfield08AdminHttpRoutes /></Suspense>}
          />
        )}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/confirm-phone" element={<ConfirmPhone />} />
        <Route path="/send-otp" element={<SendOTP />} />
        <Route path="/check-otp" element={<CheckOTP />} />
        <Route path="/websocket" element={<WebSocketDemo />} />
        <Route path="/panel/course/details/:id" element={<CourseDetails />} />
        <Route path="/panel/all-courses" element={<StudentDash />} />
        {/* <Route path="/meet" element={<Meet />} /> */}
        {!showPublicExperience && <Route path="/FAQ" element={<FAQ />} />}
        {user?.role?.toLowerCase() === "student" ? (
          <Route element={<PrivateRoutes />}>
            <Route path="/panel/dashboard" element={<StudentDash />} />
            <Route
              path="/panel/course/details/:id"
              element={<CourseDetails />}
            />
            <Route path="/panel/payment/:id" element={<PrePayments />} />
            <Route path="/panel/wallet" element={<Wallet />} />
            <Route path="/panel/profile" element={<Profile />} />
            <Route path="/panel/cart" element={<Cart />} />
            <Route path="/panel/my-course" element={<MyCourse />} />
            <Route
              path="/panel/course-page/:id"
              element={<StudentCoursePage />}
            />
            <Route
              path="/panel/course/home-works/:id"
              element={<SCourseHomeWorks />}
            />
            <Route
              path="/panel/course/resources/:id"
              element={<SCourseResources />}
            />
            <Route path="/panel/course/quizes/:id" element={<SCourseQuize />} />
            <Route
              path="/panel/course/notifs/:id"
              element={<SCourseNotifes />}
            />
            <Route
              path="/panel/my-course/forumlist/:id"
              element={<ForumList />}
            />
            <Route path="/panel/my-course/forum/:id" element={<Forum />} />
            <Route
              path="/panel/my-course/exercise/:id"
              element={<Exercise />}
            />
            <Route path="/panel/my-course/tags/file/:id" element={<Files />} />
            <Route path="/panel/my-course/videos/:id" element={<Videos />} />
            <Route path="/panel/my-course/report/:id" element={<Report />} />
            <Route path="/panel/my-course/tags/:id" element={<CourseTag />} />
            <Route
              path="/panel/course/exercise/:cid/:hid"
              element={<MyExercise />}
            />
            <Route path="/panel/payments" element={<Payments />} />
            <Route path="/panel/quiz" element={<Quiz />} />
            <Route
              path="/panel/quiz/quiz-details/:id"
              element={<QuizDetails />}
            />
            <Route
              path="/panel/quiz/quizt-details/:id"
              element={<QuizTDetails />}
            />
            <Route path="/panel/quiz/start/:id" element={<StartQuiz />} />
            <Route path="/panel/quiz/start-t/:id" element={<StartTQuiz />} />
            <Route path="/panel/quiz/end-t-quiz/:id" element={<EndQT />} />
            <Route
              path="/panel/quiz/start-single/:id"
              element={<SingleAnswer />}
            />
            <Route path="/panel/quiz/end/:id" element={<EndQuiz />} />
            <Route path="/panel/quiz/score/:id" element={<QuizScore />} />
            <Route path="/panel/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/panel/notifications" element={<Notifications />} />
            <Route path="/panel/package" element={<Package />} />
            <Route
              path="/panel/packages/course/:id"
              element={<PackageCourseList />}
            />
            <Route path="/*" element={<Navigate to="/panel/dashboard" />} />
          </Route>
        ) : (
          <Route element={<PrivateRoutes />}>
            <Route path="/panel/dashboard" element={<TeacherDash />} />
            <Route path="/panel/all-courses" element={<StudentDash />} />
            <Route
              path="/panel/course/details/:id"
              element={<CourseDetails />}
            />
            <Route path="/panel/payment/:id" element={<PrePayments />} />
            <Route path="/panel/profile" element={<ProfileTeacher />} />
            <Route path="/panel/documents" element={<TeachersDocument />} />
            <Route path="/panel/my-coures" element={<TeacherCourse />} />
            {/* <Route path="/course/details/:id" element={<CourseDetails />} /> */}
            <Route
              path="/panel/course/course-page/:id"
              element={<TeacherCoursePage />}
            />
            <Route
              path="/panel/course/home-works/:id"
              element={<CourseHomeWorks />}
            />
            <Route
              path="/panel/uploaded_homework/:id"
              element={<CourseHomeWorksAnswer />}
            />
            <Route
              path="/panel/course/resources/:id"
              element={<CourseResources />}
            />
            <Route path="/panel/course/quizes/:id" element={<CourseQuize />} />

            <Route
              path="/panel/uploaded_quiz/:id"
              element={<CourseQuizAnswer />}
            />
            <Route
              path="/panel/course/notifs/:id"
              element={<CourseNotifes />}
            />
            <Route
              path="/panel/course/students/:id"
              element={<StudentList />}
            />
            <Route path="/panel/new-coures" element={<TeacherNewCourse />} />
            <Route path="/panel/coures" element={<TeacherBuyCourse />} />
            <Route path="/panel/live" element={<Live />} />
            <Route path="/panel/wallet" element={<Wallet />} />
            <Route path="/panel/payments" element={<Payments />} />
            <Route
              path="/panel/course/course-homework/:id"
              element={<CourseHomework />}
            />
            <Route path="/panel/course/quiz/:id" element={<TeacherQuiz />} />
            <Route
              path="/panel/course/quiz/new/:courseid"
              element={<QuizForm />}
            />
            <Route
              path="/panel/course/quiz/edit/:courseid/:id"
              element={<QuizForm />}
            />
            <Route
              path="/panel/course/quiz/questions/:id"
              element={<QuizQuestion />}
            />
            <Route path="/panel/course/forum/:id" element={<Forum />} />
            <Route path="/panel/course/students/:id" element={<Students />} />
            <Route path="/*" element={<Navigate to="/panel/dashboard" />} />
          </Route>
        )}
      </Routes>
      <ToastContainer rtl={true} />
      {/* {!location.pathname.includes("panel") && <Footer />} */}
    </CacheProvider>
  );
}

export default App;

import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Footer } from "../components/layout/Footer";
import { Header } from "../components/layout/Header";
import { PixelCursor } from "../components/ui/PixelCursor";
import { ScrollTop } from "../components/layout/ScrollTop";
import { AdminPage } from "../pages/AdminPage";
import {
  AboutPage,
  LeaderboardPage,
  ResourcesPage,
  SponsorsPage,
} from "../pages/CommunityPages";
import {
  ContactPage,
  JoinPage,
  ProjectSubmissionPage,
} from "../pages/FormsPages";
import { HomePage } from "../pages/HomePage";
import { MemberAccountPage } from "../pages/MemberAccountPage";
import { ProjectDetailPage, ProjectsPage } from "../pages/ProjectsPage";
import { ScheduleDetailPage, SchedulePage } from "../pages/SchedulePage";

export default function App() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname === "/admin";

  return (
    <>
      <PixelCursor />
      <ScrollTop />
      {!isAdminRoute && <Header />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/schedule/:slug" element={<ScheduleDetailPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<ProjectDetailPage />} />
        <Route path="/account" element={<MemberAccountPage />} />
        <Route path="/submit-project" element={<ProjectSubmissionPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/join" element={<JoinPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/sponsors" element={<SponsorsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!isAdminRoute && <Footer />}
    </>
  );
}

import { Route, Routes, useLocation } from "react-router-dom";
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
} from "../pages/FormsPages";
import { HomePage } from "../pages/HomePage";
import { ProjectDetailPage, ProjectsPage } from "../pages/ProjectsPage";
import { ScheduleDetailPage, SchedulePage } from "../pages/SchedulePage";
import { NotFoundPage, SearchPage } from "../pages/UtilityPages";
import { MembersHubPage } from "../pages/MembersHubPage";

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
        <Route path="/members" element={<MembersHubPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/join" element={<JoinPage />} />
        <Route path="/resources" element={<MembersHubPage />} />
        <Route path="/sponsors" element={<SponsorsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {!isAdminRoute && <Footer />}
    </>
  );
}

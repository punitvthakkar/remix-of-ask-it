import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { TourProvider, TourSpotlight } from "@/components/tour";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { LoginPage } from "@/components/auth/LoginPage";
import { AuthCallback } from "@/components/auth/AuthCallback";
import { OnboardingPage } from "@/components/auth/OnboardingPage";
import { IRLayout } from "@/components/layout/IRLayout";
import { ExecLayout } from "@/components/layout/ExecLayout";
import { IRDashboard } from "@/pages/ir/IRDashboard";
import { EventsPage } from "@/pages/ir/EventsPage";
import { CreateEventPage } from "@/pages/ir/CreateEventPage";
import { EventDetailPage } from "@/pages/ir/EventDetailPage";
import { DocumentsPage } from "@/pages/ir/DocumentsPage";
import { QuestionsPage } from "@/pages/ir/QuestionsPage";
import { PersonasPage } from "@/pages/ir/PersonasPage";
import { AnalyticsPage } from "@/pages/ir/AnalyticsPage";
import { TeamPage } from "@/pages/ir/TeamPage";
import { SettingsPage } from "@/pages/ir/SettingsPage";
import { SessionDebugPage } from "@/pages/ir/SessionDebugPage";
import { ExecHome } from "@/pages/exec/ExecHome";
import { PracticeModePage } from "@/pages/exec/PracticeModePage";
import { PracticeSessionPage } from "@/pages/exec/PracticeSessionPage";
import { MaterialsPage } from "@/pages/exec/MaterialsPage";
import { ProgressPage } from "@/pages/exec/ProgressPage";
import { SessionDetailPage } from "@/pages/exec/SessionDetailPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TourProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <TourSpotlight />
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/onboarding" element={
                <RoleGuard requireAuth={true}>
                  <OnboardingPage />
                </RoleGuard>
              } />

              {/* IR Command Center routes */}
              <Route path="/ir" element={
                <RoleGuard allowedRoles={['ir_admin', 'ir_member']}>
                  <IRLayout />
                </RoleGuard>
              }>
                <Route index element={<IRDashboard />} />
                <Route path="events" element={<EventsPage />} />
                <Route path="events/new" element={<CreateEventPage />} />
                <Route path="events/:id" element={<EventDetailPage />} />
                <Route path="documents" element={<DocumentsPage />} />
                <Route path="questions" element={<QuestionsPage />} />
                <Route path="personas" element={<PersonasPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="analytics/debug" element={<SessionDebugPage />} />
                <Route path="team" element={<TeamPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Executive Practice Suite routes */}
              <Route path="/exec" element={
                <RoleGuard allowedRoles={['executive']}>
                  <ExecLayout />
                </RoleGuard>
              }>
                <Route index element={<ExecHome />} />
                <Route path="practice" element={<PracticeModePage />} />
                <Route path="practice/session" element={<PracticeSessionPage />} />
                <Route path="materials" element={<MaterialsPage />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="progress/:sessionId" element={<SessionDetailPage />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </TourProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { LoginPage } from "@/components/auth/LoginPage";
import { AuthCallback } from "@/components/auth/AuthCallback";
import { OnboardingPage } from "@/components/auth/OnboardingPage";
import { IRLayout } from "@/components/layout/IRLayout";
import { ExecLayout } from "@/components/layout/ExecLayout";
import { IRDashboard } from "@/pages/ir/IRDashboard";
import { ExecHome } from "@/pages/exec/ExecHome";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Placeholder pages - will be built out
const PlaceholderPage = ({ title }: { title: string }) => (
  <div className="flex items-center justify-center h-[50vh]">
    <div className="text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground mt-2">Coming soon...</p>
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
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
              <Route path="events" element={<PlaceholderPage title="Events" />} />
              <Route path="events/new" element={<PlaceholderPage title="Create Event" />} />
              <Route path="events/:id" element={<PlaceholderPage title="Event Details" />} />
              <Route path="library" element={<PlaceholderPage title="Library" />} />
              <Route path="library/questions" element={<PlaceholderPage title="Q&A Bank" />} />
              <Route path="library/personas" element={<PlaceholderPage title="Personas" />} />
              <Route path="analytics" element={<PlaceholderPage title="Analytics" />} />
              <Route path="team" element={<PlaceholderPage title="Team" />} />
              <Route path="settings" element={<PlaceholderPage title="Settings" />} />
            </Route>

            {/* Executive Practice Suite routes */}
            <Route path="/exec" element={
              <RoleGuard allowedRoles={['executive']}>
                <ExecLayout />
              </RoleGuard>
            }>
              <Route index element={<ExecHome />} />
              <Route path="practice" element={<PlaceholderPage title="Practice Mode" />} />
              <Route path="practice/session" element={<PlaceholderPage title="Active Session" />} />
              <Route path="materials" element={<PlaceholderPage title="Briefing Materials" />} />
              <Route path="progress" element={<PlaceholderPage title="My Progress" />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

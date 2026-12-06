import { LocationProvider } from '@/stores/locationStore';
import { RainbowBackdrop } from '@/components/motion/RainbowBackdrop';
import { SafetyDock } from '@/components/emergency/SafetyDock';
import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/stores/authStore';
import { ChunkErrorBoundary, PageLoadingFallback } from '@/components/ui/AsyncBoundaries';
import { LandingPage } from '@/pages/public/LandingPage';

function lazyPage<T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T
) {
  return React.lazy(() => loader().then((mod) => ({ default: mod[exportName] })));
}

const AboutPage = lazyPage(() => import('@/pages/public/PublicInfoPages'), 'AboutPage');
const FeaturesPage = lazyPage(() => import('@/pages/public/PublicInfoPages'), 'FeaturesPage');
const CommunityShowcasePage = lazyPage(() => import('@/pages/public/PublicInfoPages'), 'CommunityShowcasePage');
const InstitutionsPage = lazyPage(() => import('@/pages/public/PublicInfoPages'), 'InstitutionsPage');
const ResourcesPage = lazyPage(() => import('@/pages/public/PublicInfoPages'), 'ResourcesPage');

const LoginPage = lazyPage(() => import('@/pages/public/AuthPages'), 'LoginPage');
const RegisterPage = lazyPage(() => import('@/pages/public/AuthPages'), 'RegisterPage');
const OnboardingPage = lazyPage(() => import('@/pages/public/AuthPages'), 'OnboardingPage');

const DashboardHomePage = lazyPage(() => import('@/pages/dashboard/DashboardHomePage'), 'DashboardHomePage');
const CommunityPage = lazyPage(() => import('@/pages/dashboard/CommunityModulesPages'), 'CommunityPage');
const CommutePodsPage = lazyPage(() => import('@/pages/dashboard/CommunityModulesPages'), 'CommutePodsPage');
const EventsPage = lazyPage(() => import('@/pages/dashboard/CommunityModulesPages'), 'EventsPage');
const MessagesPage = lazyPage(() => import('@/pages/dashboard/CommunityModulesPages'), 'MessagesPage');

const TrustPage = lazyPage(() => import('@/pages/dashboard/TrustAndImpactPages'), 'TrustPage');
const ReferralsPage = lazyPage(() => import('@/pages/dashboard/TrustAndImpactPages'), 'ReferralsPage');
const ContributionsPage = lazyPage(() => import('@/pages/dashboard/TrustAndImpactPages'), 'ContributionsPage');

const ExploreMapPage = lazyPage(() => import('@/pages/dashboard/MobilityAndSafetyPages'), 'ExploreMapPage');
const JourneysPage = lazyPage(() => import('@/pages/dashboard/MobilityAndSafetyPages'), 'JourneysPage');
const SafetyCirclesPage = lazyPage(() => import('@/pages/dashboard/MobilityAndSafetyPages'), 'SafetyCirclesPage');
const EmergencyPage = lazyPage(() => import('@/pages/dashboard/MobilityAndSafetyPages'), 'EmergencyPage');
const DeviceContinuityPage = lazyPage(() => import('@/pages/dashboard/MobilityAndSafetyPages'), 'DeviceContinuityPage');

const VoiceAiPage = lazyPage(() => import('@/pages/dashboard/AiCivicAndPrivacyPages'), 'VoiceAiPage');
const ReportsPage = lazyPage(() => import('@/pages/dashboard/AiCivicAndPrivacyPages'), 'ReportsPage');
const VaultPage = lazyPage(() => import('@/pages/dashboard/AiCivicAndPrivacyPages'), 'VaultPage');
const HelpPage = lazyPage(() => import('@/pages/dashboard/AiCivicAndPrivacyPages'), 'HelpPage');
const SettingsPage = lazyPage(() => import('@/pages/dashboard/AiCivicAndPrivacyPages'), 'SettingsPage');

const InstitutionDashboardPage = lazyPage(() => import('@/pages/institution/InstitutionPages'), 'InstitutionDashboardPage');
const InstitutionCasesPage = lazyPage(() => import('@/pages/institution/InstitutionPages'), 'InstitutionCasesPage');
const InstitutionAnalyticsPage = lazyPage(() => import('@/pages/institution/InstitutionPages'), 'InstitutionAnalyticsPage');
const InstitutionMapPage = lazyPage(() => import('@/pages/institution/InstitutionPages'), 'InstitutionMapPage');
const InstitutionImpactPage = lazyPage(() => import('@/pages/institution/InstitutionPages'), 'InstitutionImpactPage');

const DemoSandboxPage = lazyPage(() => import('@/pages/extra/sandbox/DemoSandboxPage'), 'DemoSandboxPage');
const EvaluationPortalPage = lazyPage(() => import('@/pages/extra/ExtraPages'), 'EvaluationPortalPage');
const RoadmapPage = lazyPage(() => import('@/pages/extra/ExtraPages'), 'RoadmapPage');
const DocsPortalPage = lazyPage(() => import('@/pages/extra/DocsPortalPage'), 'DocsPortalPage');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LocationProvider>
        <BrowserRouter>
          <RainbowBackdrop>
          <ChunkErrorBoundary label="application route">
            <Suspense fallback={<PageLoadingFallback />}>
              <Routes>
                {/* Public landing & marketing routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/community/about" element={<CommunityShowcasePage />} />
                <Route path="/institutions" element={<InstitutionsPage />} />
                <Route path="/resources" element={<ResourcesPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />

                {/* Authenticated consumer workspace routes */}
                <Route path="/dashboard" element={<DashboardHomePage />} />
                <Route path="/dashboard/community" element={<CommunityPage />} />
                <Route path="/dashboard/explore" element={<ExploreMapPage />} />
                <Route path="/dashboard/journeys" element={<JourneysPage />} />
                <Route path="/dashboard/commute-pods" element={<CommutePodsPage />} />
                <Route path="/dashboard/messages" element={<MessagesPage />} />
                <Route path="/dashboard/events" element={<EventsPage />} />
                <Route path="/dashboard/trust" element={<TrustPage />} />
                <Route path="/dashboard/referrals" element={<ReferralsPage />} />
                <Route path="/dashboard/contributions" element={<ContributionsPage />} />
                <Route path="/dashboard/safety-circles" element={<SafetyCirclesPage />} />
                <Route path="/dashboard/emergency" element={<EmergencyPage />} />
                <Route path="/dashboard/device-continuity" element={<DeviceContinuityPage />} />
                <Route path="/dashboard/voice" element={<VoiceAiPage />} />
                <Route path="/dashboard/reports" element={<ReportsPage />} />
                <Route path="/dashboard/vault" element={<VaultPage />} />
                <Route path="/dashboard/help" element={<HelpPage />} />
                <Route path="/dashboard/settings" element={<SettingsPage />} />

                {/* Institutional routes */}
                <Route path="/institution/dashboard" element={<InstitutionDashboardPage />} />
                <Route path="/institution/cases" element={<InstitutionCasesPage />} />
                <Route path="/institution/analytics" element={<InstitutionAnalyticsPage />} />
                <Route path="/institution/map" element={<InstitutionMapPage />} />
                <Route path="/institution/impact" element={<InstitutionImpactPage />} />

                {/* Additional routes */}
                <Route path="/demo" element={<DemoSandboxPage />} />
                <Route path="/evaluation" element={<EvaluationPortalPage />} />
                <Route path="/roadmap" element={<RoadmapPage />} />
                <Route path="/docs" element={<DocsPortalPage />} />
                <Route path="/docs/:topic" element={<DocsPortalPage />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </ChunkErrorBoundary>
          <SafetyDock />
          </RainbowBackdrop>
        </BrowserRouter>
        </LocationProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;

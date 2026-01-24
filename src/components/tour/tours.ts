import { TourStep } from './TourContext';

export const IR_DASHBOARD_TOUR: TourStep[] = [
  {
    id: 'ir-welcome',
    target: '[data-tour="ir-header"]',
    title: 'Welcome to the IR Command Center! 👋',
    content: 'This is your central hub for managing investor events and preparing executives for important meetings.',
    placement: 'bottom',
  },
  {
    id: 'ir-new-event',
    target: '[data-tour="new-event-btn"]',
    title: 'Create Your First Event',
    content: 'Start by creating an investor event like an earnings call, investor conference, or board meeting.',
    placement: 'bottom',
  },
  {
    id: 'ir-stats',
    target: '[data-tour="stats-cards"]',
    title: 'Track Progress at a Glance',
    content: 'Monitor upcoming events, Q&A bank size, practice sessions, and team activity from these quick stats.',
    placement: 'bottom',
  },
  {
    id: 'ir-sidebar-events',
    target: '[data-tour="nav-events"]',
    title: 'Events Management',
    content: 'View and manage all your investor events here. Upload materials and assign questions to each event.',
    placement: 'right',
  },
  {
    id: 'ir-sidebar-documents',
    target: '[data-tour="nav-documents"]',
    title: 'Documents',
    content: 'Browse all materials uploaded across your events. Click any PDF to preview it directly.',
    placement: 'right',
  },
  {
    id: 'ir-sidebar-questions',
    target: '[data-tour="nav-questions"]',
    title: 'Q&A Bank',
    content: 'Build and manage your question bank. Add talking points and assign questions to specific events.',
    placement: 'right',
  },
  {
    id: 'ir-sidebar-personas',
    target: '[data-tour="nav-personas"]',
    title: 'Investor Personas',
    content: 'Create and customize investor personas that executives will practice with during simulations.',
    placement: 'right',
  },
  {
    id: 'ir-sidebar-analytics',
    target: '[data-tour="nav-analytics"]',
    title: 'Analytics & Insights',
    content: 'Review executive practice sessions, track improvement over time, and identify areas needing attention.',
    placement: 'right',
  },
];

export const EXEC_HOME_TOUR: TourStep[] = [
  {
    id: 'exec-welcome',
    target: '[data-tour="exec-header"]',
    title: 'Welcome to Your Practice Suite! 🎯',
    content: 'This is your personal space to prepare for investor meetings with AI-powered practice sessions.',
    placement: 'bottom',
  },
  {
    id: 'exec-next-event',
    target: '[data-tour="next-event"]',
    title: 'Your Next Event',
    content: 'See your upcoming investor event and preparation status. Stay on track for important meetings.',
    placement: 'bottom',
  },
  {
    id: 'exec-practice',
    target: '[data-tour="practice-card"]',
    title: 'Start Practicing',
    content: 'Jump into an AI-powered practice session. Choose different investor personas to simulate real Q&A scenarios.',
    placement: 'bottom',
  },
  {
    id: 'exec-progress',
    target: '[data-tour="progress-card"]',
    title: 'Track Your Progress',
    content: 'Review your practice history, see improvement trends, and access feedback from your IR team.',
    placement: 'bottom',
  },
];

export const PRACTICE_MODE_TOUR: TourStep[] = [
  {
    id: 'practice-modes',
    target: '[data-tour="practice-modes"]',
    title: 'Choose Your Practice Mode',
    content: 'Select Full Session for comprehensive prep, Quick Drill for rapid-fire questions, or Review for focused practice.',
    placement: 'bottom',
  },
  {
    id: 'practice-personas',
    target: '[data-tour="persona-list"]',
    title: 'Pick an Investor Persona',
    content: 'Each persona has different questioning styles and priorities. Practice with various types to be fully prepared.',
    placement: 'top',
  },
];

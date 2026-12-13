import dishImage from '../assets/dishimg.png';

export const THEMES = {
  Spicy: {
    name: 'Spicy',
    isDark: false,
    primary: '#EA580C',
    primaryHover: '#C2410C',
    buttonText: '#FFFFFF',
    panelBg: '#FDF2EC',
    pillBg: 'rgba(255, 255, 255, 0.72)',
    bannerGradient: 'linear-gradient(90deg, #FDF2EC 0%, #ECFDF5 100%)',
    scrollbarTrack: '#F5F5F4',
  },
  Herbal: {
    name: 'Herbal',
    isDark: false,
    primary: '#047857',
    primaryHover: '#065F46',
    buttonText: '#FFFFFF',
    panelBg: '#E4F2EC',
    pillBg: 'rgba(255, 255, 255, 0.75)',
    bannerGradient: 'linear-gradient(90deg, #E4F2EC 0%, #F7F3E3 100%)',
    scrollbarTrack: '#F5F5F4',
  },
  Dark: {
    name: 'Dark',
    isDark: true,
    primary: '#F59E0B',
    primaryHover: '#D97706',
    buttonText: '#111827',
    panelBg: '#2b2118',
    canvasBg: '#171C2E',
    navBg: '#21283D',
    surfaceBg: '#293046',
    borderColor: '#333C56',
    pillBg: 'rgba(255, 255, 255, 0.25)',
    bannerGradient: 'linear-gradient(90deg, #2E261D 0%, #262523 100%)',
    scrollbarTrack: '#171C2E',
  },
};

export const CAROUSEL_SLIDES = [
  {
    id: 'table-feast',
    type: 'table',
    image: dishImage,
    title: '',
    subtitle: '',
  },
  {
    id: 'dashboard-welcome',
    type: 'dashboard',
    title: 'Welcome Back to BSS Restaurant Dashboard!',
    subtitle:
      "Effortlessly manage your restaurant's heartbeat — from employees to every table's orders. Let's make service seamless and delicious together!",
  },
  {
    id: 'perfectly-managed',
    type: 'stacked-cards',
    title: 'Your Restaurant, Perfectly Managed!!',
    subtitle:
      'Enter your credentials to access a world of insights that empower your team and delight your guests.',
  },
  {
    id: 'task-management',
    type: 'task-validated',
    title: 'Task Management Validated',
    subtitle:
      'Stay on top of your daily operations with seamless task tracking and real-time validation across all your branches.',
  },
  {
    id: 'access-control',
    type: 'access-control',
    title: 'Granular Access Control',
    subtitle:
      'Empower your staff safely. Manage roles, visibility, and permissions with our robust security dashboard.',
  },
  {
    id: 'data-insights',
    type: 'analytics',
    title: 'Data-Driven Insights',
    subtitle:
      "Visualize your restaurant's performance. Track sales, monitor trends, and make informed decisions instantly.",
  },
  {
    id: 'kitchen-sync',
    type: 'kitchen-sync',
    title: 'Real-Time Kitchen & Floor Sync',
    subtitle:
      'Connect front-of-house servers and kitchen prep stations with instant order updates and zero delays.',
  },
];
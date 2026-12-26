import type { RouteObject } from 'react-router';
import { GuestOnly, RequireAuth, RequireProfile } from './auth/guards';
import { RootLayout } from './components/RootLayout';
import AboutPage from './pages/AboutPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import CreateProfilePage from './pages/profile/CreateProfilePage';
import EditProfilePage from './pages/profile/EditProfilePage';
import HomeSetupPage from './pages/profile/HomeSetupPage';
import {
  MessagesPage,
  NotFoundPage,
  SettingsPage,
  UserProfilePage,
} from './pages/placeholders';
import RegisterPage from './pages/RegisterPage';
import SearchPage from './pages/search/SearchPage';

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      // Public
      { index: true, element: <HomePage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'search', element: <SearchPage /> },
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
        ],
      },
      // Signed in
      {
        element: <RequireAuth />,
        children: [
          { path: 'profile/create', element: <CreateProfilePage /> },
          { path: 'settings', element: <SettingsPage /> },
          // Signed in and has a profile: everything that lets the user act on Couchy goes here.
          {
            element: <RequireProfile />,
            children: [
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'messages', element: <MessagesPage /> },
              { path: 'profile/edit', element: <EditProfilePage /> },
              { path: 'profile/home', element: <HomeSetupPage /> },
              { path: 'profiles/:username', element: <UserProfilePage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

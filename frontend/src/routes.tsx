import type { RouteObject } from 'react-router';
import { GuestOnly, RequireAuth, RequireProfile } from './auth/guards';
import { RootLayout } from './components/RootLayout';
import AboutPage from './pages/AboutPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import { CreateProfilePage, DashboardPage, NotFoundPage, SearchPage } from './pages/placeholders';
import RegisterPage from './pages/RegisterPage';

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
          // Signed in and has a profile: everything that lets the user act on Couchy goes here.
          {
            element: <RequireProfile />,
            children: [
              { path: 'dashboard', element: <DashboardPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

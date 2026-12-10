import React, { Suspense, lazy } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation
} from 'react-router-dom';

import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import LandingPage from './pages/LandingPage';
import Cars from './pages/Cars';
import Bikes from './pages/Bikes';

import Login from './pages/Login';
import Register from './pages/Register';

import MyBookings from './pages/MyBookings';
import Profile from './pages/Profile';
import Wallet from './pages/Wallet';

const Booking = lazy(() => import('./pages/Booking'));
const Payment = lazy(() => import('./pages/Payment'));
const DamageReport = lazy(() => import('./pages/DamageReport'));
const Inspection = lazy(() => import('./pages/Inspection'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));

function Layout() {
  const location = useLocation();

  const hideNavbarPaths = [
    '/admin',
    '/login',
    '/register'
  ];

  const showNavbar =
    !hideNavbarPaths.some((path) =>
      location.pathname.startsWith(path)
    );

  return (
    <div className="app-shell">
      {showNavbar && <Navbar />}

      <div style={{ flex: 1 }}>
        <Suspense
          fallback={
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '60vh',
                color: '#94a3b8',
                fontSize: '1.1rem',
              }}
            >
              Loading...
            </div>
          }
        >
          <Routes>

          {/* HOME */}
          <Route
            path="/"
            element={
              <ProtectedRoute requiredRole="user">
                <Home />
              </ProtectedRoute>
            }
          />

          <Route
            path="/home"
            element={
              <ProtectedRoute requiredRole="user">
                <Home />
              </ProtectedRoute>
            }
          />

          <Route
            path="/landing"
            element={<LandingPage />}
          />

          {/* VEHICLES */}
          <Route
            path="/cars"
            element={
              <ProtectedRoute requiredRole="user">
                <Cars />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bikes"
            element={
              <ProtectedRoute requiredRole="user">
                <Bikes />
              </ProtectedRoute>
            }
          />

          {/* AUTH */}
          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          {/* BOOKING */}
          <Route
            path="/booking/:type/:id"
            element={
              <ProtectedRoute>
                <Booking />
              </ProtectedRoute>
            }
          />

          {/* PAYMENT */}
          <Route
            path="/payment"
            element={
              <ProtectedRoute>
                <Payment />
              </ProtectedRoute>
            }
          />

          {/* MY BOOKINGS */}
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute requiredRole="user">
                <MyBookings />
              </ProtectedRoute>
            }
          />

          {/* WALLET */}
          <Route
            path="/wallet"
            element={
              <ProtectedRoute requiredRole="user">
                <Wallet />
              </ProtectedRoute>
            }
          />

          {/* DAMAGE REPORT */}
          <Route
            path="/damage-report/:bookingId"
            element={
              <ProtectedRoute requiredRole="user">
                <DamageReport />
              </ProtectedRoute>
            }
          />

          <Route
            path="/inspection/:bookingId"
            element={
              <ProtectedRoute requiredRole="user">
                <Inspection />
              </ProtectedRoute>
            }
          />

          {/* PROFILE */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute requiredRole="user">
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* ADMIN */}
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}

export default App;
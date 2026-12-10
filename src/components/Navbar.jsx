import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';

export default function Navbar() {
  const navigate = useNavigate();

  const readAuthState = () => {
    try {
      const hasToken = Boolean(localStorage.getItem('accessToken'));
      const rawLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
      if (rawLoggedIn && !hasToken) {
        localStorage.removeItem('isLoggedIn');
      }
      const isLoggedIn = rawLoggedIn && hasToken;
      const userRole = localStorage.getItem('role') || '';
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      return {
        isLoggedIn,
        userRole,
        userName: userData.name || userData.email || 'User',
      };
    } catch (_) {
      return { isLoggedIn: false, userRole: '', userName: 'User' };
    }
  };

  const [auth, setAuth] = useState(readAuthState);

  useEffect(() => {
    const syncAuth = () => {
      setAuth(readAuthState());
    };

    window.addEventListener('storage', syncAuth);
    window.addEventListener('authChanged', syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('authChanged', syncAuth);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    setAuth({ isLoggedIn: false, userRole: '', userName: 'User' });
    window.dispatchEvent(new Event('storage'));
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `site-nav-link ${isActive ? 'site-nav-link-active' : ''}`;

  return (
    <nav className="site-nav">
      <div className="site-nav-inner">
        {/* BRAND LOGO */}
        <div className="site-nav-brand">
          <Link to="/">
            <div className="site-nav-logo">🚗</div>
            <h2 className="site-nav-title">Ride Easy</h2>
          </Link>
        </div>

        {/* NAVIGATION LINKS */}
        <div className="site-nav-links">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/cars" className={navLinkClass}>
            Cars
          </NavLink>
          <NavLink to="/bikes" className={navLinkClass}>
            Bikes
          </NavLink>

          {auth.isLoggedIn ? (
            <>
              <NavLink to="/wallet" className={navLinkClass}>
                💳 Wallet
              </NavLink>
              <NavLink to="/my-bookings" className={navLinkClass}>
                📋 Bookings
              </NavLink>
              <NavLink to="/profile" className={navLinkClass}>
                👤 Profile
              </NavLink>
              {auth.userRole === 'admin' && (
                <NavLink to="/admin" className="site-nav-admin">
                  🛡️ Admin Dashboard
                </NavLink>
              )}
              <span className="site-nav-user">Hi, {auth.userName}</span>
              <button
                className="site-nav-action site-nav-logout"
                onClick={handleLogout}
                type="button"
              >
                Logout
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Link to="/login" className="site-nav-action site-nav-login">
                Login
              </Link>
              <Link to="/register" className="site-nav-action site-nav-register">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
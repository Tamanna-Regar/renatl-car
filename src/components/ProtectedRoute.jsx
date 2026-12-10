import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ children, requiredRole }) {
  const location = useLocation();
  const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
  const token = localStorage.getItem('accessToken');
  const role = (localStorage.getItem('role') || '').trim().toLowerCase();

  if (!isLoggedIn || !token) {
    if (isLoggedIn && !token) {
      localStorage.removeItem('isLoggedIn');
    }
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (requiredRole && role !== requiredRole.toLowerCase()) {
    return <Navigate to={role === 'admin' ? '/admin' : '/profile'} replace />;
  }

  return children;
}

import React, { useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = null, requiredRole = null }) {
  const { isLoggedIn, role, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          flexDirection: 'column',
        }}
      >
        <i
          className="fa-solid fa-circle-notch fa-spin"
          style={{ fontSize: '2rem', color: '#2563eb', marginBottom: '1rem' }}
        ></i>
        <p>Authenticating...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    const inferredRole =
      requiredRole ||
      allowedRoles?.[0] ||
      (location.pathname.startsWith('/admin')
        ? 'admin'
        : location.pathname.startsWith('/officer')
        ? 'officer'
        : 'citizen');
    return <Navigate to="/login" state={{ from: location, suggestedRole: inferredRole }} replace />;
  }

  const permitted = allowedRoles || (requiredRole ? [requiredRole] : null);
  if (Array.isArray(permitted) && permitted.length > 0 && !permitted.includes(role)) {
    const homeByRole = role === 'admin' ? '/admin' : role === 'officer' ? '/officer' : '/dashboard';
    return <Navigate to={homeByRole} replace />;
  }

  return children;
}

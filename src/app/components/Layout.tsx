import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { Navigation } from './Navigation';
import { getCurrentUser } from '../lib/storage';

export function Layout() {
  const navigate = useNavigate();

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      navigate('/login');
    } else if (user.mustChangePassword) {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const user = getCurrentUser();
  if (!user || user.mustChangePassword) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#f8fcff]">
      <Navigation />
      <Outlet />
    </div>
  );
}

import { Link, useLocation, useNavigate } from 'react-router';
import { Home, Database, Fish, AlertTriangle, Bell, CheckCircle, Menu, LogOut, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import {
  getAssignedMunicipalityIds,
  getCurrentUser,
  loadAlerts,
  loadCages,
  loadFarms,
  logout,
} from '../lib/storage';
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import logoImage from 'figma:asset/01132dc76441486a9bb1848753657ca515e38521.png';
import {
  CALAMITY_ALERT_PARAMETER,
  parseCalamityReport,
} from '../lib/calamity';
import { getUnseenReviewNotifications } from '../lib/notifications';

export function Navigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [pendingValidationCount, setPendingValidationCount] = useState(0);
  const [pendingCalamityCount, setPendingCalamityCount] = useState(0);
  const [unseenNotificationCount, setUnseenNotificationCount] = useState(0);
  const currentUser = getCurrentUser();

  useEffect(() => {
    const updatePendingValidationCount = () => {
      setUnseenNotificationCount(
        currentUser?.role === 'encoder'
          ? getUnseenReviewNotifications(currentUser).length
          : 0,
      );

      if (currentUser?.role !== 'validator') {
        setPendingValidationCount(0);
        setPendingCalamityCount(0);
        return;
      }

      const farms = loadFarms();
      const assignedMunicipalityIds = getAssignedMunicipalityIds(
        currentUser,
        farms,
      );
      const visibleFarmIds = new Set(
        farms
          .filter((farm) =>
            assignedMunicipalityIds.includes(farm.municipalityId),
          )
          .map((farm) => farm.id),
      );
      const visibleCageIds = new Set(
        loadCages()
          .filter((cage) => visibleFarmIds.has(cage.farmId))
          .map((cage) => cage.id),
      );

      const visibleAlerts = loadAlerts().filter((alert) =>
        visibleCageIds.has(alert.cageId),
      );
      setPendingValidationCount(
        visibleAlerts.filter(
          (alert) =>
            alert.status === 'active' &&
            ['culture_unit_validation', 'restock_validation'].includes(
              alert.parameter || '',
            ),
        ).length,
      );
      setPendingCalamityCount(
        visibleAlerts.filter(
          (alert) =>
            alert.parameter === CALAMITY_ALERT_PARAMETER &&
            (parseCalamityReport(alert)?.validationStatus ?? 'pending') ===
              'pending',
        ).length,
      );
    };

    updatePendingValidationCount();
    window.addEventListener(
      'fins:alerts-changed',
      updatePendingValidationCount,
    );
    window.addEventListener(
      'fins:notifications-seen',
      updatePendingValidationCount,
    );
    return () => {
      window.removeEventListener(
        'fins:alerts-changed',
        updatePendingValidationCount,
      );
      window.removeEventListener(
        'fins:notifications-seen',
        updatePendingValidationCount,
      );
    };
  }, [currentUser?.id, location.pathname]);

  const handleLogoutClick = () => {
    setShowLogoutDialog(true);
  };

  const confirmLogout = () => {
    logout();
    setShowLogoutDialog(false);
    navigate('/login');
  };

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  const allNavItems = [
    { path: '/', label: 'Dashboard', icon: Home, roles: ['admin', 'validator'], tooltip: currentUser?.role === 'admin' ? 'Overview of all culture units, harvest stats, and owner summary' : 'Overview and export for your assigned province' },
    { path: '/validation', label: 'Validation', icon: CheckCircle, roles: ['validator'], tooltip: 'Review pending culture-unit data submissions' },
    { path: '/affected-farms', label: 'Affected Farms', icon: AlertTriangle, roles: ['admin', 'validator'], tooltip: currentUser?.role === 'admin' ? 'View approved affected farms and revenue-loss summaries' : 'Validate culture-unit calamity reports and review fish losses' },
    {
      path: currentUser?.role === 'admin' ? '/farms' : '/my-farms',
      label: 'Farms',
      icon: Database,
      roles: ['admin', 'encoder'],
      tooltip: currentUser?.role === 'admin'
        ? 'Browse and manage all registered aquaculture farms by province and municipality'
        : 'View and manage your assigned farms and culture units',
    },
    { path: '/fish-management', label: 'Fish Management', icon: Fish, roles: ['encoder'], tooltip: 'Manage fish species records, survivability rates, growth data, and price levels' },
    { path: '/user-management', label: 'User Management', icon: Users, roles: ['admin', 'validator'], tooltip: currentUser?.role === 'admin' ? 'Create and manage Validator and Encoder accounts' : 'Create and manage Encoder accounts for your municipality' },
  ];

  const navItems = allNavItems.filter((item) =>
    currentUser ? item.roles.includes(currentUser.role) : true
  );

  return (
    <nav className="relative sticky top-0 z-50 border-b border-brand-100 bg-white/90 shadow-[0_1px_18px_rgba(4,99,202,0.12)] backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link
            to={
              currentUser?.role === 'admin' || currentUser?.role === 'validator'
                ? '/'
                : '/my-farms'
            }
            className="flex items-center gap-2 text-brand-950"
          >
            <img src={logoImage} alt="FINS Logo" className="w-10 h-10 object-contain" />
            <span className="text-xl font-semibold hidden sm:block">FINS</span>
          </Link>

          <div className="ml-auto flex items-center gap-1">
            {currentUser?.role === 'encoder' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="relative"
                  >
                    <Link
                      to="/notification"
                      aria-label={`Notifications${
                        unseenNotificationCount > 0
                          ? `, ${unseenNotificationCount} unseen`
                          : ''
                      }`}
                    >
                      <Bell className="h-5 w-5" />
                      {unseenNotificationCount > 0 && (
                        <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-semibold text-white">
                          {unseenNotificationCount > 99
                            ? '99+'
                            : unseenNotificationCount}
                        </span>
                      )}
                    </Link>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Notifications</TooltipContent>
              </Tooltip>
            )}

            {/* Navigation Menu Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  aria-label={
                    mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
                  }
                  aria-expanded={mobileMenuOpen}
                >
                  {mobileMenuOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Open navigation menu</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Burger Navigation */}
        {mobileMenuOpen && (
          <div className="absolute right-4 top-[calc(100%+0.5rem)] w-[min(22rem,calc(100vw-2rem))] space-y-1 rounded-xl border border-brand-100 bg-white p-3 shadow-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
                    isActive(item.path)
                      ? 'border border-[#e2c46f]/60 bg-gradient-to-r from-brand-100 to-[#fff9e8] text-brand-800 shadow-sm'
                      : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.path === '/validation' &&
                    pendingValidationCount > 0 && (
                      <span className="ml-auto inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-xs font-semibold text-white">
                        {pendingValidationCount}
                      </span>
                    )}
                  {item.path === '/affected-farms' &&
                    pendingCalamityCount > 0 && (
                      <span className="ml-auto inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-xs font-semibold text-white">
                        {pendingCalamityCount}
                      </span>
                    )}
                </Link>
              );
            })}

            {/* User Info & Logout in Mobile */}
            <div className="border-t mt-4 pt-4 px-4">
              <div className="mb-2 text-sm">
                <p className="font-medium text-gray-900">{currentUser?.username}</p>
                <p className="text-xs text-gray-500 capitalize">{currentUser?.role}</p>
              </div>
              <Button
                variant="ghost"
                className="w-full justify-start text-gray-600 hover:bg-[#f8fcff]"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogoutClick();
                }}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Logout Confirmation Dialog */}
      <Dialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Logout</DialogTitle>
            <DialogDescription>
              Are you sure you want to log out of your account?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowLogoutDialog(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmLogout}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

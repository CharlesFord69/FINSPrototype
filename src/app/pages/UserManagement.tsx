import * as React from 'react';
import { useState, useEffect } from 'react';
import { Navigate } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Combobox, type ComboboxOption } from '../components/ui/combobox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  loadUsers,
  addUser,
  updateUser,
  deleteUser,
  loadFarms,
  loadMunicipalities,
  loadProvinces,
  getAssignedProvinceIds,
  getProvinceAssignmentToken,
  getAssignedMunicipalityIds,
  getMunicipalityAssignmentToken,
  getCurrentUser,
} from '../lib/storage';
import { User, Farm, Municipality, Province } from '../types';
import {
  UserPlus,
  Edit,
  Trash2,
  Users,
  Eye,
  EyeOff,
  KeyRound,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { hashPassword } from '../lib/crypto';

export function UserManagement() {
  const currentUser = getCurrentUser();
  const managedRole = currentUser?.role === 'admin' ? 'validator' : 'encoder';
  const [users, setUsers] = useState<User[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [userToReset, setUserToReset] = useState<User | null>(null);
  const [selectedFarmIds, setSelectedFarmIds] = useState<string[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<string>('');
  const [selectedMunicipality, setSelectedMunicipality] = useState<string>('');
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    role: managedRole as 'encoder' | 'validator',
    twoFactorEnabled: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [adminRoleView, setAdminRoleView] = useState<'validator' | 'encoder'>(
    'validator',
  );
  const [roleSearch, setRoleSearch] = useState({
    validator: '',
    encoder: '',
  });
  const [roleAssignmentFilter, setRoleAssignmentFilter] = useState({
    validator: '',
    encoder: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setUsers(loadUsers());
    setFarms(loadFarms());
    setMunicipalities(loadMunicipalities());
    setProvinces(loadProvinces());
  };

  const resetForm = (
    role: 'encoder' | 'validator' = managedRole,
  ) => {
    setFormData({
      username: '',
      password: '',
      confirmPassword: '',
      role,
      twoFactorEnabled: false,
    });
    setSelectedFarmIds([]);
    setSelectedProvince('');
    setSelectedMunicipality('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingUser(null);
  };

  const handleOpenDialog = (user?: User) => {
    if (user) {
      const canManageUser =
        currentUser?.role === 'admin'
          ? user.role !== 'admin'
          : user.role === 'encoder';
      if (!canManageUser) {
        toast.error('You do not have permission to manage this account');
        return;
      }
      setEditingUser(user);
      setFormData({
        username: user.username,
        password: '', // Don't show password for security
        confirmPassword: '',
        role: user.role === 'admin' ? managedRole : user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      });
      setSelectedFarmIds(user.assignedFarmIds);

      if (user.role === 'validator') {
        setSelectedProvince(
          getAssignedProvinceIds(user, farms, municipalities)[0] || '',
        );
        setSelectedMunicipality('');
      } else {
        const fullySelectedMunicipality = getAssignedMunicipalityIds(user, farms)[0];
        setSelectedMunicipality(fullySelectedMunicipality || '');
        setSelectedProvince(
          currentUser?.role === 'validator'
            ? getAssignedProvinceIds(currentUser, farms, municipalities)[0] || ''
            : municipalities.find((item) => item.id === fullySelectedMunicipality)
                ?.provinceId || '',
        );
      }
    } else {
      resetForm(
        currentUser?.role === 'admin' ? adminRoleView : managedRole,
      );
      if (currentUser?.role === 'validator') {
        setSelectedProvince(
          getAssignedProvinceIds(currentUser, farms, municipalities)[0] || '',
        );
        setSelectedMunicipality('');
        setSelectedFarmIds([]);
      }
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setTimeout(() => resetForm(), 200);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRole =
      currentUser?.role === 'admin' ? formData.role : 'encoder';

    if (!currentUser || !['admin', 'validator'].includes(currentUser.role)) {
      toast.error('You do not have permission to manage users');
      return;
    }

    if (
      editingUser &&
      editingUser.role !== targetRole
    ) {
      toast.error(`You can only manage ${targetRole} accounts`);
      return;
    }

    if (!formData.username) {
      toast.error('Full Name is required');
      return;
    }

    // Validate password confirmation when resetting an existing user's password.
    if (formData.password && !formData.confirmPassword) {
      toast.error('Please confirm your password');
      return;
    }

    if (formData.password && formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    // Check if username already exists (for new users or when changing username)
    const existingUser = loadUsers().find(
      (u) => u.username === formData.username && u.id !== editingUser?.id
    );
    if (existingUser) {
      toast.error('Full Name already exists');
      return;
    }

    if (targetRole === 'validator' && !selectedProvince) {
      toast.error('Please assign a province to the Validator');
      return;
    }

    if (targetRole === 'encoder' && !selectedProvince) {
      toast.error('Please assign a province to the Encoder');
      return;
    }

    if (targetRole === 'encoder' && !selectedMunicipality) {
      toast.error('Please assign a municipality to the Encoder');
      return;
    }

    const geographicAssignments =
      targetRole === 'validator'
        ? [getProvinceAssignmentToken(selectedProvince)]
        : [
            getMunicipalityAssignmentToken(selectedMunicipality),
            ...farms
              .filter((farm) => farm.municipalityId === selectedMunicipality)
              .map((farm) => farm.id),
          ];

    if (editingUser) {
      const updates: Partial<User> = {
        username: formData.username,
        role: targetRole,
        twoFactorEnabled: formData.twoFactorEnabled,
        assignedFarmIds: geographicAssignments,
      };

      if (formData.password) {
        const hashed = await hashPassword(formData.password);
        try {
          await updateUser(editingUser.id, { ...updates, password: hashed });
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Could not update user');
          return;
        }
      } else {
        try {
          await updateUser(editingUser.id, updates);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Could not update user');
          return;
        }
      }
      toast.success(`User ${formData.username} updated successfully`);
    } else {
      const hashed = await hashPassword('123');
      try {
        await addUser({
          username: formData.username,
          password: hashed,
          role: targetRole,
          assignedFarmIds: geographicAssignments,
          twoFactorEnabled: formData.twoFactorEnabled,
          mustChangePassword: true,
        });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not create user');
        return;
      }
      toast.success(
        `User ${formData.username} created with temporary password 123`,
      );
    }

    loadData();
    handleCloseDialog();
  };

  const handleDeleteClick = (user: User) => {
    const canDelete =
      currentUser?.role === 'admin'
        ? user.role !== 'admin'
        : user.role === 'encoder';
    if (!canDelete) {
      toast.error('You do not have permission to delete this account');
      return;
    }

    setUserToDelete(user);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (userToDelete) {
      const canDelete =
        currentUser?.role === 'admin'
          ? userToDelete.role !== 'admin'
          : userToDelete.role === 'encoder';
      if (!canDelete) {
        toast.error('You do not have permission to delete this account');
        setIsDeleteDialogOpen(false);
        setUserToDelete(null);
        return;
      }
      try {
        if (!(await deleteUser(userToDelete.id))) {
          toast.error('Admin accounts cannot be deleted');
          setIsDeleteDialogOpen(false);
          setUserToDelete(null);
          return;
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not delete user');
        setIsDeleteDialogOpen(false);
        setUserToDelete(null);
        return;
      }

      toast.success(`User ${userToDelete.username} deleted successfully`);
      loadData();
      setIsDeleteDialogOpen(false);
      setUserToDelete(null);
    }
  };

  const handleResetPasswordClick = (user: User) => {
    if (currentUser?.role !== 'admin' || user.role === 'admin') {
      toast.error('Only Admin can reset Validator or Encoder passwords');
      return;
    }
    setUserToReset(user);
    setIsResetDialogOpen(true);
  };

  const confirmPasswordReset = async () => {
    if (!userToReset || currentUser?.role !== 'admin') return;

    setIsResettingPassword(true);
    try {
      const defaultPassword = await hashPassword('123');
      await updateUser(userToReset.id, {
        password: defaultPassword,
        mustChangePassword: true,
      });
      toast.success(
        `${userToReset.username}'s password was reset to 123`,
      );
      loadData();
      setIsResetDialogOpen(false);
      setUserToReset(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not reset password',
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Create province options for combobox
  const provinceOptions: ComboboxOption[] = React.useMemo(() => {
    return provinces.map((province) => ({
      value: province.id,
      label: province.name,
    }));
  }, [provinces]);

  // Create municipality options based on selected province
  const municipalityOptions: ComboboxOption[] = React.useMemo(() => {
    const filteredMunicipalities = selectedProvince
      ? municipalities.filter((m) => m.provinceId === selectedProvince)
      : municipalities;

    return filteredMunicipalities.map((municipality) => {
      const province = provinces.find((p) => p.id === municipality.provinceId);
      const farmCount = farms.filter((f) => f.municipalityId === municipality.id).length;

      return {
        value: municipality.id,
        label: `${municipality.name} (${farmCount} farms)`,
        group: province?.name,
      };
    });
  }, [municipalities, provinces, selectedProvince, farms]);

  // Handle province selection
  const handleProvinceChange = (provinceIds: string[]) => {
    const provinceId = provinceIds[0] || '';
    setSelectedProvince(provinceId);

    // Clear municipality if province changes
    setSelectedMunicipality('');
    setSelectedFarmIds([]);
  };

  // Handle municipality selection
  const handleMunicipalityChange = (municipalityIds: string[]) => {
    const municipalityId = municipalityIds[0] || '';
    setSelectedMunicipality(municipalityId);

    // Update selected farms based on municipality
    if (municipalityId) {
      const farmIds = farms
        .filter((farm) => farm.municipalityId === municipalityId)
        .map((farm) => farm.id);
      setSelectedFarmIds([
        getMunicipalityAssignmentToken(municipalityId),
        ...farmIds,
      ]);
    } else {
      setSelectedFarmIds([]);
    }
  };

  if (!currentUser || currentUser.role === 'encoder') {
    return <Navigate to="/" replace />;
  }

  const assignedMunicipalityIds = getAssignedMunicipalityIds(currentUser, farms);
  const visibleUsers = users.filter((user) => {
    if (currentUser.role === 'admin') return user.role !== 'admin';
    if (user.role !== managedRole) return false;
    return getAssignedMunicipalityIds(user, farms).some((municipalityId) =>
      assignedMunicipalityIds.includes(municipalityId)
    );
  });
  const selectedRole = editingUser?.role || formData.role;
  const activeRole =
    currentUser.role === 'admin' ? adminRoleView : ('encoder' as const);
  const roleUsers = (
    currentUser.role === 'admin'
      ? visibleUsers.filter((user) => user.role === activeRole)
      : visibleUsers
  );
  const assignmentFilterOptions =
    activeRole === 'validator'
      ? provinces
          .filter((province) =>
            roleUsers.some((user) =>
              getAssignedProvinceIds(user, farms, municipalities).includes(
                province.id,
              ),
            ),
          )
          .map((province) => ({
            value: province.id,
            label: province.name,
          }))
          .sort((first, second) => first.label.localeCompare(second.label))
      : municipalities
          .filter((municipality) =>
            roleUsers.some((user) =>
              getAssignedMunicipalityIds(user, farms).includes(
                municipality.id,
              ),
            ),
          )
          .map((municipality) => {
            const province = provinces.find(
              (item) => item.id === municipality.provinceId,
            );
            return {
              value: municipality.id,
              label: `${province?.name || 'Unassigned Province'} — ${
                municipality.name
              }`,
            };
          })
          .sort((first, second) => first.label.localeCompare(second.label));
  const normalizedUserSearch = roleSearch[activeRole].trim().toLowerCase();
  const activeAssignmentFilter = roleAssignmentFilter[activeRole];
  const displayedUsers = roleUsers
    .filter((user) =>
      normalizedUserSearch
        ? user.username.toLowerCase().includes(normalizedUserSearch)
        : true,
    )
    .filter((user) => {
      if (!activeAssignmentFilter) return true;
      return activeRole === 'validator'
        ? getAssignedProvinceIds(user, farms, municipalities).includes(
            activeAssignmentFilter,
          )
        : getAssignedMunicipalityIds(user, farms).includes(
            activeAssignmentFilter,
          );
    })
    .sort((first, second) => {
    const getAssignment = (user: User) => {
      if (user.role === 'validator') {
        return (
          provinces.find((province) =>
            getAssignedProvinceIds(user, farms, municipalities).includes(
              province.id,
            ),
          )?.name || 'Unassigned'
        );
      }
      const municipality = municipalities.find((item) =>
        getAssignedMunicipalityIds(user, farms).includes(item.id),
      );
      const province = provinces.find(
        (item) => item.id === municipality?.provinceId,
      );
      return `${province?.name || 'Unassigned'} — ${
        municipality?.name || 'Unassigned'
      }`;
    };

    return (
      getAssignment(first).localeCompare(getAssignment(second)) ||
      first.username.localeCompare(second.username)
    );
    });
  const groupedUsers = displayedUsers.reduce<Record<string, User[]>>(
    (groups, user) => {
      let assignment = 'Unassigned';
      if (user.role === 'validator') {
        assignment =
          provinces.find((province) =>
            getAssignedProvinceIds(user, farms, municipalities).includes(
              province.id,
            ),
          )?.name || 'Unassigned Province';
      } else {
        const municipality = municipalities.find((item) =>
          getAssignedMunicipalityIds(user, farms).includes(item.id),
        );
        const province = provinces.find(
          (item) => item.id === municipality?.provinceId,
        );
        assignment = municipality
          ? `${province?.name || 'Unassigned Province'} — ${municipality.name}`
          : 'Unassigned Municipality';
      }
      groups[assignment] = [...(groups[assignment] || []), user];
      return groups;
    },
    {},
  );

  const renderUserCard = (user: User) => {
    const assignedProvince = provinces.find((province) =>
      getAssignedProvinceIds(user, farms, municipalities).includes(
        province.id,
      ),
    );
    const assignedMunicipality = municipalities.find((municipality) =>
      getAssignedMunicipalityIds(user, farms).includes(municipality.id),
    );

    return (
      <Card key={user.id} className="transition-shadow hover:shadow-lg">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <CardTitle className="mb-1 flex items-center gap-2">
                <Users className="h-5 w-5 text-brand-500" />
                {user.username}
              </CardTitle>
              <Badge variant="secondary">
                {user.role === 'validator' ? 'Validator' : 'Encoder'}
              </Badge>
            </div>
            <div className="flex gap-1">
              {currentUser.role === 'admin' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleResetPasswordClick(user)}
                  className="h-8 w-8 p-0"
                  title={`Reset ${user.role} password to 123`}
                >
                  <KeyRound className="h-4 w-4 text-amber-600" />
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleOpenDialog(user)}
                className="h-8 w-8 p-0"
                title={`Edit ${user.role}`}
              >
                <Edit className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDeleteClick(user)}
                className="h-8 w-8 p-0"
                disabled={
                  currentUser.role !== 'admin' && user.role !== 'encoder'
                }
                title={
                  currentUser.role === 'admin' || user.role === 'encoder'
                    ? `Delete ${user.role}`
                    : 'You do not have permission to delete this account'
                }
              >
                <Trash2
                  className={`h-4 w-4 ${
                    currentUser.role === 'admin' || user.role === 'encoder'
                      ? 'text-rose-500'
                      : 'text-gray-300'
                  }`}
                />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="text-sm">
            <p className="text-gray-600">Created</p>
            <p>{new Date(user.createdAt).toLocaleDateString('en-US')}</p>
          </div>
          {user.lastLogin && (
            <div className="text-sm">
              <p className="text-gray-600">Last Login</p>
              <p>{new Date(user.lastLogin).toLocaleDateString('en-US')}</p>
            </div>
          )}
          {user.mustChangePassword && (
            <Badge variant="outline" className="border-amber-300 text-amber-700">
              Password change required
            </Badge>
          )}
          <div className="border-t pt-2 text-sm">
            <p className="text-gray-600">
              Assigned {user.role === 'validator' ? 'Province' : 'Municipality'}
            </p>
            <p className="font-medium">
              {user.role === 'validator'
                ? assignedProvince?.name || 'Not assigned'
                : assignedMunicipality?.name || 'Not assigned'}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="bg-[#f8fcff]">
      <div className="bg-gradient-to-r from-[#2f7fd5] via-[#126ed0] to-[#0463ca] text-white border-b border-[#d7b75f]/60 [&_p]:text-white/85 [&_a]:text-white/90 py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl mb-2">User Management</h1>
              <p className="text-brand-800">
                {currentUser.role === 'admin'
                  ? 'Create and manage Validator and Encoder accounts'
                  : 'Create and manage Encoders within your assigned province'}
              </p>
            </div>
            <Button
              onClick={() => handleOpenDialog()}
              size="lg"
              className="border border-[#c6a448] bg-[#e8c66a] text-[#3f3212] shadow-sm hover:bg-[#dfb94f]"
            >
              <UserPlus className="h-5 w-5 mr-2" />
              Add {currentUser.role === 'admin' ? 'User' : 'Encoder'}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {currentUser.role === 'admin' && (
          <div className="mb-8 flex w-fit rounded-lg border bg-white p-1 shadow-sm">
            {(['validator', 'encoder'] as const).map((role) => (
              <Button
                key={role}
                type="button"
                variant={adminRoleView === role ? 'default' : 'ghost'}
                onClick={() => setAdminRoleView(role)}
                className="min-w-32 capitalize"
              >
                {role}
                <Badge
                  variant="secondary"
                  className="ml-2 bg-white/80 text-slate-700"
                >
                  {visibleUsers.filter((user) => user.role === role).length}
                </Badge>
              </Button>
            ))}
          </div>
        )}

        <div className="mb-8 grid gap-4 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_minmax(240px,360px)]">
          <div>
            <Label htmlFor="user-search">
              Search {activeRole === 'validator' ? 'Validators' : 'Encoders'}
            </Label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="user-search"
                value={roleSearch[activeRole]}
                onChange={(event) =>
                  setRoleSearch((current) => ({
                    ...current,
                    [activeRole]: event.target.value,
                  }))
                }
                placeholder={`Search ${
                  activeRole === 'validator' ? 'validator' : 'encoder'
                } names...`}
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="user-assignment-filter">
              Filter by{' '}
              {activeRole === 'validator' ? 'Province' : 'Municipality'}
            </Label>
            <Select
              value={activeAssignmentFilter || 'all'}
              onValueChange={(value) =>
                setRoleAssignmentFilter((current) => ({
                  ...current,
                  [activeRole]: value === 'all' ? '' : value,
                }))
              }
            >
              <SelectTrigger id="user-assignment-filter" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  All{' '}
                  {activeRole === 'validator'
                    ? 'Provinces'
                    : 'Municipalities'}
                </SelectItem>
                {assignmentFilterOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-8">
          {Object.entries(groupedUsers).map(([assignment, assignmentUsers]) => (
            <section key={assignment}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-lg font-semibold text-slate-800">
                  {assignment}
                </h2>
                <Badge variant="outline">{assignmentUsers.length}</Badge>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {assignmentUsers.map(renderUserCard)}
              </div>
            </section>
          ))}
        </div>

        {displayedUsers.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No {activeRole} accounts match the current search and filter.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add/Edit User Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingUser
                ? `Edit ${editingUser.role === 'validator' ? 'Validator' : 'Encoder'}`
                : `Add ${
                    currentUser.role === 'admin'
                      ? formData.role === 'validator'
                        ? 'Validator'
                        : 'Encoder'
                      : 'Encoder'
                  }`}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? 'Update user details and permissions'
                : 'Create a new user account with a temporary password. The user must replace it on first login.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="username">
                  Full Name <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div>
                <Label>User Role</Label>
                {currentUser.role === 'admin' && !editingUser ? (
                  <Select
                    value={formData.role}
                    onValueChange={(role: 'validator' | 'encoder') => {
                      setFormData({ ...formData, role });
                      setSelectedProvince('');
                      setSelectedMunicipality('');
                      setSelectedFarmIds([]);
                    }}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="validator">Validator</SelectItem>
                      <SelectItem value="encoder">Encoder</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div
                    className="mt-1 cursor-not-allowed rounded-md border bg-slate-50 px-3 py-2 text-sm font-medium capitalize opacity-50"
                    aria-disabled="true"
                  >
                    {selectedRole}
                  </div>
                )}
              </div>

              {editingUser ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="password">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Leave blank to keep current"
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-400" />
                      )}
                    </Button>
                  </div>
                </div>

                <div>
                  <Label htmlFor="confirmPassword">
                    Confirm Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="Leave blank to keep current"
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-400" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-medium text-amber-950">
                    Temporary Password: <span className="font-mono">123</span>
                  </p>
                  <p className="mt-1 text-xs text-amber-800">
                    The user must replace this password on first login.
                  </p>
                </div>
              )}

              {selectedRole === 'validator' ? (
                <div>
                  <div>
                    <Label className="mb-2 block">
                      Assigned Province
                    </Label>
                    <Combobox
                      options={provinceOptions}
                      value={selectedProvince ? [selectedProvince] : []}
                      onChange={handleProvinceChange}
                      placeholder="Select a province..."
                      searchPlaceholder="Search provinces..."
                      emptyText="No provinces found."
                      multiple={false}
                    />
                  </div>
                </div>
              ) : selectedRole === 'encoder' ? (
                <div className="space-y-4">
                  <div>
                    <Label className="mb-2 block">Assigned Province</Label>
                    {currentUser.role === 'admin' ? (
                      <Combobox
                        options={provinceOptions}
                        value={selectedProvince ? [selectedProvince] : []}
                        onChange={handleProvinceChange}
                        placeholder="Select a province..."
                        searchPlaceholder="Search provinces..."
                        emptyText="No provinces found."
                        multiple={false}
                      />
                    ) : (
                      <div
                        className="mt-1 cursor-not-allowed rounded-md border bg-slate-50 px-3 py-2 text-sm font-medium opacity-50"
                        aria-disabled="true"
                      >
                        {provinces.find(
                          (province) => province.id === selectedProvince,
                        )?.name || 'No province assigned'}
                      </div>
                    )}
                  </div>
                  <div>
                    <Label className="mb-2 block">Assigned Municipality/City</Label>
                    <Combobox
                      options={municipalityOptions}
                      value={selectedMunicipality ? [selectedMunicipality] : []}
                      onChange={handleMunicipalityChange}
                      placeholder="Select a municipality or city..."
                      searchPlaceholder="Search municipalities and cities..."
                      emptyText="No municipalities or cities found in your province."
                      multiple={false}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  Cancel
                </Button>
                <Button type="submit">
                  {`${editingUser ? 'Update' : 'Create'} User`}
                </Button>
              </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isResetDialogOpen}
        onOpenChange={(open) => {
          if (!isResettingPassword) {
            setIsResetDialogOpen(open);
            if (!open) setUserToReset(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Reset {userToReset?.username}&apos;s password to the default
              password <strong>123</strong>? They will be required to create a
              new password on their next login.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isResettingPassword}
              onClick={() => setIsResetDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={isResettingPassword}
              onClick={confirmPasswordReset}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              {isResettingPassword ? 'Resetting…' : 'Reset to 123'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete user "{userToDelete?.username}"? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

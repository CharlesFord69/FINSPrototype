import * as React from 'react';
import { useState, useEffect } from 'react';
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
import { loadUsers, addUser, updateUser, deleteUser, loadFarms, loadMunicipalities, loadProvinces } from '../lib/storage';
import { User, Farm, Municipality, Province } from '../types';
import { UserPlus, Edit, Trash2, Users, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [selectedFarmIds, setSelectedFarmIds] = useState<string[]>([]);
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedMunicipalities, setSelectedMunicipalities] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    role: 'user' as 'admin' | 'user',
    twoFactorEnabled: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setUsers(loadUsers());
    setFarms(loadFarms());
    setMunicipalities(loadMunicipalities());
    setProvinces(loadProvinces());
  };

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      confirmPassword: '',
      role: 'user',
      twoFactorEnabled: false,
    });
    setSelectedFarmIds([]);
    setSelectedProvinces([]);
    setSelectedMunicipalities([]);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingUser(null);
  };

  const handleOpenDialog = (user?: User) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        username: user.username,
        password: '', // Don't show password for security
        confirmPassword: '',
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      });
      setSelectedFarmIds(user.assignedFarmIds);

      // Determine selected municipalities and provinces based on assigned farms
      const userFarms = farms.filter((f) => user.assignedFarmIds.includes(f.id));
      const municipalityIds = [...new Set(userFarms.map((f) => f.municipalityId))];

      // Only include municipalities where ALL farms are assigned
      const fullySelectedMunicipalities = municipalityIds.filter((munId) => {
        const municipalityFarms = farms.filter((f) => f.municipalityId === munId);
        return municipalityFarms.every((f) => user.assignedFarmIds.includes(f.id));
      });
      setSelectedMunicipalities(fullySelectedMunicipalities);

      // Determine provinces from selected municipalities
      const provinceIds = [...new Set(
        municipalities
          .filter((m) => fullySelectedMunicipalities.includes(m.id))
          .map((m) => m.provinceId)
      )];
      setSelectedProvinces(provinceIds);
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setTimeout(resetForm, 200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.username) {
      toast.error('Full Name is required');
      return;
    }

    if (!editingUser && !formData.password) {
      toast.error('Password is required for new users');
      return;
    }

    if (!editingUser && !formData.confirmPassword) {
      toast.error('Please confirm your password');
      return;
    }

    // Validate password confirmation for new users or when changing password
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

    if (editingUser) {
      // Update existing user
      const updates: Partial<User> = {
        username: formData.username,
        role: formData.role,
        twoFactorEnabled: formData.twoFactorEnabled,
        assignedFarmIds: selectedFarmIds,
      };

      // Only update password if provided
      if (formData.password) {
        updates.password = formData.password;
      }

      updateUser(editingUser.id, updates);
      toast.success(`User ${formData.username} updated successfully`);
    } else {
      // Create new user
      addUser({
        username: formData.username,
        password: formData.password,
        role: formData.role,
        assignedFarmIds: selectedFarmIds,
        twoFactorEnabled: formData.twoFactorEnabled,
      });
      toast.success(`User ${formData.username} created successfully`);
    }

    loadData();
    handleCloseDialog();
  };

  const handleDeleteClick = (user: User) => {
    setUserToDelete(user);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (userToDelete) {
      deleteUser(userToDelete.id);
      toast.success(`User ${userToDelete.username} deleted successfully`);
      loadData();
      setIsDeleteDialogOpen(false);
      setUserToDelete(null);
    }
  };

  // Create province options for combobox
  const provinceOptions: ComboboxOption[] = React.useMemo(() => {
    return provinces.map((province) => ({
      value: province.id,
      label: province.name,
    }));
  }, [provinces]);

  // Create municipality options based on selected provinces
  const municipalityOptions: ComboboxOption[] = React.useMemo(() => {
    const filteredMunicipalities = selectedProvinces.length > 0
      ? municipalities.filter((m) => selectedProvinces.includes(m.provinceId))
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
  }, [municipalities, provinces, selectedProvinces, farms]);

  // Handle province selection
  const handleProvinceChange = (provinceIds: string[]) => {
    setSelectedProvinces(provinceIds);

    // Remove municipalities that are not in the selected provinces
    const validMunicipalities = selectedMunicipalities.filter((munId) => {
      const mun = municipalities.find((m) => m.id === munId);
      return mun && provinceIds.includes(mun.provinceId);
    });
    setSelectedMunicipalities(validMunicipalities);

    // Update selected farms based on valid municipalities
    updateFarmsFromMunicipalities(validMunicipalities);
  };

  // Handle municipality selection
  const handleMunicipalityChange = (municipalityIds: string[]) => {
    setSelectedMunicipalities(municipalityIds);
    updateFarmsFromMunicipalities(municipalityIds);
  };

  // Update selected farms based on municipalities
  const updateFarmsFromMunicipalities = (municipalityIds: string[]) => {
    const farmIds = farms
      .filter((farm) => municipalityIds.includes(farm.municipalityId))
      .map((farm) => farm.id);
    setSelectedFarmIds(farmIds);
  };

  return (
    <div className="bg-gray-50">
      <div className="bg-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl mb-2">User Management</h1>
              <p className="text-blue-100">Manage system users and their permissions</p>
            </div>
            <Button
              onClick={() => handleOpenDialog()}
              size="lg"
              className="bg-white text-blue-600 hover:bg-blue-50"
            >
              <UserPlus className="h-5 w-5 mr-2" />
              Add User
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {users.map((user) => {
            const assignedFarmCount = user.assignedFarmIds.length;

            return (
              <Card key={user.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2 mb-1">
                        <Users className="h-5 w-5 text-blue-500" />
                        {user.username}
                      </CardTitle>
                      <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                        {user.role === 'admin' ? 'Admin' : 'LGU Staff'}
                      </Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOpenDialog(user)}
                        className="h-8 w-8 p-0"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteClick(user)}
                        className="h-8 w-8 p-0"
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="text-sm">
                    <p className="text-gray-600">Created</p>
                    <p>{new Date(user.createdAt).toLocaleDateString()}</p>
                  </div>
                  {user.lastLogin && (
                    <div className="text-sm">
                      <p className="text-gray-600">Last Login</p>
                      <p>{new Date(user.lastLogin).toLocaleDateString()}</p>
                    </div>
                  )}
                  {user.role === 'user' && (
                    <div className="text-sm pt-2 border-t">
                      <p className="text-gray-600">Assigned Farms</p>
                      <p className="font-medium">
                        {assignedFarmCount} {assignedFarmCount === 1 ? 'farm' : 'farms'}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {users.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No users found. Click "Add User" to create the first user.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add/Edit User Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'Edit User' : 'Add New User'}</DialogTitle>
            <DialogDescription>
              {editingUser ? 'Update user details and permissions' : 'Create a new user account'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="username">
                  Full Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="password">
                    Password {!editingUser && <span className="text-red-500">*</span>}
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder={editingUser ? 'Leave blank to keep current' : 'Enter password'}
                      className="pr-10"
                      required={!editingUser}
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
                    Confirm Password {!editingUser && <span className="text-red-500">*</span>}
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder={editingUser ? 'Leave blank to keep current' : 'Confirm password'}
                      className="pr-10"
                      required={!editingUser}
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

              <div>
                <Label htmlFor="role">
                  Role <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value as 'admin' | 'user' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="user">LGU Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.role === 'user' && (
                <div className="space-y-4">
                  <div>
                    <Label className="mb-2 block">
                      Select Province(s)
                    </Label>
                    <Combobox
                      options={provinceOptions}
                      value={selectedProvinces}
                      onChange={handleProvinceChange}
                      placeholder="Select provinces..."
                      searchPlaceholder="Search provinces..."
                      emptyText="No provinces found."
                      multiple={true}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {selectedProvinces.length} province(s) selected
                    </p>
                  </div>

                  {selectedProvinces.length > 0 && (
                    <div>
                      <Label className="mb-2 block">
                        Select Municipality(ies)
                      </Label>
                      <Combobox
                        options={municipalityOptions}
                        value={selectedMunicipalities}
                        onChange={handleMunicipalityChange}
                        placeholder="Select municipalities..."
                        searchPlaceholder="Search municipalities..."
                        emptyText="No municipalities found in selected provinces."
                        multiple={true}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {selectedMunicipalities.length} municipality(ies) selected, {selectedFarmIds.length} farm(s) will be assigned
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit">{editingUser ? 'Update' : 'Create'} User</Button>
            </DialogFooter>
          </form>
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

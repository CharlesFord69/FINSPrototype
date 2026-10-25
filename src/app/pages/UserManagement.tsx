import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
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
import { UserPlus, Edit, Trash2, Users } from 'lucide-react';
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
  const [expandedProvinces, setExpandedProvinces] = useState<string[]>([]);
  const [selectedMunicipalities, setSelectedMunicipalities] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'user' as 'admin' | 'user',
    twoFactorEnabled: false,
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

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      role: 'user',
      twoFactorEnabled: false,
    });
    setSelectedFarmIds([]);
    setExpandedProvinces([]);
    setSelectedMunicipalities([]);
    setEditingUser(null);
  };

  const handleOpenDialog = (user?: User) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        username: user.username,
        password: '', // Don't show password for security
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      });
      setSelectedFarmIds(user.assignedFarmIds);

      // Determine which municipalities are fully selected
      const userFarms = farms.filter((f) => user.assignedFarmIds.includes(f.id));
      const municipalityIds = [...new Set(userFarms.map((f) => f.municipalityId))];
      const fullySelectedMunicipalities = municipalityIds.filter((munId) => {
        const municipalityFarms = farms.filter((f) => f.municipalityId === munId);
        return municipalityFarms.every((f) => user.assignedFarmIds.includes(f.id));
      });
      setSelectedMunicipalities(fullySelectedMunicipalities);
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
      toast.error('Username is required');
      return;
    }

    if (!editingUser && !formData.password) {
      toast.error('Password is required for new users');
      return;
    }

    // Check if username already exists (for new users or when changing username)
    const existingUser = loadUsers().find(
      (u) => u.username === formData.username && u.id !== editingUser?.id
    );
    if (existingUser) {
      toast.error('Username already exists');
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

  const toggleProvinceExpansion = (provinceId: string) => {
    setExpandedProvinces((prev) =>
      prev.includes(provinceId)
        ? prev.filter((id) => id !== provinceId)
        : [...prev, provinceId]
    );
  };

  const toggleMunicipalitySelection = (municipalityId: string) => {
    const isCurrentlySelected = selectedMunicipalities.includes(municipalityId);

    if (isCurrentlySelected) {
      // Deselect municipality and remove all its farms
      setSelectedMunicipalities((prev) => prev.filter((id) => id !== municipalityId));
      const farmsToRemove = farms.filter((f) => f.municipalityId === municipalityId).map((f) => f.id);
      setSelectedFarmIds((prev) => prev.filter((id) => !farmsToRemove.includes(id)));
    } else {
      // Select municipality and add all its farms
      setSelectedMunicipalities((prev) => [...prev, municipalityId]);
      const farmsToAdd = farms.filter((f) => f.municipalityId === municipalityId).map((f) => f.id);
      setSelectedFarmIds((prev) => [...new Set([...prev, ...farmsToAdd])]);
    }
  };

  const isMunicipalitySelected = (municipalityId: string) => {
    return selectedMunicipalities.includes(municipalityId);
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="username">
                    Username <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="Enter username"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="password">
                    Password {!editingUser && <span className="text-red-500">*</span>}
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUser ? 'Leave blank to keep current' : 'Enter password'}
                    required={!editingUser}
                  />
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
                <div>
                  <Label className="mb-2 block">
                    Assigned Farms (Select by Province → Municipality)
                  </Label>
                  <div className="border rounded-lg p-4 max-h-96 overflow-y-auto bg-gray-50">
                    {provinces.length > 0 ? (
                      <div className="space-y-3">
                        {provinces.map((province) => {
                          const provinceMunicipalities = municipalities.filter(
                            (m) => m.provinceId === province.id
                          );
                          const isExpanded = expandedProvinces.includes(province.id);

                          return (
                            <div key={province.id} className="border-b pb-3 last:border-b-0">
                              <Button
                                type="button"
                                variant="ghost"
                                className="w-full justify-start p-2 h-auto font-semibold hover:bg-gray-200"
                                onClick={() => toggleProvinceExpansion(province.id)}
                              >
                                <span className="mr-2">{isExpanded ? '▼' : '▶'}</span>
                                {province.name}
                              </Button>

                              {isExpanded && (
                                <div className="ml-6 mt-2 space-y-2">
                                  {provinceMunicipalities.map((municipality) => {
                                    const municipalityFarms = farms.filter(
                                      (f) => f.municipalityId === municipality.id
                                    );
                                    const isSelected = isMunicipalitySelected(municipality.id);

                                    return (
                                      <div key={municipality.id} className="space-y-1">
                                        <div className="flex items-center space-x-2">
                                          <Checkbox
                                            id={`municipality-${municipality.id}`}
                                            checked={isSelected}
                                            onCheckedChange={() =>
                                              toggleMunicipalitySelection(municipality.id)
                                            }
                                          />
                                          <Label
                                            htmlFor={`municipality-${municipality.id}`}
                                            className="cursor-pointer text-sm font-medium"
                                          >
                                            {municipality.name} ({municipalityFarms.length} farms)
                                          </Label>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No provinces available. Create farms first to assign them.
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Selected: {selectedMunicipalities.length} municipality(ies), {selectedFarmIds.length} farm(s)
                  </p>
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

import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';
import { setCurrentUser } from '../lib/storage';
import {
  authenticateUser,
  changeInitialPassword,
  initFromDB,
} from '../lib/db';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import logoImage from 'figma:asset/01132dc76441486a9bb1848753657ca515e38521.png';

const getLandingPath = (role: 'admin' | 'validator' | 'encoder') =>
  role === 'admin' || role === 'validator' ? '/' : '/my-farms';

export function Login() {
  const navigate = useNavigate();
  const [step, setStep] = useState<
    'credentials' | 'twoFactor' | 'changePassword'
  >('credentials');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [pendingUser, setPendingUser] = useState<any>(null);
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const completeLogin = async (user: any) => {
    if (user.mustChangePassword) {
      setPendingUser(user);
      setStep('changePassword');
      return;
    }

    const signedInUser = { ...user, lastLogin: new Date().toISOString() };
    setCurrentUser(signedInUser);
    try {
      await initFromDB();
    } catch (error) {
      setCurrentUser(null);
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not load FINS data after signing in',
      );
      return;
    }
    toast.success(`Welcome, ${user.username}!`);
    navigate(getLandingPath(user.role));
  };

  const handleCredentialsSubmit = async (e: FormEvent) => {
    e.preventDefault();

    setIsSigningIn(true);
    try {
      const user = await authenticateUser(username, password);
      if (!user) {
        toast.error('Invalid username or password');
        return;
      }

      if (user.twoFactorEnabled) {
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        setGeneratedCode(code);
        setPendingUser(user);
        setStep('twoFactor');
        toast.success(`2FA Code: ${code}`, {
          duration: 10000,
          description: 'In production, this would be sent to your device',
        });
      } else {
        await completeLogin(user);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not connect to FINS',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleTwoFactorSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (twoFactorCode === generatedCode) {
      setIsSigningIn(true);
      try {
        await completeLogin(pendingUser);
      } finally {
        setIsSigningIn(false);
      }
    } else {
      toast.error('Invalid 2FA code');
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingUser) {
      toast.error('Your login session has expired. Please sign in again.');
      setStep('credentials');
      return;
    }
    if (!newPassword) {
      toast.error('Enter a new password');
      return;
    }
    if (!/\d/.test(newPassword) || !/[^A-Za-z0-9\s]/.test(newPassword)) {
      toast.error(
        'Your new password must include at least one number and one special character',
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (newPassword === pendingUser.password) {
      toast.error('Your new password must be different from the temporary password');
      return;
    }

    setIsChangingPassword(true);
    try {
      await changeInitialPassword(
        pendingUser.id,
        pendingUser.password,
        newPassword,
      );
      toast.success('Password changed successfully');
      await completeLogin({
        ...pendingUser,
        password: newPassword,
        mustChangePassword: false,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not change your password',
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f8fcff] via-[#bfdbfe] to-[#0463ca] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center mb-4">
            <img src={logoImage} alt="FINS Logo" className="w-20 h-20 object-contain" />
          </div>
          <CardTitle className="text-2xl font-bold">FINS</CardTitle>
          <CardDescription>
            {step === 'credentials'
              ? 'Sign in to your account'
              : step === 'twoFactor'
                ? 'Enter your 2FA code'
                : 'Create your new password'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 'credentials' ? (
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  required
                  autoFocus
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pr-10"
                    required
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
              <Button type="submit" className="w-full" disabled={isSigningIn}>
                {isSigningIn && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {isSigningIn ? 'Signing In…' : 'Sign In'}
              </Button>
            </form>
          ) : step === 'twoFactor' ? (
            <form onSubmit={handleTwoFactorSubmit} className="space-y-4">
              <div>
                <Label htmlFor="twoFactorCode">2FA Code</Label>
                <Input
                  id="twoFactorCode"
                  type="text"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  required
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" disabled={isSigningIn}>
                {isSigningIn && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {isSigningIn ? 'Signing In…' : 'Verify'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setStep('credentials');
                  setTwoFactorCode('');
                  setPendingUser(null);
                }}
              >
                Back to Login
              </Button>
            </form>
          ) : (
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                This is your first login. Replace the temporary password
                provided by your account manager before continuing.
              </div>
              <div>
                <Label htmlFor="newPassword">New Password</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="Enter a new password"
                    className="pr-10"
                    aria-describedby="new-password-requirements"
                    required
                    autoFocus
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4 text-gray-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-gray-400" />
                    )}
                  </Button>
                </div>
                <p
                  id="new-password-requirements"
                  className="mt-1.5 text-xs text-muted-foreground"
                >
                  Must include at least one number and one special character.
                </p>
              </div>
              <div>
                <Label htmlFor="confirmNewPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmNewPassword"
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(event) =>
                      setConfirmNewPassword(event.target.value)
                    }
                    placeholder="Confirm your new password"
                    className="pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() =>
                      setShowConfirmNewPassword(!showConfirmNewPassword)
                    }
                  >
                    {showConfirmNewPassword ? (
                      <EyeOff className="h-4 w-4 text-gray-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-gray-400" />
                    )}
                  </Button>
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={isChangingPassword}
              >
                {isChangingPassword ? 'Saving Password…' : 'Set New Password'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

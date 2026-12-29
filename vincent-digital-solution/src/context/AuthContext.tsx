import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from '../firebase/config';
import {
  createUserProfileWithUniqueCode,
  subscribeToUserProfile,
  updateUserProfile,
} from '../services/referralService';
import type { UserProfile } from '../types/referral';
import {
  formatFirebaseError,
  isAdminEmail,
  isProfileComplete,
  ReferralAppError,
} from '../utils/referralUtils';

interface SignUpPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  country: string;
}

interface SaveProfilePayload {
  firstName: string;
  lastName: string;
  country: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  isAdmin: boolean;
  isVerified: boolean;
  profileComplete: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  signOutUser: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthStatus: () => Promise<boolean>;
  sendResetPassword: (email: string) => Promise<void>;
  saveProfile: (payload: SaveProfilePayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authTick, setAuthTick] = useState(0);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          await reload(firebaseUser);
          await firebaseUser.getIdToken(true);
        } catch {
          // Non-fatal token refresh error; continue with current session
        }
      }
      if (!active) return;
      setUser(auth.currentUser ?? firebaseUser);
      setAuthLoading(false);
      if (!firebaseUser) {
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    setProfileLoading(true);
    setProfileError(null);

    const unsubscribe = subscribeToUserProfile(
      user.uid,
      (nextProfile) => {
        setProfile(nextProfile);
        setProfileLoading(false);
        setProfileError(null);
      },
      (err) => {
        setProfileLoading(false);
        setProfileError(formatFirebaseError(err));
      }
    );

    return () => unsubscribe();
  }, [user?.uid, authTick]);

  const signIn = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      await reload(cred.user);
      await cred.user.getIdToken(true);
    } catch {
      // Non-fatal refresh error
    }
    setUser(auth.currentUser);
    setAuthTick((t) => t + 1);
  }, []);

  const signUp = useCallback(async (payload: SignUpPayload) => {
    const firstName = payload.firstName.trim();
    const lastName = payload.lastName.trim();
    const email = payload.email.trim();
    const country = payload.country.trim();

    if (!firstName || !lastName || !email || !country) {
      throw new ReferralAppError('Please fill out all required registration fields.');
    }

    const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
    const fullName = `${firstName} ${lastName}`.trim();

    try {
      await updateProfile(cred.user, { displayName: fullName });
    } catch {
      // Non-fatal Auth displayName update
    }

    // Reserve unique short referral code and create user profile atomically
    await createUserProfileWithUniqueCode({
      uid: cred.user.uid,
      email: cred.user.email || email,
      firstName,
      lastName,
      country,
    });

    // Send verification email so user can verify their identity
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // User can resend verification email from the dashboard banner
    }

    setUser(auth.currentUser);
    setAuthTick((t) => t + 1);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setProfileError(null);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new ReferralAppError('Please sign in first.');
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setUser(auth.currentUser);
    setAuthTick((t) => t + 1);
    return verified;
  }, []);

  const sendResetPassword = useCallback(async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) {
      throw new ReferralAppError('Please enter your email address first.');
    }
    await sendPasswordResetEmail(auth, trimmed);
  }, []);

  const saveProfile = useCallback(
    async (payload: SaveProfilePayload) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new ReferralAppError('Please sign in to save your profile.');
      }

      // Refresh auth token before updating to avoid stale email_verified claims
      await reload(currentUser);
      await currentUser.getIdToken(true);
      setUser(auth.currentUser);

      if (profile) {
        if (!currentUser.emailVerified) {
          throw new ReferralAppError(
            'Please verify your email address before updating your profile. Check your inbox or click "Resend Verification Email", then refresh your status.'
          );
        }
        await updateUserProfile({
          uid: currentUser.uid,
          firstName: payload.firstName,
          lastName: payload.lastName,
          country: payload.country,
        });
      } else {
        await createUserProfileWithUniqueCode({
          uid: currentUser.uid,
          email: currentUser.email || '',
          firstName: payload.firstName,
          lastName: payload.lastName,
          country: payload.country,
        });
      }
      setAuthTick((t) => t + 1);
    },
    [profile]
  );

  const isVerified = Boolean(user?.emailVerified);
  const isAdmin = Boolean(user && isVerified && isAdminEmail(user.email));
  const profileComplete = isProfileComplete(profile);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authLoading,
      profileLoading,
      profileError,
      isAdmin,
      isVerified,
      profileComplete,
      signIn,
      signUp,
      signOutUser,
      resendVerificationEmail,
      refreshAuthStatus,
      sendResetPassword,
      saveProfile,
    }),
    [
      user,
      profile,
      authLoading,
      profileLoading,
      profileError,
      isAdmin,
      isVerified,
      profileComplete,
      signIn,
      signUp,
      signOutUser,
      resendVerificationEmail,
      refreshAuthStatus,
      sendResetPassword,
      saveProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter, useSegments } from 'expo-router';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  linkWithPhoneNumber,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { auth } from '../config/firebase';

interface AuthContextType {
  user: User | null;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithPhone: (phoneNumber: string, appVerifier: any) => Promise<ConfirmationResult>;
  linkEmail: (email: string, password: string) => Promise<void>;
  linkPhone: (phoneNumber: string, appVerifier: any) => Promise<ConfirmationResult>;
  logout: () => Promise<void>;
  loading: boolean;
  isAppLocked: boolean;
  setIsAppLocked: (locked: boolean) => void;
  authenticate: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const appState = useRef(AppState.currentState);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // App Lock Logic
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App has come to the foreground
        await checkAppLock();
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [user]);

  const checkAppLock = async () => {
    if (!user) return;

    try {
      const enabled = await AsyncStorage.getItem('appLockEnabled');
      if (enabled === 'true') {
        setIsAppLocked(true);
        const success = await authenticate();
        if (success) {
          setIsAppLocked(false);
        }
      }
    } catch (error) {
      console.error('Error checking app lock:', error);
    }
  };

  const authenticate = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) return true;

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) return true;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Find-It',
        fallbackLabel: 'Use Passcode',
      });

      return result.success;
    } catch (error) {
      console.error('Authentication error:', error);
      return false;
    }
  };

  useEffect(() => {
    if (loading) return;

    const inAuthScreens = segments[0] === 'signin' || segments[0] === 'signup' || segments[0] === 'splash';

    if (user && inAuthScreens) {
      // User is signed in and on auth screen, redirect to home
      // router.replace('/home');
    } else if (!user && segments[0] !== 'splash' && segments[0] !== 'signin' && segments[0] !== 'signup' && segments[0] !== undefined) {
      // User is not signed in and trying to access protected route
      router.replace('/splash');
    }
  }, [user, segments, loading]);

  const signUp = async (email: string, password: string, name: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: name });
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const signInWithGoogle = async () => {
    Alert.alert(
      'Google Sign-In Required Native Build',
      'Google Sign-In cannot run in Expo Go. Please run a development build (npx expo run:ios or npx expo run:android) to test this feature.'
    );
  };

  const signInWithPhone = async (phoneNumber: string, appVerifier: any) => {
    try {
      return await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const linkEmail = async (email: string, password: string) => {
    if (!auth.currentUser) throw new Error('No user logged in');
    try {
      const credential = EmailAuthProvider.credential(email, password);
      await linkWithCredential(auth.currentUser, credential);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const linkPhone = async (phoneNumber: string, appVerifier: any) => {
    if (!auth.currentUser) throw new Error('No user logged in');
    try {
      return await linkWithPhoneNumber(auth.currentUser, phoneNumber, appVerifier);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      signUp,
      signIn,
      signInWithGoogle,
      signInWithPhone,
      linkEmail,
      linkPhone,
      logout,
      loading,
      isAppLocked,
      setIsAppLocked,
      authenticate
    }}>
      {children}
    </AuthContext.Provider>
  );
}
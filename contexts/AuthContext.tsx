// contexts/AuthContext.tsx
import { useRouter, useSegments } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import { createContext, useContext, useEffect, useState } from 'react';
import { auth } from '../config/firebase';

interface AuthContextType {
  user: User | null;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (loading) return;

    const inAuthScreens = segments[0] === 'signin' || segments[0] === 'signup' || segments[0] === 'splash';

    if (user && inAuthScreens) {
      // User is signed in and on auth screen, redirect to home
      // For now, we'll just let them stay where they are
      // Later when you create a home screen, uncomment this:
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
    // Google Sign In implementation for React Native requires additional setup
    // You'll need to install @react-native-google-signin/google-signin
    throw new Error('Google Sign In not implemented yet. Please use email/password for now.');
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  return (
    <AuthContext.Provider value={{ user, signUp, signIn, signInWithGoogle, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
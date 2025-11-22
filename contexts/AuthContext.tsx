// contexts/AuthContext.tsx
import { useRouter, useSegments } from 'expo-router';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { auth } from '../config/firebase';

interface AuthContextType {
  user: User | null;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithPhone: (phoneNumber: string, appVerifier: any) => Promise<ConfirmationResult>;
  logout: () => Promise<void>;
  loading: boolean;
}

// Configure Google Sign-In
// GoogleSignin.configure({
//   webClientId: '1098464139513-kofnc0j5g6lo9urett2r7lka9ckn1fuk.apps.googleusercontent.com', // Get this from Firebase Console -> Authentication -> Sign-in method -> Google
// });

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
    Alert.alert(
      'Google Sign-In Required Native Build',
      'Google Sign-In cannot run in Expo Go. Please run a development build (npx expo run:ios or npx expo run:android) to test this feature.\n\nUncomment the GoogleSignin code in AuthContext.tsx when running natively.'
    );
    /* 
    // UNCOMMENT THIS BLOCK WHEN RUNNING NATIVELY
    try {
      // Check if your device supports Google Play
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      
      // Get the users ID token
      const signInResult = await GoogleSignin.signIn();
      
      // Try the new style of getting the idToken (if available in the result object directly)
      // or fall back to the old way if needed, but usually signIn() returns the user object which contains idToken
      let idToken = signInResult.data?.idToken;
      
      if (!idToken) {
        throw new Error('No ID token found');
      }
  
      // Create a Google credential with the token
      const googleCredential = GoogleAuthProvider.credential(idToken);
  
      // Sign-in the user with the credential
      await signInWithCredential(auth, googleCredential);
    } catch (error: any) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        // user cancelled the login flow
        console.log('User cancelled the login flow');
      } else if (error.code === statusCodes.IN_PROGRESS) {
        // operation (e.g. sign in) is in progress already
        console.log('Sign in is in progress already');
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        // play services not available or outdated
        Alert.alert('Error', 'Google Play Services not available or outdated');
      } else {
        // some other error happened
        console.error(error);
        throw new Error(error.message);
      }
    }
    */
  };

  const signInWithPhone = async (phoneNumber: string, appVerifier: any) => {
    try {
      return await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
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
    <AuthContext.Provider value={{ user, signUp, signIn, signInWithGoogle, signInWithPhone, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
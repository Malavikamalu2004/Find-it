// config/firebase.ts
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
// @ts-ignore
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDUIstHVgIDB-3dhdNZ_kAOSUNWYMP87cU",
  authDomain: "find-it-2fddf.firebaseapp.com",
  projectId: "find-it-2fddf",
  storageBucket: "find-it-2fddf.firebasestorage.app",
  messagingSenderId: "1098464139513",
  appId: "1:1098464139513:web:845f0101137bdef4a9ea28",
  measurementId: "G-49SL3LWQSC"
};

// Initialize Firebase - check if already initialized to prevent errors during hot reloads
const isFirstInit = getApps().length === 0;
let app;
if (isFirstInit) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

// Initialize Auth with persistence - use initializeAuth only on first initialization
let auth: any;
if (isFirstInit) {
  // First time initialization - use initializeAuth with persistence
  auth = initializeAuth(app, {
    // @ts-ignore
    persistence: getReactNativePersistence(ReactNativeAsyncStorage)
  });
} else {
  // Already initialized - just get the existing auth instance
  auth = getAuth(app);
}

// Initialize Firestore
const db = getFirestore(app);

export { app, auth, db, firebaseConfig };

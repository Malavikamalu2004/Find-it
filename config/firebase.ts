// config/firebase.ts
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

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

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with persistence
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
// @ts-ignore
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';

const auth = initializeAuth(app, {
  // @ts-ignore
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});

// Initialize Firestore
const db = getFirestore(app);

export { app, auth, db, firebaseConfig };

import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const FIREBASE_PROJECT_ID = 'vincentwebagency-cfae8';
export const ADMIN_EMAIL = 'madjyboy25@gmail.com';
export const CLIENT_DISCOUNT_RATE = 0.05;
export const COMMISSION_RATE = 0.1;

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAHQ8qdxL6pSlIr3onDCWgSyChBnwqv-6Q',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'vincentwebagency-cfae8.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'vincentwebagency-cfae8.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '369338584173',
  appId: env.VITE_FIREBASE_APP_ID || '1:369338584173:web:ec089ed06b2d03a7624364',
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || 'G-SZMEWKEPJY',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

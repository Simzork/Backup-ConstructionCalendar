
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getDatabase, type Database } from "firebase/database";

let app: FirebaseApp | undefined;
let database: Database | undefined;

// This function initializes Firebase on-demand and is safe to call multiple times.
function initializeFirebase() {
  // If already initialized, do nothing.
  if (database) {
    return;
  }
  
  const databaseURL = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;

  // Pre-emptively check for the databaseURL.
  if (!databaseURL) {
    throw new Error(
      "Firebase `databaseURL` is missing. Please add `NEXT_PUBLIC_FIREBASE_DATABASE_URL` to your .env file and restart the development server."
    );
  }
  
  // Your web app's Firebase configuration
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    databaseURL: databaseURL,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  };
  
  // Initialize Firebase
  const currentApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
  app = currentApp;
  database = getDatabase(currentApp);
}

/**
 * Gets the Firebase App instance, initializing it if necessary.
 * @throws {Error} If Firebase configuration is missing.
 * @returns {FirebaseApp} The Firebase App instance.
 */
export function getAppInstance(): FirebaseApp {
    initializeFirebase();
    // The initializeFirebase function ensures 'app' is defined if no error is thrown.
    return app!;
}

/**
 * Gets the Firebase Realtime Database instance, initializing it if necessary.
 * @throws {Error} If Firebase configuration is missing.
 * @returns {Database} The Firebase Realtime Database instance.
 */
export function getDatabaseInstance(): Database {
    initializeFirebase();
    // The initializeFirebase function ensures 'database' is defined if no error is thrown.
    return database!;
}

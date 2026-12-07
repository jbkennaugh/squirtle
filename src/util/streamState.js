// Relays live set state from the reporting device to the stream overlay
// through Firebase Realtime Database. If the REACT_APP_FIREBASE_* variables
// aren't set, publishing is skipped and the rest of the app works as before.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously } from "firebase/auth";
import {
  connectDatabaseEmulator,
  getDatabase,
  onValue,
  ref,
  serverTimestamp,
  set,
} from "firebase/database";

const STREAM_PATH = "stream/current";

const config = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.REACT_APP_FIREBASE_DATABASE_URL,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

export const isStreamStateConfigured = Boolean(
  config.apiKey && config.databaseURL && config.projectId
);

let firebase = null;

function getFirebase() {
  if (!isStreamStateConfigured) return null;
  if (!firebase) {
    const app = initializeApp(config);
    const auth = getAuth(app);
    const db = getDatabase(app);
    if (process.env.REACT_APP_FIREBASE_USE_EMULATOR === "true") {
      const host = process.env.REACT_APP_FIREBASE_EMULATOR_HOST || "127.0.0.1";
      connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
      connectDatabaseEmulator(db, host, 9000);
    }
    firebase = { auth, db, signIn: null };
  }
  return firebase;
}

function ensureSignedIn(fb) {
  if (!fb.signIn) {
    fb.signIn = signInAnonymously(fb.auth).catch((err) => {
      fb.signIn = null; // let the next publish retry
      throw err;
    });
  }
  return fb.signIn;
}

export async function publishStreamState(snapshot) {
  const fb = getFirebase();
  if (!fb) return;
  try {
    await ensureSignedIn(fb);
    // JSON round-trip strips undefined values, which Firebase rejects.
    const data = JSON.parse(JSON.stringify(snapshot));
    await set(ref(fb.db, STREAM_PATH), { ...data, updatedAt: serverTimestamp() });
  } catch (err) {
    console.warn("Couldn't update the stream overlay:", err);
  }
}

// Calls `callback` with the latest snapshot (or null) whenever it changes.
// Returns an unsubscribe function.
export function subscribeToStreamState(callback) {
  const fb = getFirebase();
  if (!fb) return () => {};
  return onValue(
    ref(fb.db, STREAM_PATH),
    (snap) => callback(snap.val()),
    (err) => console.warn("Couldn't read stream overlay data:", err)
  );
}

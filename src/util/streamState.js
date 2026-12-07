// Relays live set state from the reporting device to the stream overlay
// through Firebase Realtime Database. If the REACT_APP_FIREBASE_* variables
// aren't set, publishing is skipped and the rest of the app works as before.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, signOut } from "firebase/auth";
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
    firebase = { auth, db };
  }
  return firebase;
}

let signingIn = null;

// A saved login can stop working (its account removed, or the local emulator
// restarted). Firebase keeps retrying it, which leaves database reads and
// writes stuck waiting for a token, so sign it out. Resolves whether a
// working login is left.
export async function keepOnlyWorkingLogin(auth) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return false;
  try {
    await user.getIdToken();
    return true;
  } catch (err) {
    console.warn("Saved overlay login stopped working, signing it out:", err?.code || err);
    await signOut(auth);
    return false;
  }
}

// Makes sure there's a working Firebase login before writing. (Signing in
// with a dead login saved would just hand back the dead one.)
export async function ensureSignedIn(auth) {
  if (await keepOnlyWorkingLogin(auth)) return;
  if (!signingIn) {
    signingIn = signInAnonymously(auth).finally(() => {
      signingIn = null;
    });
  }
  await signingIn;
}

export async function publishStreamState(snapshot) {
  const fb = getFirebase();
  if (!fb) return;
  try {
    await ensureSignedIn(fb.auth);
    // JSON round-trip strips undefined values, which Firebase rejects.
    const data = JSON.parse(JSON.stringify(snapshot));
    await set(ref(fb.db, STREAM_PATH), { ...data, updatedAt: serverTimestamp() });
  } catch (err) {
    console.warn("Couldn't update the stream overlay:", err);
  }
}

// Calls `callback` with the latest snapshot (or null) whenever it changes.
// Returns an unsubscribe function. Reading needs no login, but a dead saved
// one would still stall the connection, so it's dropped first.
export function subscribeToStreamState(callback) {
  const fb = getFirebase();
  if (!fb) return () => {};
  let stopped = false;
  let unsubscribe = null;
  keepOnlyWorkingLogin(fb.auth)
    .catch(() => {})
    .finally(() => {
      if (stopped) return;
      unsubscribe = onValue(
        ref(fb.db, STREAM_PATH),
        (snap) => callback(snap.val()),
        (err) => console.warn("Couldn't read stream overlay data:", err)
      );
    });
  return () => {
    stopped = true;
    if (unsubscribe) unsubscribe();
  };
}

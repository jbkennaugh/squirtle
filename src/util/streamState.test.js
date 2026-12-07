import { signInAnonymously, signOut } from "firebase/auth";
import { ensureSignedIn, keepOnlyWorkingLogin } from "./streamState";

jest.mock("firebase/auth", () => ({
  connectAuthEmulator: jest.fn(),
  getAuth: jest.fn(),
  signInAnonymously: jest.fn(),
  signOut: jest.fn(),
}));

const authWith = (currentUser) => ({ authStateReady: () => Promise.resolve(), currentUser });

// Create React App resets mocks before each test, so set them up here.
beforeEach(() => {
  signInAnonymously.mockResolvedValue(undefined);
  signOut.mockResolvedValue(undefined);
});

test("keeps a saved login that still works", async () => {
  await ensureSignedIn(authWith({ getIdToken: () => Promise.resolve("token") }));
  expect(signOut).not.toHaveBeenCalled();
  expect(signInAnonymously).not.toHaveBeenCalled();
});

test("replaces a saved login that can't get a token any more", async () => {
  const auth = authWith({ getIdToken: () => Promise.reject({ code: "auth/user-token-expired" }) });
  await ensureSignedIn(auth);
  expect(signOut).toHaveBeenCalledWith(auth);
  expect(signInAnonymously).toHaveBeenCalledWith(auth);
});

test("signs in when there's no saved login, once for overlapping calls", async () => {
  const auth = authWith(null);
  await Promise.all([ensureSignedIn(auth), ensureSignedIn(auth)]);
  expect(signInAnonymously).toHaveBeenCalledTimes(1);
});

test("the overlay drops a dead saved login without signing in again", async () => {
  const auth = authWith({ getIdToken: () => Promise.reject({ code: "auth/invalid-refresh-token" }) });
  expect(await keepOnlyWorkingLogin(auth)).toBe(false);
  expect(signOut).toHaveBeenCalledWith(auth);
  expect(signInAnonymously).not.toHaveBeenCalled();
});

import Cookies from "js-cookie";

// The server side of this is api/index.js: it does the token exchange and
// refresh with the client secret and keeps the refresh token in an HttpOnly
// cookie. The page only ever sees the access token and when it expires.

const SCOPES = "user.identity tournament.manager tournament.reporter";
// Refresh this long before the access token (7 days) actually runs out.
const REFRESH_EARLY_MS = 60 * 60 * 1000;

const randomState = () => {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

// Sends the user to start.gg to log in.
export function redirectToLogin() {
  // start.gg passes this back; the server checks it matches before logging in.
  const state = randomState();
  Cookies.set("oauth_state", state, { sameSite: "lax", expires: 1 / 144 }); // 10 minutes
  const params = {
    response_type: "code",
    client_id: process.env.REACT_APP_CLIENT_ID,
    scope: SCOPES,
    redirect_uri: `${process.env.REACT_APP_BASE_URL}/login_redirect`,
    state,
  };
  // start.gg wants spaces in the scope as %20, which URLSearchParams wouldn't do.
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  window.location.href = `https://start.gg/oauth/authorize?${query}`;
}

function needsRefresh() {
  if (!Cookies.get("access_token")) return true;
  // Logins from before this change have no expiry cookie: use them until
  // start.gg says they've expired.
  const expiresAt = Number(Cookies.get("token_expires_at"));
  return Boolean(expiresAt) && expiresAt - Date.now() < REFRESH_EARLY_MS;
}

let refreshing = null;

// Asks the server for a new access token using the saved refresh token (it
// updates the cookies). Resolves true if that worked.
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = fetch("/refresh_token", { method: "POST", credentials: "same-origin" })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// Refreshes the login if it's missing or about to run out. Resolves false if
// there's no usable login, meaning the user has to log in again.
export async function ensureFreshLogin() {
  return needsRefresh() ? refreshAccessToken() : true;
}

// True means the user needs to log in (kept for existing callers).
export async function isTokenExpired() {
  return !(await ensureFreshLogin());
}

export async function logOut() {
  // The server clears the HttpOnly refresh token, which page scripts can't.
  await fetch("/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
  Object.keys(Cookies.get()).forEach((name) => Cookies.remove(name));
}

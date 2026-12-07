// start.gg OAuth, done on the server so the client secret never reaches the
// browser. vercel.json routes these paths here:
//   GET  /login_redirect  start.gg sends the user back here with a login code
//   POST /refresh_token   swaps the saved refresh token for a new access token
//   POST /logout          forgets the saved login
const express = require("express");
const axios = require("axios");
const app = express();

const SCOPES = "user.identity tournament.manager tournament.reporter";
// Server-only. Create React App puts every REACT_APP_* setting into the
// page's JavaScript, so the secret belongs in STARTGG_CLIENT_SECRET; the old
// name still works until it's renamed in Vercel.
const CLIENT_SECRET = process.env.STARTGG_CLIENT_SECRET || process.env.REACT_APP_CLIENT_SECRET;
const CLIENT_ID = process.env.REACT_APP_CLIENT_ID;
const BASE_URL = process.env.REACT_APP_BASE_URL;
const REDIRECT_URI = `${BASE_URL}/login_redirect`;

const DAY_SECONDS = 24 * 60 * 60;
// start.gg doesn't say how long refresh tokens last. Keep ours for 90 days
// (renewed on every refresh) and fall back to logging in if start.gg refuses it.
const REFRESH_COOKIE_SECONDS = 90 * DAY_SECONDS;

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const i = part.indexOf("=");
        return [part.slice(0, i), decodeURIComponent(part.slice(i + 1))];
      })
  );
}

const isHttps = (req) => (req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";

function cookie(req, name, value, { maxAge, httpOnly = false }) {
  return [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "SameSite=Lax",
    httpOnly && "HttpOnly",
    isHttps(req) && "Secure",
  ]
    .filter(Boolean)
    .join("; ");
}

// The page reads access_token (it calls start.gg directly) and
// token_expires_at. The refresh token is HttpOnly, so page scripts can't read
// it; only this server ever sees it.
function tokenCookies(req, tokens, previousRefreshToken) {
  const expiresIn = Number(tokens.expires_in) || 7 * DAY_SECONDS;
  // start.gg doesn't document whether a refresh issues a new refresh token.
  const refreshToken = tokens.refresh_token || previousRefreshToken;
  const cookies = [
    cookie(req, "access_token", tokens.access_token, { maxAge: expiresIn }),
    cookie(req, "token_expires_at", String(Date.now() + expiresIn * 1000), { maxAge: expiresIn }),
  ];
  if (refreshToken) {
    cookies.push(cookie(req, "refresh_token", refreshToken, { maxAge: REFRESH_COOKIE_SECONDS, httpOnly: true }));
  }
  return cookies;
}

const clearedCookies = (req) =>
  ["access_token", "token_expires_at", "refresh_token", "oauth_state"].map((name) =>
    cookie(req, name, "", { maxAge: 0, httpOnly: name === "refresh_token" })
  );

const loginError = (res, message) => res.redirect(`${BASE_URL}/login?error=${encodeURIComponent(message)}`);

// Logs start.gg's error without the request body (which holds secrets).
const logStartggError = (what, err) =>
  console.error(`${what} failed:`, err.response?.status ?? "", err.response?.data?.error || err.message);

const postToStartgg = (path, body) =>
  axios.post(`https://api.start.gg/oauth/${path}`, body, { headers: { "Content-Type": "application/json" } });

app.use(express.json());

app.get("/login_redirect", async (req, res) => {
  const { code, state } = req.query;
  if (!code) return loginError(res, "start.gg didn't send a login code. Please try again.");
  // Must match the value the login button saved, so a login link made by
  // someone else can't log this device into their account.
  if (!state || state !== parseCookies(req.headers.cookie).oauth_state) {
    return loginError(res, "That login link has expired. Please try again.");
  }
  try {
    const { data } = await postToStartgg("access_token", {
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code,
      scope: SCOPES,
      redirect_uri: REDIRECT_URI,
    });
    res.setHeader("Set-Cookie", [
      ...tokenCookies(req, data),
      cookie(req, "oauth_state", "", { maxAge: 0 }),
    ]);
    // Tokens go in cookies, not the address bar, so they don't end up in
    // browser history.
    res.redirect(`${BASE_URL}/login`);
  } catch (err) {
    logStartggError("start.gg token exchange", err);
    loginError(res, "Couldn't finish logging in with start.gg. Please try again.");
  }
});

app.post("/refresh_token", async (req, res) => {
  const refreshToken = parseCookies(req.headers.cookie).refresh_token;
  if (!refreshToken) return res.status(401).json({ error: "No saved login" });
  try {
    const { data } = await postToStartgg("refresh", {
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      scope: SCOPES,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
    });
    if (!data?.access_token) throw new Error("No access token in start.gg's reply");
    res.setHeader("Set-Cookie", tokenCookies(req, data, refreshToken));
    res.json({ ok: true });
  } catch (err) {
    logStartggError("start.gg token refresh", err);
    // Only forget the login if start.gg actually rejected it, not if it was
    // just unreachable.
    const rejected = err.response && err.response.status >= 400 && err.response.status < 500;
    if (rejected) res.setHeader("Set-Cookie", clearedCookies(req));
    res.status(401).json({ error: "Couldn't refresh the start.gg login" });
  }
});

app.post("/logout", (req, res) => {
  res.setHeader("Set-Cookie", clearedCookies(req));
  res.status(204).end();
});

module.exports = app;

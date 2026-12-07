import Cookies from "js-cookie";
import { isTokenExpired, logOut } from "./authentication";

afterEach(() => {
  Object.keys(Cookies.get()).forEach((name) => Cookies.remove(name));
});

test("a valid login doesn't need logging in again", async () => {
  Cookies.set("access_token", "token");
  Cookies.set("token_expires_at", String(Date.now() + 24 * 60 * 60 * 1000));
  global.fetch = jest.fn();
  expect(await isTokenExpired()).toBe(false);
  expect(global.fetch).not.toHaveBeenCalled();
});

test("a missing access token is refreshed instead of logging in again", async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  expect(await isTokenExpired()).toBe(false);
  expect(global.fetch).toHaveBeenCalledWith("/refresh_token", expect.objectContaining({ method: "POST" }));
});

test("needs logging in when the refresh is refused", async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  expect(await isTokenExpired()).toBe(true);
});

test("overlapping checks share one refresh", async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  await Promise.all([isTokenExpired(), isTokenExpired(), isTokenExpired()]);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test("logging out tells the server and clears the page's cookies", async () => {
  Cookies.set("access_token", "token");
  Cookies.set("user_id", "42");
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  await logOut();
  expect(global.fetch).toHaveBeenCalledWith("/logout", expect.objectContaining({ method: "POST" }));
  expect(Cookies.get()).toEqual({});
});

import Cookies from "js-cookie";
import { getTournamentsWithAdmin, isTournamentStaff, markSetInProgress } from "./queries";

const respond = (data) => Promise.resolve({ json: () => Promise.resolve(data) });
const tournaments = (...nodes) => ({ data: { user: { tournaments: { nodes } } } });
const tournament = (id, ...eventIds) => ({
  id,
  name: `Tournament ${id}`,
  slug: `tournament/${id}`,
  events: eventIds.map((eventId) => ({
    id: eventId,
    name: `Event ${eventId}`,
    slug: `tournament/${id}/event/${eventId}`,
  })),
});

// start.gg replies per role: admin of t1, organiser of t1 and t2.
const byRole = {
  admin: tournaments(tournament("t1", "e1", "e2")),
  organizing: tournaments(tournament("t1", "e1"), tournament("t2", "e3")),
};

beforeEach(() => {
  Cookies.set("user_id", "42");
  global.fetch = jest.fn((url, options) => respond(byRole[JSON.parse(options.body).variables.role]));
});

afterEach(() => {
  Object.keys(Cookies.get()).forEach((name) => Cookies.remove(name));
});

test("lists each event once when the user is both admin and organiser", async () => {
  const result = await getTournamentsWithAdmin();
  expect(result.map((entry) => entry.event.id)).toEqual(["e1", "e2", "e3"]);
  expect(result[2]).toEqual({
    id: "t2",
    name: "Tournament t2",
    slug: "tournament/t2",
    event: { id: "e3", name: "Event e3", slug: "tournament/t2/event/e3" },
  });
});

test("sends the token that's in the cookie at request time, not at page load", async () => {
  Cookies.set("access_token", "set-after-login");
  await getTournamentsWithAdmin();
  const sentHeaders = global.fetch.mock.calls.map(([, options]) => options.headers.Authorization);
  expect(sentHeaders).toEqual(["Bearer set-after-login", "Bearer set-after-login"]);
});

test("rejects instead of hanging when start.gg refuses the request", async () => {
  global.fetch = jest.fn(() => respond({ success: false, message: "Invalid authentication token" }));
  await expect(getTournamentsWithAdmin()).rejects.toThrow("Invalid authentication token");
});

describe("markSetInProgress", () => {
  test("ok when start.gg starts the set", async () => {
    global.fetch = jest.fn(() => respond({ data: { markSetInProgress: { id: 123 } } }));
    expect(await markSetInProgress(123)).toEqual({ ok: true });
  });

  test("permission refusals get the no-access message", async () => {
    for (const reason of ["Unauthorized", "You do not have permission to edit this set", "Access denied"]) {
      global.fetch = jest.fn(() => respond({ data: { markSetInProgress: null }, errors: [{ message: reason }] }));
      expect(await markSetInProgress(123)).toEqual({
        ok: false,
        message: "You don't have admin access to this tournament",
      });
    }
  });

  test("other refusals pass start.gg's reason on", async () => {
    global.fetch = jest.fn(() => respond({ success: false, message: "Token has expired." }));
    expect(await markSetInProgress(123)).toEqual({
      ok: false,
      message: "start.gg wouldn't start this set: Token has expired.",
    });
  });

  test("no connection is a refusal too", async () => {
    global.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    expect((await markSetInProgress(123)).ok).toBe(false);
  });
});

describe("isTournamentStaff", () => {
  // Pages of tournament ids per view, as start.gg would return them.
  const views = { admin: [["t1", "t2"], ["t3"]], organizing: [["t9"]] };
  beforeEach(() => {
    global.fetch = jest.fn((url, options) => {
      const { role, page } = JSON.parse(options.body).variables;
      const pages = views[role];
      return respond({
        data: { user: { tournaments: { pageInfo: { totalPages: pages.length }, nodes: pages[page - 1].map((id) => ({ id })) } } },
      });
    });
  });

  test("finds tournaments on any page of the admin view", async () => {
    expect(await isTournamentStaff("t3")).toBe(true);
  });

  test("also checks the organizing view", async () => {
    expect(await isTournamentStaff("t9")).toBe(true);
  });

  test("false for tournaments the user isn't staff on", async () => {
    expect(await isTournamentStaff("genesis")).toBe(false);
    expect(global.fetch).toHaveBeenCalledTimes(3); // admin pages 1-2, organizing page 1
  });
});

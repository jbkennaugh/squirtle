import Cookies from "js-cookie";
import { getEvent, getTournamentsWithAdmin } from "./queries";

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

describe("getEvent admin check", () => {
  const eventWithAdmins = (admins) => ({
    data: { event: { id: "e1", name: "Ultimate", tournament: { id: "t1", name: "T1", slug: "tournament/t1", admins } } },
  });

  test("is admin when start.gg returns the tournament's admin list", async () => {
    global.fetch = jest.fn(() => respond(eventWithAdmins([{ id: 1 }, { id: 2 }])));
    expect((await getEvent("tournament/t1/event/ultimate")).tournament.isAdmin).toBe(true);
  });

  test("isn't admin when the admin list is hidden (null)", async () => {
    global.fetch = jest.fn(() => respond(eventWithAdmins(null)));
    expect((await getEvent("tournament/t1/event/ultimate")).tournament.isAdmin).toBe(false);
  });
});

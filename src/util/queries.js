import Cookies from "js-cookie";
import queries from "../data/all-queries.json";
import { ensureFreshLogin, refreshAccessToken } from "./authentication";
import { DEMO_SET_ID } from "../data/demoSet";

const isTestMode = process.env.REACT_APP_TEST_MODE;
const url = "https://api.start.gg/gql/alpha";

// Read the token on every request. The login page sets the cookie after this
// module has loaded, so a copy taken at load time would be missing.
const authHeaders = () => ({
  "content-type": "application/json",
  Accept: "application/json",
  Authorization: "Bearer " + Cookies.get("access_token"),
});

// Every start.gg request goes through here. It refreshes the login first if
// it's about to run out, and once more if start.gg says the token's expired.
async function startggFetch(url, init) {
  await ensureFreshLogin();
  const send = () => fetch(url, { ...init, headers: authHeaders() });
  const response = await send();
  if (response.status === 401 && (await refreshAccessToken())) return send();
  return response;
}

//--------------------------------------------------- QUERIES ----------------------------------------------------------------
export async function getCurrentUser() {
  return await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.currentUser,
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      let user = data.data.currentUser;
      if (user) {
        return {
          id: user.id,
          name: user.player.gamerTag,
        };
      }
    });
}

// gets event details from tournament and event Name
export async function getEvent(eventSlug) {
  const event = {};
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.event,
      variables: {
        slug: eventSlug,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      const locatedEvent = data.data.event;
      event.id = locatedEvent?.id;
      event.name = locatedEvent?.name;
      event.tournament = {
        id: locatedEvent?.tournament?.id,
        name: locatedEvent?.tournament?.name,
        slug: locatedEvent?.tournament?.slug,
      };
    });
  return event;
}

export async function getPhaseId(tournamentName, eventName) {
  const eventSlug = `tournament/${tournamentName}/event/${eventName}`;
  let phaseId;
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.phaseId,
      variables: {
        slug: eventSlug,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      phaseId = data.data.event?.phases[0].id;
    });
  return phaseId;
}

export async function getAllSetsByEvent(eventId) {
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.sets,
      variables: {
        eventId: eventId,
        page: 1,
        perPage: 5,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      data.data.event?.forEach((round) => {
        console.log(
          `${round["slots"][0]["entrant"]["name"]} VERSUS ${round["slots"][1]["entrant"]["name"]}`
        );
      });
    });
}

export async function getStandingsByEvent(eventId) {
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.standings,
      variables: {
        eventId: eventId,
        page: 1,
        perPage: 5,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => console.log(JSON.stringify(data.data, null, 2)));
}

export async function getStreamQueueByEvent(slug, eventId) {
  let streamQueue;

  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.streamQueue,
      variables: {
        slug: slug,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      streamQueue = data.data.tournament?.streamQueue?.[0].sets.filter(
        (set) => set.event.id === eventId
      );
    })
    .catch((error) => console.log(error));

  return streamQueue;
}

// returns a list of events from tournaments where the current user is either admin or organiser
export async function getTournamentsWithAdmin() {
  if (isTestMode) {
    // console.log("isTestMode", isTestMode);
    return [
      {
        id: "tournament1",
        name: "Tournament 1",
        event: { id: "event1", name: "Ultimate Singles", slug: "" },
        slug: "",
      },
      {
        id: "tournament2",
        name: "Tournament 2",
        event: { id: "event2", name: "Ultimate Doubles", slug: "" },
        slug: "",
      },
    ];
  }

  const [admin, organizing] = await Promise.all([
    getTournamentEventsByRole("admin"),
    getTournamentEventsByRole("organizing"),
  ]);
  // A user can be both admin and organiser of the same tournament, so list
  // each event once.
  const byEventId = new Map();
  [...admin, ...organizing].forEach((entry) => {
    if (!byEventId.has(entry.event.id)) byEventId.set(entry.event.id, entry);
  });
  return [...byEventId.values()];
}

// One entry per event in the tournaments where the user has `role`.
async function getTournamentEventsByRole(role) {
  const response = await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.tournamentsByRole,
      variables: {
        userId: Cookies.get("user_id"),
        role,
      },
    }),
  });
  const data = await response.json();
  const nodes = data.data?.user?.tournaments?.nodes;
  if (!nodes) {
    throw new Error(data.message || data.errors?.[0]?.message || "start.gg request failed");
  }
  return nodes.flatMap((tournament) =>
    tournament.events.map((event) => ({
      id: tournament.id,
      name: tournament.name,
      slug: tournament.slug,
      event: {
        id: event.id,
        name: event.name,
        slug: event.slug,
      },
    }))
  );
}

//--------------------------------------------------- MUTATIONS ----------------------------------------------------------------

// returns a list of tournaments where the current user is either admin or organiser
export async function reportSet(setData) {
  if (setData.setId === DEMO_SET_ID) {
    console.log("Demo set: not sending to start.gg");
    return;
  }
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.reportSet,
      variables: {
        setId: setData.setId,
        winnerId: setData.winnerId,
        gameData: setData.gameData,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      console.log(data);
    });
}

// marks a set as in progress - useful if you want to see which set is being reported by if it is underway
// Whether the user is on the staff of a tournament, in any role that can
// report sets. start.gg has no "can I report here?" field and hides a
// tournament's admin list from staff below admin, but its "admin" tournament
// view lists every tournament the user is staff on, including those below
// admin (managers, reporters).
export async function isTournamentStaff(tournamentId) {
  for (const role of ["admin", "organizing"]) {
    for (let page = 1; ; page++) {
      const response = await startggFetch(url, {
        method: "POST",
        body: JSON.stringify({
          query: queries.staffTournamentIds,
          // Ids only, so a big page is cheap: one request covers most users.
          variables: { userId: Cookies.get("user_id"), role, page, perPage: 500 },
        }),
      });
      const data = await response.json();
      const tournaments = data.data?.user?.tournaments;
      if (!tournaments) {
        throw new Error(data.message || data.errors?.[0]?.message || "start.gg request failed");
      }
      if (tournaments.nodes.some((t) => String(t.id) === String(tournamentId))) return true;
      if (page >= (tournaments.pageInfo?.totalPages ?? 1)) break;
    }
  }
  return false;
}

// Returns start.gg's answer: { ok: true } or { ok: false, message }.
// start.gg has no "may this user report here?" field (reporter-only staff
// can report but can't see a tournament's admin list), so a refusal here is
// how the app finds out the user can't report this set.
export async function markSetInProgress(setId) {
  if (setId === DEMO_SET_ID) {
    console.log("Demo set: not sending to start.gg");
    return { ok: true };
  }
  let data;
  try {
    const response = await startggFetch(url, {
      method: "POST",
      body: JSON.stringify({
        query: queries.markSetInProgress,
        variables: {
          setId: setId,
        },
      }),
    });
    data = await response.json();
  } catch (err) {
    return { ok: false, message: "Couldn't reach start.gg. Check the connection and try again." };
  }
  if (data.data?.markSetInProgress) return { ok: true };

  const reason = data.errors?.[0]?.message || data.message || "no reason given";
  console.warn(`start.gg refused to start set ${setId}:`, reason);
  return {
    ok: false,
    message: /permission|authori[sz]|forbidden|not allowed|access/i.test(reason)
      ? "You don't have admin access to this tournament"
      : `start.gg wouldn't start this set: ${reason}`,
  };
}

// resets a set and all associated data
export async function resetSet(setId) {
  if (setId === DEMO_SET_ID) {
    console.log("Demo set: not sending to start.gg");
    return;
  }
  await startggFetch(url, {
    method: "POST",
    body: JSON.stringify({
      query: queries.resetSet,
      variables: {
        setId: setId,
      },
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      console.log(data);
    });
}

// very temporary function to allow it to know which ExtraPoint weekly it is being used for
// before making it available to select a tournament.
export function getWeeklyName() {
  const startDate = new Date("2024-02-18");
  const difference = new Date() - startDate;

  const weeklyName = `extrapoint-${
    0 + Math.ceil(difference / (1000 * 60 * 60 * 24) / 7)
  }`;
  return weeklyName;
}

// export async function updateSeeding(phaseId, seedMapping) {
//   await startggFetch(url, {
//     method: "POST",
//     headers: authHeaders(),
//     body: JSON.stringify({
//       query: mutations.updateSeeding,
//       variables: {
//         phaseId: phaseId,
//         seedMapping: seedMapping,
//       },
//     }),
//   })
//     .then((r) => r.json())
//     .then((result) => console.log(result));
// }

// let seedMapping = [];
// let seedIds = [26278398, 26226410, 26228410, 26263372, 26239428, 26276670];
// let seed = 1;
// seedIds.forEach((seedId) => {
//   seedMapping.push({
//     seedId: seedId,
//     seedNum: seed,
//   });
//   seed++;
// });

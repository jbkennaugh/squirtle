// A pretend set for trying the reporter and stream overlay locally without
// touching a real bracket. start.gg mutations are skipped for it (queries.js).
export const DEMO_SET_ID = "demo";

export const demoSet = {
  id: DEMO_SET_ID,
  fullRoundText: "Winners Final",
  slots: [
    { entrant: { id: 1, participants: [{ gamerTag: "Player One" }], seeds: [{ seedNum: 1 }] } },
    { entrant: { id: 2, participants: [{ gamerTag: "Player Two" }], seeds: [{ seedNum: 2 }] } },
  ],
};

import { buildStreamSnapshot } from "./streamSnapshot";
import { demoSet } from "../data/demoSet";

const base = {
  set: demoSet,
  bestOf: 3,
  gameNumber: 1,
  wins: [0, 0],
  characters: { player1: [], player2: [] },
  charactersChosen: false,
  counterpickDone: false,
  bannedStages: [],
  selectedStage: null,
  confirmedGamesData: [],
};

const game1 = {
  winnerId: 2,
  gameNum: 1,
  stageId: 311, // Battlefield
  selections: [],
};

test("game 1 bans are credited to the RPS winner, then the RPS loser", () => {
  const snapshot = buildStreamSnapshot({
    ...base,
    charactersChosen: true,
    characters: { player1: ["Mario"], player2: ["Link"] },
    bannedStages: ["Battlefield", "Smashville", "Town and City", "Final Destination"],
  });
  expect(snapshot.phase).toBe("stages");
  expect(snapshot.bans.map((b) => b.by)).toEqual([
    "RPS winner",
    "RPS winner",
    "RPS winner",
    "RPS loser",
  ]);
  expect(snapshot.step).toEqual({ actor: "RPS loser", action: "ban", remaining: 3 });
  expect(snapshot.players[0]).toEqual({ name: "Player One", score: 0, character: "Mario" });
});

test("later games: last game's winner bans, loser picks", () => {
  const snapshot = buildStreamSnapshot({
    ...base,
    gameNumber: 2,
    wins: [0, 1],
    charactersChosen: true,
    characters: { player1: ["Mario"], player2: ["Link"] },
    confirmedGamesData: [game1],
    bannedStages: ["Smashville", "Battlefield", "Final Destination"],
  });
  expect(snapshot.bans.every((b) => b.by === "Player Two")).toBe(true);
  expect(snapshot.step).toEqual({ actor: "Player One", action: "pick", remaining: 0 });
  expect(snapshot.games).toEqual([
    { game: 1, stage: "Battlefield", winner: 1, characters: ["Mario", "Link"] },
  ]);
  expect(snapshot.players[1].character).toBeNull();
});

test("phases follow the reporting flow", () => {
  expect(buildStreamSnapshot({ ...base, bestOf: undefined }).phase).toBe("setLength");
  expect(buildStreamSnapshot(base).phase).toBe("characters");
  expect(buildStreamSnapshot({ ...base, counterpickDone: true, selectedStage: "Smashville" }).phase).toBe(
    "playing"
  );
  const done = buildStreamSnapshot({ ...base, wins: [2, 1] });
  expect(done.phase).toBe("complete");
  expect(done.winner).toBe(0);
});

test("snapshot has no undefined values (Firebase rejects them)", () => {
  const snapshot = buildStreamSnapshot({ ...base, bestOf: undefined, selectedStage: undefined });
  const json = JSON.stringify(snapshot);
  expect(JSON.parse(json)).toEqual(snapshot);
});

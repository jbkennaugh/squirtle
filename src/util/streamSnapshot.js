import counterpicks from "../data/counterpicks.json";
import { bannedBy, currentStageStep } from "./stageBanRules";

const stageNameById = Object.fromEntries(
  Object.entries(counterpicks.stageInfo).map(([name, id]) => [id, name])
);

const slotIndexOf = (set, entrantId) =>
  set.slots.findIndex((slot) => slot.entrant.id === entrantId);

// Builds the plain object the stream overlay reads. Everything start.gg
// doesn't store (bans, live character picks, whose turn it is) lives here.
//
// Firebase drops null/undefined values and turns sparse arrays into objects,
// so every array here holds objects only and missing values are left out.
export function buildStreamSnapshot({
  set,
  bestOf,
  gameNumber,
  wins,
  characters,
  charactersChosen,
  counterpickDone,
  bannedStages,
  selectedStage,
  confirmedGamesData,
}) {
  const names = set.slots.map((slot) => slot.entrant.participants[0].gamerTag);
  const gameIndex = gameNumber - 1;
  const winsNeeded = bestOf ? Math.ceil(bestOf / 2) : null;
  const setWinner =
    winsNeeded && Math.max(...wins) >= winsNeeded ? (wins[0] > wins[1] ? 0 : 1) : null;

  let phase;
  if (setWinner !== null) phase = "complete";
  else if (!bestOf) phase = "setLength";
  else if (counterpickDone) phase = "playing";
  else if (charactersChosen) phase = "stages";
  else phase = "characters";

  const games = confirmedGamesData.map((game, i) => ({
    game: game.gameNum,
    stage: stageNameById[game.stageId] ?? null,
    winner: slotIndexOf(set, game.winnerId),
    characters: [characters.player1[i] ?? null, characters.player2[i] ?? null],
  }));

  // Game 1 bans are decided by rock-paper-scissors, which the app doesn't record.
  let labels = { firstBanner: "RPS winner", secondBanner: "RPS loser" };
  if (gameNumber > 1 && games[gameIndex - 1]) {
    const lastWinner = games[gameIndex - 1].winner;
    labels = { firstBanner: names[lastWinner], secondBanner: names[1 - lastWinner] };
  }

  const step =
    phase === "stages" && !selectedStage
      ? currentStageStep(gameNumber, bannedStages.length, labels)
      : null;

  return {
    setId: set.id,
    round: set.fullRoundText ?? null,
    bestOf: bestOf ?? null,
    gameNumber,
    phase,
    players: names.map((name, i) => ({
      name,
      score: wins[i],
      character: (i === 0 ? characters.player1 : characters.player2)[gameIndex] ?? null,
    })),
    stagePool: counterpicks.stages.legal.starters,
    bans: bannedStages.map((stage, i) => ({ stage, by: bannedBy(gameNumber, i, labels) })),
    stage: selectedStage ?? null,
    step,
    games,
    winner: setWinner,
  };
}

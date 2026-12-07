// Stage banning order (starters only, no counterpicks):
//   Game 1:      RPS winner bans 3, RPS loser bans 4, RPS winner picks.
//   Later games: previous game's winner bans 3, previous game's loser picks.

const FIRST_GAME_BANS = { first: 3, second: 4 };
const LATER_GAME_BANS = 3;

export function banCount(gameNumber) {
  return gameNumber === 1
    ? FIRST_GAME_BANS.first + FIRST_GAME_BANS.second
    : LATER_GAME_BANS;
}

// Who made the ban at `banIndex` (0-based)? Returns the player's label.
export function bannedBy(gameNumber, banIndex, labels) {
  if (gameNumber === 1) {
    return banIndex < FIRST_GAME_BANS.first ? labels.firstBanner : labels.secondBanner;
  }
  return labels.firstBanner;
}

// The step the players are on, given how many stages are banned so far.
export function currentStageStep(gameNumber, bansSoFar, labels) {
  if (gameNumber === 1) {
    if (bansSoFar < FIRST_GAME_BANS.first) {
      return { actor: labels.firstBanner, action: "ban", remaining: FIRST_GAME_BANS.first - bansSoFar };
    }
    if (bansSoFar < banCount(1)) {
      return { actor: labels.secondBanner, action: "ban", remaining: banCount(1) - bansSoFar };
    }
    return { actor: labels.firstBanner, action: "pick", remaining: 0 };
  }
  if (bansSoFar < LATER_GAME_BANS) {
    return { actor: labels.firstBanner, action: "ban", remaining: LATER_GAME_BANS - bansSoFar };
  }
  return { actor: labels.secondBanner, action: "pick", remaining: 0 };
}

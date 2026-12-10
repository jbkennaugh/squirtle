import { act, render, screen } from "@testing-library/react";
import StreamOverlay from "./StreamOverlay";

let mockPush;
jest.mock("../../util/streamState", () => ({
  isStreamStateConfigured: true,
  subscribeToStreamState: (callback) => {
    mockPush = callback;
    return () => {};
  },
}));

const POOL = ["Small Battlefield", "Battlefield", "Smashville"];
const ban = (stage) => ({ stage, by: "RPS winner" });
const state = (changes) => ({
  setId: "demo",
  gameNumber: 1,
  phase: "stages",
  players: [
    { name: "Player One", score: 0, character: "Mario" },
    { name: "Player Two", score: 0, character: "Pikachu" },
  ],
  stagePool: POOL,
  bans: [],
  stage: null,
  games: [],
  updatedAt: Date.now(),
  ...changes,
});

const push = (changes) => act(() => mockPush(state(changes)));
const wait = (ms) => act(() => jest.advanceTimersByTime(ms));
// The grid is never drawn until it first shows, then fades in and out.
const gridShowing = () => {
  const tile = screen.queryByText("Battlefield");
  return Boolean(tile) && tile.closest('[style*="opacity"]').style.opacity === "1";
};

beforeEach(() => {
  jest.useFakeTimers();
  render(<StreamOverlay />);
});

afterEach(() => {
  jest.useRealTimers();
});

test("stage grid waits for the first ban", () => {
  push({ bans: [] });
  wait(3000);
  expect(gridShowing()).toBe(false);

  push({ bans: [ban("Small Battlefield")] });
  expect(gridShowing()).toBe(true);
});

test("stage grid hides after 10 seconds without a change, and a ban brings it back", () => {
  push({ bans: [ban("Small Battlefield")] });
  wait(5000);
  // The reporter re-sending the same bans isn't a change.
  push({ bans: [ban("Small Battlefield")] });
  wait(4900);
  expect(gridShowing()).toBe(true);
  wait(100);
  expect(gridShowing()).toBe(false);

  push({ bans: [ban("Small Battlefield"), ban("Smashville")] });
  expect(gridShowing()).toBe(true);
  wait(10000);
  expect(gridShowing()).toBe(false);
});

test("resetting the bans hides the grid until the next ban", () => {
  push({ bans: [ban("Small Battlefield")] });
  expect(gridShowing()).toBe(true);
  push({ bans: [] });
  expect(gridShowing()).toBe(false);
  push({ bans: [ban("Smashville")] });
  expect(gridShowing()).toBe(true);
});

test("a pick with no bans (gentleman's pick) still shows for a few seconds", () => {
  push({ bans: [] });
  push({ phase: "playing", stage: "Battlefield" });
  expect(gridShowing()).toBe(true);
  wait(5000);
  expect(gridShowing()).toBe(false);
});

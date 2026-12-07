import { act, fireEvent, render, screen } from "@testing-library/react";
import FullscreenButton from "./FullscreenButton";

// jsdom has no Fullscreen API, so each test installs a fake one.
const root = document.documentElement;
let fullscreenElement = null;

beforeEach(() => {
  fullscreenElement = null;
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fullscreenElement });
  root.requestFullscreen = jest.fn(() => {
    fullscreenElement = root;
    document.dispatchEvent(new Event("fullscreenchange"));
    return Promise.resolve();
  });
  document.exitFullscreen = jest.fn(() => {
    fullscreenElement = null;
    document.dispatchEvent(new Event("fullscreenchange"));
    return Promise.resolve();
  });
});

afterEach(() => {
  delete root.requestFullscreen;
  delete document.exitFullscreen;
  delete document.fullscreenElement;
});

test("enters fullscreen on tap, then offers to exit", async () => {
  render(<FullscreenButton />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" })));
  expect(root.requestFullscreen).toHaveBeenCalledTimes(1);

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Exit fullscreen" })));
  expect(document.exitFullscreen).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Enter fullscreen" })).toBeTruthy();
});

test("doesn't break if the browser refuses", async () => {
  root.requestFullscreen = jest.fn(() => Promise.reject(new TypeError("Permissions check failed")));
  render(<FullscreenButton />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" })));
  expect(screen.getByRole("button", { name: "Enter fullscreen" })).toBeTruthy();
});

test("hides itself where fullscreen isn't supported", () => {
  delete root.requestFullscreen;
  render(<FullscreenButton />);
  expect(screen.queryByRole("button")).toBeNull();
});

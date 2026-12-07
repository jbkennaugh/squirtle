import { act, fireEvent, render, screen } from "@testing-library/react";
import FindEvent from "./FindEvent";
import { getEvent } from "../../util/queries";

jest.mock("../../util/queries", () => ({ getEvent: jest.fn() }));

const found = (isAdmin) => ({
  id: "e1",
  name: "Ultimate Singles",
  tournament: { id: "t1", name: "Genesis X4", slug: "tournament/genesis-x4", isAdmin },
});

const search = async (tournament, event) => {
  fireEvent.change(screen.getByLabelText("Tournament"), { target: { value: tournament } });
  fireEvent.change(screen.getByLabelText("Event"), { target: { value: event } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Find" })));
};

test("blocks tournaments the user can't admin", async () => {
  getEvent.mockResolvedValue(found(false));
  const onFound = jest.fn();
  render(<FindEvent onFound={onFound} />);
  await search("genesis-x4", "ultimate-singles");
  expect(onFound).not.toHaveBeenCalled();
  expect(screen.getByText(/don't have admin access to this tournament/)).toBeTruthy();
});

test("opens tournaments the user admins, using a tidied-up slug", async () => {
  getEvent.mockResolvedValue(found(true));
  const onFound = jest.fn();
  render(<FindEvent onFound={onFound} />);
  await search("  Genesis-X4 ", "Ultimate-Singles");
  expect(getEvent).toHaveBeenCalledWith("tournament/genesis-x4/event/ultimate-singles");
  expect(onFound).toHaveBeenCalledWith({
    id: "t1",
    name: "Genesis X4",
    slug: "tournament/genesis-x4",
    event: { id: "e1", name: "Ultimate Singles", slug: "tournament/genesis-x4/event/ultimate-singles" },
  });
});

test("says when the event doesn't exist", async () => {
  getEvent.mockResolvedValue({ tournament: {} });
  render(<FindEvent onFound={jest.fn()} />);
  await search("nope", "nothing");
  expect(screen.getByText(/Couldn't find that event/)).toBeTruthy();
});

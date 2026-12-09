// OBS Browser Source page: /overlay (1920x1080, transparent background).
//
// Each player's character sits under their name on the ivysaur/StreamControl
// scoreboard for the whole set. The 3x3 stage grid with strikes only shows
// during stage bans: once a stage is picked it stays up for a few seconds,
// then hides. On stream it is loaded through
// obs/squirtle-overlay.html, which passes StreamControl's "swap players" in.
// Query params:
//   ?preview  scale to fit a normal browser and outline the ivysaur layout
//   ?swap     put start.gg's second player on the left
import { useEffect, useRef, useState } from "react";
import counterpicks from "../../data/counterpicks.json";
import { stageImages } from "../StageBanner/stages";
import { isStreamStateConfigured, subscribeToStreamState } from "../../util/streamState";

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
// ivysaur's player name boxes (Singles_SPU.css): 425px wide, text centred.
// Each player's character tag lines up with the outer edge of their name box,
// with the icon at that edge.
const NAME_BOXES = [
  { left: 344, align: "justify-start", order: "flex-row" },
  { left: CANVAS_WIDTH - 344 - 425, align: "justify-end", order: "flex-row-reverse" },
];
const NAME_BOX_WIDTH = 425;
// ivysaur's scoreboard frame (EP1080.png) runs from y=29 to y=83.
const BOARD_TOP = 29;
const BOARD_BOTTOM = 83;
// Styled like the name boxes in that frame: navy, square corners, and a 4px
// light line along the top only.
const BOARD_BOX = "bg-[#132643] border-t-4 border-[#adc5d6]";
// Character tags are that frame upside down: the icon in a light square as
// wide as a score box (54px), and the name in navy with a 4px light line along
// the bottom that runs into the square.
const CHARACTER_ICON_BOX = "flex items-center justify-center w-[54px] bg-[#adc5d6]";
const CHARACTER_NAME_BOX =
  "flex items-center bg-[#132643] border-b-4 border-[#adc5d6] px-4 py-1.5 text-white text-2xl font-extrabold uppercase";
// From ivysaur's "cam sizes.txt", drawn in preview mode only.
const CAMERAS = [
  { label: "Camera (in game)", left: 795, top: 874, width: 330, height: 183 },
  { label: "Camera (between games)", left: 665, top: 748, width: 590, height: 332 },
];
const SHOW_PICK_FOR_MS = 5000;
// Ignore data left over from an earlier session (e.g. last week's final).
const STALE_AFTER_MS = 3 * 60 * 60 * 1000;
const PICKING_PHASES = ["characters", "stages"];
// From character select in game 1 until the set is won.
const SET_PHASES = [...PICKING_PHASES, "playing"];
const FONT = 'Metropolis, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

const characterIcon = (name) => counterpicks.characters[name]?.image;

function usePageBackground(preview) {
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.background;
    html.style.background = preview ? "#0b1220" : "transparent";
    return () => {
      html.style.background = previous;
    };
  }, [preview]);
}

function useFitScale(enabled) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!enabled) return;
    const update = () =>
      setScale(Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [enabled]);
  return enabled ? scale : 1;
}

// Side swap: from ?swap, or from the obs/ wrapper page via postMessage.
function useSwap(initial) {
  const [swap, setSwap] = useState(initial);
  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event) => {
      if (event.source !== window.parent) return;
      if (event.data?.type === "squirtle:swap") setSwap(Boolean(event.data.swap));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return swap;
}

// True for a few seconds after we see a stage get picked (including a
// gentleman's pick or a runback that skips bans), so viewers see the pick.
// Loading the page mid-game doesn't trigger it.
function useShowingPick(state) {
  const previous = useRef(null);
  const timer = useRef(null);
  const [showing, setShowing] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!state) return;
    const key = `${state.setId}:${state.gameNumber}`;
    const before = previous.current;
    previous.current = { key, phase: state.phase };
    const justPicked =
      state.phase === "playing" &&
      state.stage &&
      before?.key === key &&
      PICKING_PHASES.includes(before.phase);
    if (justPicked) {
      setShowing(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShowing(false), SHOW_PICK_FOR_MS);
    }
  }, [state]);

  return showing;
}

// Keeps the last value seen while `visible`, so content doesn't blank out
// while it fades away.
function useLastWhile(value, visible) {
  const last = useRef(null);
  if (visible) last.current = value;
  return last.current;
}

const Fade = ({ visible, children }) => (
  <div className="transition-opacity duration-500 animate-overlay-in" style={{ opacity: visible ? 1 : 0 }}>
    {children}
  </div>
);

const CharacterUnderName = ({ name, box }) => (
  <div
    className={`absolute flex ${box.align}`}
    style={{ left: box.left, width: NAME_BOX_WIDTH, top: BOARD_BOTTOM }}
  >
    {name && (
      <span key={name} className={`flex ${box.order} animate-overlay-in`}>
        {characterIcon(name) && (
          <span className={CHARACTER_ICON_BOX}>
            <img className="w-8 h-8" src={characterIcon(name)} alt="" />
          </span>
        )}
        <span className={CHARACTER_NAME_BOX}>{name}</span>
      </span>
    )}
  </div>
);

const Strike = () => (
  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 56" preserveAspectRatio="none">
    <path className="animate-strike" pathLength="1" d="M8 6 L92 50" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
    <path className="animate-strike [animation-delay:120ms]" pathLength="1" d="M92 6 L8 50" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

const StageTile = ({ name, banned, picked, dimmed }) => (
  <div
    className={`flex flex-col transition-all duration-300 ${picked ? "scale-110 z-10" : ""} ${
      dimmed ? "opacity-40" : ""
    }`}
  >
    <div
      className={`relative overflow-hidden border-4 ${
        picked ? "border-white shadow-[0_0_24px_rgba(255,255,255,0.6)]" : "border-mpprimary/30"
      }`}
    >
      {stageImages[name] ? (
        <img
          className={`w-full aspect-video object-cover ${banned ? "grayscale opacity-40" : ""}`}
          src={stageImages[name]}
          alt=""
        />
      ) : (
        <div className="w-full aspect-video bg-mpprimarydark" />
      )}
      {banned && <Strike />}
    </div>
    <span
      className={`mt-1.5 text-center text-base font-extrabold uppercase leading-tight truncate ${
        banned ? "text-red-300" : "text-white"
      }`}
    >
      {name}
    </span>
  </div>
);

const StageGrid = ({ state }) => {
  const banned = new Set((state.bans ?? []).map((b) => b.stage));
  return (
    <div
      // Sized to fit between the character tags and the between-games camera.
      className={`absolute -translate-x-1/2 grid grid-cols-3 gap-4 w-[720px] p-5 ${BOARD_BOX}`}
      style={{ left: CANVAS_WIDTH / 2, top: 160 }}
    >
      {(state.stagePool ?? []).map((name) => (
        <StageTile
          key={name}
          name={name}
          banned={banned.has(name)}
          picked={state.stage === name}
          dimmed={Boolean(state.stage) && state.stage !== name && !banned.has(name)}
        />
      ))}
    </div>
  );
};

// Preview only: where ivysaur's scoreboard and the camera sit.
const LayoutGuides = () => (
  <>
    <div
      className="absolute border-2 border-dashed border-mpprimary/40 text-mpprimary/60 text-lg flex items-center justify-center"
      style={{
        left: NAME_BOXES[0].left,
        width: CANVAS_WIDTH - 2 * NAME_BOXES[0].left,
        top: BOARD_TOP,
        height: BOARD_BOTTOM - BOARD_TOP,
      }}
    >
      ivysaur scoreboard
    </div>
    {CAMERAS.map((cam) => (
      <div
        key={cam.label}
        className="absolute border-2 border-dashed border-amber-400/40 text-amber-200/60 text-sm p-1"
        style={{ left: cam.left, top: cam.top, width: cam.width, height: cam.height }}
      >
        {cam.label}
      </div>
    ))}
  </>
);

const StreamOverlay = () => {
  const params = new URLSearchParams(window.location.search);
  const preview = params.has("preview");
  const swap = useSwap(params.has("swap"));
  const [state, setState] = useState(null);
  usePageBackground(preview);
  const scale = useFitScale(preview);

  useEffect(() => subscribeToStreamState(setState), []);

  const isFresh = state && (!state.updatedAt || Date.now() - state.updatedAt < STALE_AFTER_MS);
  const current = isFresh && state.players?.length === 2 ? state : null;
  const showingPick = useShowingPick(current);

  const charactersVisible = Boolean(current) && SET_PHASES.includes(current.phase);
  const gridVisible = Boolean(current) && (current.phase === "stages" || showingPick);
  const characterState = useLastWhile(current, charactersVisible);
  const gridState = useLastWhile(current, gridVisible);

  // Between games a player has no pick until they choose again, so keep
  // showing the character they played last game.
  const characterFor = (slot) => {
    const games = characterState?.games ?? [];
    return characterState?.players[slot]?.character ?? games[games.length - 1]?.characters?.[slot] ?? null;
  };
  const sides = characterState ? (swap ? [characterFor(1), characterFor(0)] : [characterFor(0), characterFor(1)]) : [];

  return (
    // Outer box takes the scaled size so preview mode doesn't scroll.
    <div className="overflow-hidden" style={{ width: CANVAS_WIDTH * scale, height: CANVAS_HEIGHT * scale }}>
      <div
        className="relative overflow-hidden"
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          fontFamily: FONT,
          background: preview
            ? "repeating-conic-gradient(#1e293b 0% 25%, #0f172a 0% 50%) 0 0 / 48px 48px"
            : "transparent",
        }}
      >
        {preview && <LayoutGuides />}
        {preview && (
          <div className="absolute top-4 right-6 text-mpprimarydark text-xl text-right">
            {isStreamStateConfigured
              ? current
                ? `Preview · ${current.phase}${showingPick ? " (showing pick)" : ""}${swap ? " · swapped" : ""}`
                : "Preview · waiting for a set…"
              : "Preview · stream data not configured"}
          </div>
        )}
        {characterState && (
          <Fade visible={charactersVisible}>
            {sides.map((character, i) => (
              <CharacterUnderName key={i} name={character} box={NAME_BOXES[i]} />
            ))}
          </Fade>
        )}
        {gridState && (
          <Fade visible={gridVisible}>
            <StageGrid state={gridState} />
          </Fade>
        )}
      </div>
    </div>
  );
};

export default StreamOverlay;

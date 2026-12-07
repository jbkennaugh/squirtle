import { useState } from "react";
import { getEvent, isTournamentStaff } from "../../util/queries";

const InfoTip = ({ label, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onBlur={() => setOpen(false)}
        className="text-mpprimary hover:text-white"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-7 h-7">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
          />
        </svg>
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-10 bottom-full left-1/2 -translate-x-1/2 mb-2 w-96 max-w-[80vw] rounded-lg border-2 border-mpprimarydark bg-gray-800 p-4 text-lg font-normal text-mpprimary shadow-xl"
        >
          {children}
        </span>
      )}
    </span>
  );
};

const Field = ({ id, label, tip, value, onChange, placeholder }) => (
  <div className="flex min-w-0 flex-col gap-2">
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-2xl text-mpprimary">
        {label}
      </label>
      <InfoTip label={`How to find the ${label.toLowerCase()} name`}>{tip}</InfoTip>
    </div>
    <input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      className="w-full min-w-0 rounded-lg border-2 border-mpprimarydark bg-gray-800 px-4 py-3 text-xl text-white placeholder-gray-500 outline-none focus:border-mpprimary"
    />
  </div>
);

const LinkExample = ({ highlight }) => {
  const part = (name, text) => (highlight === name ? <b className="text-white">{text}</b> : text);
  // <wbr /> lets the link wrap at slashes rather than mid-word.
  return (
    <span className="block mt-2 text-base text-gray-400">
      https://www.start.gg/<wbr />tournament/<wbr />
      {part("tournament", "genesis-x4")}/<wbr />event/<wbr />
      {part("event", "ultimate-singles")}
    </span>
  );
};

// Lets someone open a tournament that isn't in their admin/organiser list by
// typing the two parts of its start.gg link.
const FindEvent = ({ onFound }) => {
  const [tournamentName, setTournamentName] = useState("");
  const [eventName, setEventName] = useState("");
  const [status, setStatus] = useState("idle"); // idle | searching | notFound | notStaff | error

  const handleSubmit = async (e) => {
    e.preventDefault();
    const tournament = tournamentName.trim().toLowerCase();
    const event = eventName.trim().toLowerCase();
    if (!tournament || !event) return;

    const slug = `tournament/${tournament}/event/${event}`;
    setStatus("searching");
    try {
      const found = await getEvent(slug);
      if (!found.id) {
        setStatus("notFound");
        return;
      }
      // The stream queue is public, so check the user is on this tournament's
      // staff before showing it. (Picking a set checks again with start.gg.)
      if (!(await isTournamentStaff(found.tournament.id))) {
        setStatus("notStaff");
        return;
      }
      setStatus("idle");
      onFound({
        id: found.tournament.id,
        name: found.tournament.name,
        slug: found.tournament.slug,
        event: { id: found.id, name: found.name, slug },
      });
    } catch (err) {
      console.error("Couldn't look up event", err);
      setStatus("error");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-10 mb-32 rounded-lg border-2 border-mpprimarydark p-6">
      <h2 className="mb-5 text-center text-3xl text-mpprimary">Manual find</h2>
      {/* Side by side on tablets and up; stacked on phone-width screens. */}
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          id="find-tournament"
          label="Tournament"
          value={tournamentName}
          onChange={setTournamentName}
          placeholder="genesis-x4"
          tip={
            <>
              The tournament name can be found in the link after <b className="text-white">/tournament/</b>
              <LinkExample highlight="tournament" />
            </>
          }
        />
        <Field
          id="find-event"
          label="Event"
          value={eventName}
          onChange={setEventName}
          placeholder="ultimate-singles"
          tip={
            <>
              The event name can be found in the link after <b className="text-white">/event/</b>
              <LinkExample highlight="event" />
            </>
          }
        />
      </div>
      <button
        type="submit"
        disabled={status === "searching" || !tournamentName.trim() || !eventName.trim()}
        className="mt-4 w-full rounded-lg border border-mpprimary bg-mpprimary px-8 py-3 text-2xl text-mpsecondary disabled:opacity-50"
      >
        {status === "searching" ? "Finding…" : "Find"}
      </button>
      {status === "notFound" && (
        <p className="mt-4 text-center text-xl text-red-400">
          Couldn't find that event on start.gg. Check both names match the link.
        </p>
      )}
      {status === "notStaff" && (
        <p className="mt-4 text-center text-xl text-red-400">You don't have admin access to this tournament</p>
      )}
      {status === "error" && (
        <p className="mt-4 text-center text-xl text-red-400">
          Something went wrong talking to start.gg. Try again, or log out and back in.
        </p>
      )}
    </form>
  );
};

export default FindEvent;

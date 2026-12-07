import "./App.css";
import FullscreenButton from "./components/FullscreenButton/FullscreenButton";
import Login from "./components/Login/Login";
import SetReporter from "./components/SetReporter/SetReporter";
import StreamOverlay from "./components/StreamOverlay/StreamOverlay";
import StreamQueue from "./components/StreamQueue/StreamQueue";
import TournamentList from "./components/TournamentList/TournamentList";
import { demoSet } from "./data/demoSet";

import { useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { logOut } from "./util/authentication";
import { navigateTo } from "./util/navigate";

const isDevelopment = process.env.NODE_ENV === "development";

function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [selectedTournament, setSelectedTournament] = useState();
  // StreamQueue marks the set in progress (and checks start.gg allowed it)
  // before selecting it.
  const [selectedSet, setSelectedSet] = useState();

  const logout = async () => {
    console.log("Logging out");
    // Otherwise the saved refresh token would log straight back in.
    await logOut();
    navigateTo(navigate, "/login");
  };

  return (
    <div className="App">
      {/* Not on the OBS overlay, where it would show on stream. */}
      {pathname !== "/overlay" && <FullscreenButton />}
      <Routes>
        <Route path="/login" Component={Login} />
        <Route
          path="/tournamentList"
          element={<TournamentList setSelectedTournament={setSelectedTournament} logout={logout} />}
        />
        <Route // will redirect to login if auth token does not exist
          path="/"
          element={<TournamentList setSelectedTournament={setSelectedTournament} logout={logout} />}
        />
        <Route
          path="/streamQueue"
          element={
            <StreamQueue
              setSelectedSet={setSelectedSet}
              setTournament={setSelectedTournament}
              tournament={selectedTournament}
            />
          }
        />
        <Route path="/setReporter" element={<SetReporter set={selectedSet} />} />
        <Route path="/overlay" element={<StreamOverlay />} />
        {isDevelopment && (
          // Local only: run through a pretend set without touching start.gg.
          <Route path="/demo" element={<SetReporter set={demoSet} />} />
        )}
      </Routes>
    </div>
  );
}

export default App;

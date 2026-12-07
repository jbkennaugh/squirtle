import "./App.css";
import Login from "./components/Login/Login";
import SetReporter from "./components/SetReporter/SetReporter";
import StreamOverlay from "./components/StreamOverlay/StreamOverlay";
import StreamQueue from "./components/StreamQueue/StreamQueue";
import TournamentList from "./components/TournamentList/TournamentList";
import { demoSet } from "./data/demoSet";

import Cookies from "js-cookie";
import { useEffect, useState } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { navigateTo } from "./util/navigate";
import { markSetInProgress } from "./util/queries";

const isDevelopment = process.env.NODE_ENV === "development";

function App() {
  const navigate = useNavigate();
  const [selectedTournament, setSelectedTournament] = useState();
  const [selectedSet, setSelectedSet] = useState();

  useEffect(() => {
    if (selectedSet) {
      markSetInProgress(selectedSet.id);
    }
  }, [selectedSet]);

  useEffect(() => {
    // attempt at forcing fullscreen (not on the OBS overlay page)
    if (window.location.pathname === "/overlay") return;
    document.querySelector("body").requestFullscreen()?.catch(() => {});
  }, []);

  const logout = () => {
    console.log("Logging out");
    Object.keys(Cookies.get()).forEach((cookie) => Cookies.remove(cookie));
    navigateTo(navigate, "/login");
  };

  return (
    <div className="App">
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

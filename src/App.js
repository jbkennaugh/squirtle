import "./App.css";
import FullscreenButton from "./components/FullscreenButton/FullscreenButton";
import Login from "./components/Login/Login";
import SetReporter from "./components/SetReporter/SetReporter";
import StreamQueue from "./components/StreamQueue/StreamQueue";
import TournamentList from "./components/TournamentList/TournamentList";

import Cookies from "js-cookie";
import { useState } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { navigateTo } from "./util/navigate";

function App() {
  const navigate = useNavigate();
  const [selectedTournament, setSelectedTournament] = useState();
  // StreamQueue marks the set in progress (and checks start.gg allowed it)
  // before selecting it.
  const [selectedSet, setSelectedSet] = useState();

  const logout = () => {
    console.log("Logging out");
    Object.keys(Cookies.get()).forEach((cookie) => Cookies.remove(cookie));
    navigateTo(navigate, "/login");
  };

  return (
    <div className="App">
      <FullscreenButton />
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
      </Routes>
    </div>
  );
}

export default App;

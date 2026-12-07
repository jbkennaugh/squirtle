import Cookies from "js-cookie";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import start_gg_logo from "../../media/startgg-logo.png";
import { isTokenExpired, redirectToLogin } from "../../util/authentication";
import { getCurrentUser } from "../../util/queries";

const REMEMBER = { expires: 90, sameSite: "lax" }; // days

const Login = () => {
  const navigate = useNavigate();
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const loginError = new URLSearchParams(window.location.search).get("error");

  // Coming back from start.gg, the server has already saved the login in
  // cookies; a saved (or refreshable) login also skips the button.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = (await isTokenExpired()) ? null : await getCurrentUser().catch(() => null);
      if (cancelled) return;
      if (user) {
        Cookies.set("user_id", user.id, REMEMBER);
        Cookies.set("user_name", user.name, REMEMBER);
        setLoggedInUser(user);
      }
      setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loggedInUser) return;
    const timer = setTimeout(() => navigate("/tournamentList"), 4 * 1000);
    return () => clearTimeout(timer);
  }, [loggedInUser, navigate]);

  if (checking) return null;

  return !loggedInUser ? (
    <div className="flex flex-col items-center mt-[20%]">
      <button
        className="flex justify-around items-center mb-4 p-4 text-mpsecondary border border-mpprimary bg-mpprimary rounded-lg py-2.5 text-center text-3xl w-2/5"
        onClick={redirectToLogin}
      >
        <img width={80} src={start_gg_logo} alt="Start GG logo"></img>
        Log in with Start GG
      </button>
      {loginError && <p className="text-xl text-red-400 text-center">{loginError}</p>}
    </div>
  ) : (
    <h1 className="text-center text-6xl mt-[40vh]">{`${loggedInUser.name} logged in`}</h1>
  );
};

export default Login;

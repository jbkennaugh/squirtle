import { useEffect, useState } from "react";

// Browsers only allow fullscreen in response to a tap or click, so it has
// to be a button rather than something the app does when it loads.
// Safari still uses the webkit-prefixed names.
const currentFullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;

const enterFullscreen = () => {
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  return Promise.resolve(request?.call(root)).catch(() => {});
};

const exitFullscreen = () => {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  return Promise.resolve(exit?.call(document)).catch(() => {});
};

const isSupported = () =>
  Boolean(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

const FullscreenButton = () => {
  const [isFullscreen, setIsFullscreen] = useState(Boolean(currentFullscreen()));

  useEffect(() => {
    const update = () => setIsFullscreen(Boolean(currentFullscreen()));
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("webkitfullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      document.removeEventListener("webkitfullscreenchange", update);
    };
  }, []);

  // e.g. iPhone Safari, which doesn't support fullscreen for web pages.
  if (!isSupported()) return null;

  return (
    <button
      type="button"
      aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      onClick={isFullscreen ? exitFullscreen : enterFullscreen}
      className="fixed top-6 right-6 z-30 rounded-lg p-2 text-mpprimarydark hover:text-mpprimary"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-10 h-10">
        {isFullscreen ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
        )}
      </svg>
    </button>
  );
};

export default FullscreenButton;

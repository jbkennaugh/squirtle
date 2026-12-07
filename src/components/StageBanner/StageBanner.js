import { useState } from "react";
import { stageImages } from "./stages";
import "./StageBanner.css";

const BanCross = () => (
  <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true">
    <path d="M10 8 L90 48 M90 8 L10 48" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

const StageBanner = ({ gameNumber, stages, setSelectedStage }) => {
  const [bannedStages, setBannedStages] = useState([]);
  const [isGentleman, setGentleman] = useState(false);

  const handleStageSelection = (stage) => {
    if (bannedStages.includes(stage)) {
      console.log("Stage is already banned, no action");
    } else {
      if (isGentleman) {
        setSelectedStage(stage);
        setGentleman(false);
      } else {
        const newBannedStages = [...bannedStages, stage];
        if (gameNumber === 1) {
          if (bannedStages.length < 7) {
            setBannedStages(newBannedStages);
          } else {
            setSelectedStage(stage);
            setGentleman(false);
          }
        } else {
          if (bannedStages.length <= 2) {
            setBannedStages(newBannedStages);
          } else {
            setSelectedStage(stage);
            setGentleman(false);
          }
        }
      }
    }
  };

  const getHeadingText = (gameNumber) => {
    let stageBanText;
    if (gameNumber === 1) {
      if (bannedStages.length === 7) {
        stageBanText = "Finally, winner of RPS select your stage.";
      } else if (bannedStages.length >= 3) {
        stageBanText = "Now, loser of RPS ban 4 stages...";
      } else {
        stageBanText = "First, winner of RPS ban 3 stages...";
      }
    } else {
      if (bannedStages.length === 3) {
        stageBanText = "Now, loser of the last game, select your stage.";
      } else {
        stageBanText = "Winner of the last game, ban 3 stages...";
      }
    }
    return stageBanText;
  };

  const handleResetBans = () => {
    setBannedStages([]);
  };

  return (
    // Phones: extra top space so the heading clears the back arrow. From sm
    // up the arrow sits outside the narrower content column.
    <div className="stage-bans mt-20 sm:mt-6">
      {stages.allowCounterpicks ? (
        <div>Some shit if counterpicks are enabled in the ruleset.</div>
      ) : (
        <div className="flex flex-col items-center">
          <h1 className="mb-3 text-center text-xl text-white sm:text-2xl lg:text-3xl">
            {getHeadingText(gameNumber)}
          </h1>
          <div className="mb-4 flex w-full max-w-2xl gap-4">
            <button
              className="stage-touch flex-1 rounded-lg border border-mpprimary py-2 text-center text-lg lg:text-2xl"
              onClick={handleResetBans}
            >
              Reset bans
            </button>
            <button
              className={`stage-touch flex-1 rounded-lg border-4 bg-mpprimary py-2 text-center text-lg lg:text-2xl ${
                isGentleman
                  ? "text-green-700 border-green-700"
                  : "text-red-700 border-red-700"
              }`}
              onClick={() => setGentleman(!isGentleman)}
            >
              {isGentleman ? "Gentleman ON" : "Gentleman OFF"}
            </button>
          </div>

          <div className="stage-grid grid grid-cols-3">
            {stages.legal.starters.map((stage) => {
              const isBanned = bannedStages.includes(stage);
              // Gentleman mode highlights every pickable stage, since tablets
              // have no hover.
              const border = isBanned
                ? "border-red-500"
                : isGentleman
                ? "border-green-500"
                : "border-transparent hover:border-mpprimarydark";
              return (
                <div
                  className={`stage-touch relative overflow-hidden rounded-lg border-4 transition-transform ${border} ${
                    isBanned ? "bg-gray-900" : "cursor-pointer bg-mpprimary active:scale-95"
                  }`}
                  onClick={() => handleStageSelection(stage)}
                  key={stage}
                >
                  <img
                    className={`pointer-events-none block aspect-video w-full object-cover ${
                      isBanned ? "opacity-40 grayscale" : ""
                    }`}
                    src={stageImages[stage]}
                    alt={stage}
                    draggable={false}
                  />
                  {isBanned && <BanCross />}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default StageBanner;

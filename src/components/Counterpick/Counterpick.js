import counterpicks from "../../data/counterpicks.json";
import CharacterSelect from "../CharacterSelect/CharacterSelect";
import * as queries from "../../util/queries";
import StageBanner from "../StageBanner/StageBanner";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

// Copies rather than mutates, so SetReporter re-renders (and the stream
// overlay updates) as soon as a character is picked.
const withPick = (picks, index, character) => {
  const next = [...picks];
  next[index] = character;
  return next;
};

const Counterpick = ({
  set,
  gameNumber,
  setCounterpickDone,
  selectedStage,
  setSelectedStage,
  characters,
  setCharacters,
  charactersChosen,
  setCharactersChosen,
  bannedStages,
  setBannedStages,
  previousGameData,
  setPreviousGameData,
  bestOf,
  setBestOf,
}) => {
  const navigate = useNavigate();
  const [character1, setCharacter1] = useState();
  const [character2, setCharacter2] = useState();
  const [stages] = useState(counterpicks.stages);
  const [player1Name] = useState(set.slots[0].entrant.participants[0].gamerTag);
  const [player2Name] = useState(set.slots[1].entrant.participants[0].gamerTag);
  const allCharacters = Object.entries(counterpicks.characters).sort((a, b) => {
    return a[1].order - b[1].order;
  });

  useEffect(() => {
    const i = gameNumber - 1;
    if (character1 && character1 !== characters.player1[i]) {
      setCharacters((prev) => ({ ...prev, player1: withPick(prev.player1, i, character1) }));
    }
    if (character2 && character2 !== characters.player2[i]) {
      setCharacters((prev) => ({ ...prev, player2: withPick(prev.player2, i, character2) }));
    }
  }, [characters, character1, character2, gameNumber]);

  useEffect(() => {
    if (selectedStage) {
      setPreviousGameData({
        ...previousGameData,
        character1: character1,
        character2: character2,
        stage: selectedStage,
      });
    }
  }, [selectedStage]);

  useEffect(() => {
    if (previousGameData) {
      console.log("previous", previousGameData);
    }
  }, [previousGameData]);

  useEffect(() => {
    if (character1 && character2 && selectedStage) {
      setCounterpickDone(true);
    }
  }, [character1, character2, selectedStage, setCounterpickDone]);

  const handleBackButton = () => {
    if (charactersChosen) {
      setCharactersChosen(false);
      setBannedStages([]);
    } else {
      queries.resetSet(set.id).then((res) => console.log(res));
      navigate("/streamQueue");
    }
  };

  const handleResetCharacters = () => {
    setCharacter1(null);
    setCharacter2(null);
    setCharacters((prev) => ({
      player1: withPick(prev.player1, gameNumber - 1, null),
      player2: withPick(prev.player2, gameNumber - 1, null),
    }));
  };

  const handleRunback = () => {
    setCharacter1(previousGameData.character1);
    setCharacter2(previousGameData.character2);
    setSelectedStage(previousGameData.stage);
  };

  const handleSameCharacters = () => {
    setCharacter1(previousGameData.character1);
    setCharacter2(previousGameData.character2);
  };

  const handleCharacterSelect = () => {
    if (
      characters.player1[gameNumber - 1] &&
      characters.player2[gameNumber - 1]
    ) {
      setCharactersChosen(true);
    }
  };

  return (
    <div>
      <div
        className="flex absolute items-center cursor-pointer top-7 left-5"
        onClick={handleBackButton}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 25 25"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-12"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
          />
        </svg>
      </div>
      <div className="container top-96 mx-auto">
        {!charactersChosen && (
          <>
            <h1 className="lg:text-5xl sm:text-3xl py-5 mt-20 mb-2 text-center">{`Game ${gameNumber}`}</h1>
            <div className="flex flex-col">
              {gameNumber > 1 && (
                <div className="flex justify-center">
                  <button
                    className="mb-4 mx-5 p-4 text-mpsecondary border border-mpprimary bg-mpprimary rounded-lg py-2.5 text-center lg:text-2xl sm:text-lg w-1/3"
                    onClick={handleRunback}
                  >
                    Full runback
                  </button>
                  <button
                    className="mb-4 mx-5 p-4 text-mpsecondary border border-mpprimary bg-mpprimary rounded-lg py-2.5 text-center lg:text-2xl sm:text-lg w-1/3"
                    onClick={handleSameCharacters}
                  >
                    Same Characters
                  </button>
                </div>
              )}
              <div className="flex justify-center">
                <button
                  className="mb-4 mx-5 p-4 border border-mpprimary rounded-lg py-2.5 text-center lg:text-2xl sm:text-lg w-1/3"
                  onClick={handleResetCharacters}
                >
                  Reset picks
                </button>
                <button
                  className="mb-4 mx-5 p-4 text-mpsecondary border border-mpprimary bg-mpprimary rounded-lg py-2.5 text-center lg:text-2xl sm:text-lg w-1/3"
                  onClick={handleCharacterSelect}
                >
                  Confirm
                </button>
              </div>
              <div className="character-select flex flex-wrap items-start">
                <CharacterSelect
                  player={1}
                  playerName={player1Name}
                  character={character1}
                  setCharacter={setCharacter1}
                  allCharacters={allCharacters}
                ></CharacterSelect>
                <CharacterSelect
                  player={2}
                  playerName={player2Name}
                  character={character2}
                  setCharacter={setCharacter2}
                  allCharacters={allCharacters}
                ></CharacterSelect>
              </div>
            </div>
          </>
        )}
        {charactersChosen && (
          <StageBanner
            gameNumber={gameNumber}
            stages={stages}
            setSelectedStage={setSelectedStage}
            bannedStages={bannedStages}
            setBannedStages={setBannedStages}
          ></StageBanner>
        )}
      </div>
    </div>
  );
};

export default Counterpick;

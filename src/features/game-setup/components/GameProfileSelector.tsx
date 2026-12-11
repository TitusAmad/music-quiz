import { useState } from "react";

import { GAME_SETUP_OPTIONS } from "../utils/defaultGameConfig";
import type { GameDifficulty } from "../types/gameProfile";

interface Props {
  profile: GameDifficulty;
  questionCount: number;
  timePerQuestion: number;

  onProfileChange: (profile: GameDifficulty) => void;
  onQuestionCountChange: (value: number) => void;
  onTimePerQuestionChange: (value: number) => void;
}

const profiles: {
  value: GameDifficulty;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "easy",
    title: "Easy",
    description: "Pour jouer sans pression.",
    icon: "😊",
  },
  {
    value: "normal",
    title: "Normal",
    description: "Un bon équilibre.",
    icon: "🧠",
  },
  {
    value: "expert",
    title: "Expert",
    description: "Pour les connaisseurs.",
    icon: "🔥",
  },
];

export default function GameProfileSelector({
  profile,
  questionCount,
  timePerQuestion,
  onProfileChange,
  onQuestionCountChange,
  onTimePerQuestionChange,
}: Props) {
  const [showCustomization, setShowCustomization] = useState(false);

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-white font-semibold mb-3">Choisis ta difficulté</h3>

        <div className="grid grid-cols-3 gap-3">
          {profiles.map((item) => {
            const selected = profile === item.value;

            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onProfileChange(item.value)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "bg-purple-600/15 border-purple-500 ring-1 ring-purple-500/30"
                    : "bg-[#171721] border-white/10 hover:border-white/30"
                }`}
              >
                <div className="text-2xl mb-2">{item.icon}</div>

                <p className="text-white font-semibold">{item.title}</p>

                <p className="text-gray-400 text-xs mt-1">{item.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#20202B] border border-white/10 rounded-xl p-4 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Nombre de questions</span>
          <span className="text-white font-semibold">{questionCount}</span>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Temps par question</span>
          <span className="text-white font-semibold">
            {timePerQuestion} secondes
          </span>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Types de questions</span>
          <span className="text-purple-400 font-medium">Automatiques</span>
        </div>

        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowCustomization((prev) => !prev)}
            aria-expanded={showCustomization}
            className="flex items-center justify-between w-full text-sm text-purple-400 hover:text-purple-300 transition"
          >
            <span>Personnaliser les paramètres</span>

            <span className="text-lg">{showCustomization ? "−" : "+"}</span>
          </button>

          {showCustomization && (
            <div className="space-y-4 pt-4">
              <div>
                <p className="text-white text-sm font-medium mb-2">
                  Nombre de questions
                </p>

                <div className="grid grid-cols-4 gap-2">
                  {GAME_SETUP_OPTIONS.questionCounts.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => onQuestionCountChange(count)}
                      className={`rounded-lg py-2 border text-sm transition ${
                        questionCount === count
                          ? "bg-purple-600 border-purple-500 text-white"
                          : "bg-[#171721] border-white/10 text-gray-400 hover:border-white/30"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-white text-sm font-medium mb-2">
                  Temps par question
                </p>

                <div className="grid grid-cols-4 gap-2">
                  {GAME_SETUP_OPTIONS.questionTimes.map((time) => (
                    <button
                      key={time}
                      type="button"
                      onClick={() => onTimePerQuestionChange(time)}
                      className={`rounded-lg py-2 border text-sm transition ${
                        timePerQuestion === time
                          ? "bg-purple-600 border-purple-500 text-white"
                          : "bg-[#171721] border-white/10 text-gray-400 hover:border-white/30"
                      }`}
                    >
                      {time}s
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

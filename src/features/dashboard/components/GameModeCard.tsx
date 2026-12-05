interface GameModeCardProps {
  title: string;
  description: string;
  icon: string;
  available: boolean;
  onClick?: () => void;
}

export default function GameModeCard({
  title,
  description,
  icon,
  available,
  onClick,
}: GameModeCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={!available}
      className={`
        group w-full text-left p-6 rounded-2xl border
        transition-all duration-300
        ${
          available
            ? "bg-[#171721] border-white/10 hover:border-purple-500/50 hover:bg-[#1D1D2A] hover:-translate-y-1"
            : "bg-[#171721]/50 border-white/5 opacity-60 cursor-not-allowed"
        }
      `}
    >
      <div className="flex items-start justify-between mb-5">
        <span className="text-4xl">{icon}</span>

        {!available && (
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white/10 text-gray-400">
            Bientôt disponible
          </span>
        )}
      </div>

      <h3 className="text-xl font-bold text-white mb-2">{title}</h3>

      <p className="text-gray-400 text-sm leading-relaxed">{description}</p>

      <div className="mt-6 flex items-center gap-2">
        <span
          className={`text-sm font-semibold ${
            available ? "text-purple-400" : "text-gray-500"
          }`}
        >
          {available ? "Jouer maintenant" : "Indisponible"}
        </span>

        {available && (
          <span className="text-purple-400 transition-transform group-hover:translate-x-1">
            →
          </span>
        )}
      </div>
    </button>
  );
}

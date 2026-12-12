export type SetupSection = "music" | "configuration" | "experience";

interface Props {
  activeSection: SetupSection;
  onChange: (section: SetupSection) => void;
}

const sections: {
  id: SetupSection;
  icon: string;
  label: string;
}[] = [
  { id: "music", icon: "🎵", label: "Musique" },
  { id: "configuration", icon: "⚙️", label: "Configuration" },
  { id: "experience", icon: "🎮", label: "Expérience" },
];

export default function GameSetupNavigation({
  activeSection,
  onChange,
}: Props) {
  return (
    <nav className="grid grid-cols-3 gap-2">
      {sections.map((section) => {
        const isActive = activeSection === section.id;

        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onChange(section.id)}
            aria-current={isActive ? "page" : undefined}
            className={`
              flex flex-col sm:flex-row items-center justify-center
              gap-2 rounded-xl py-3 px-2 border
              font-semibold text-sm transition-all duration-200
              ${
                isActive
                  ? "bg-purple-600 border-purple-500 text-white"
                  : "bg-[#0D0D14] border-white/10 text-gray-400 hover:text-white hover:border-purple-500/40"
              }
            `}
          >
            <span className="text-xl">{section.icon}</span>
            <span>{section.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

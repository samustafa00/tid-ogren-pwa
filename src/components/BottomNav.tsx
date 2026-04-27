import { Award, Database, ListChecks, Map, Trophy } from "lucide-react";

export type AppPage = "home" | "tasks" | "score" | "data";

interface BottomNavProps {
  active: AppPage;
  onNavigate: (page: AppPage) => void;
}

export function BottomNav({ active, onNavigate }: BottomNavProps) {
  const items = [
    { id: "home" as const, label: "Ünite", icon: Map },
    { id: "tasks" as const, label: "Görev", icon: ListChecks },
    { id: "score" as const, label: "Skor", icon: Trophy },
    { id: "data" as const, label: "Veri", icon: Database }
  ];

  return (
    <nav className="bottom-nav" aria-label="Alt gezinme">
      {items.map((item) => {
        const Icon = item.icon === Trophy ? Award : item.icon;
        return (
          <button
            key={item.id}
            className={active === item.id ? "active" : ""}
            onClick={() => onNavigate(item.id)}
          >
            <Icon size={20} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

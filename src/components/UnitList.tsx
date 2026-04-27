import { BookOpen, ChevronRight } from "lucide-react";
import type { LessonUnit } from "../types/dataset";

interface UnitListProps {
  units: LessonUnit[];
  onSelect: (unit: LessonUnit) => void;
}

export function UnitList({ units, onSelect }: UnitListProps) {
  return (
    <div className="unit-list">
      {units.map((unit) => (
        <button
          key={unit.id}
          className={`unit-row ${unit.isEmpty ? "disabled" : ""}`}
          onClick={() => onSelect(unit)}
          disabled={unit.isEmpty}
        >
          <span className="unit-icon">
            <BookOpen size={20} />
          </span>
          <span className="unit-copy">
            <strong>{unit.title}</strong>
            <small>{unit.isEmpty ? "Bu ünite için veri henüz yok" : `${unit.words.length} işaret`}</small>
          </span>
          <ChevronRight size={20} />
        </button>
      ))}
    </div>
  );
}

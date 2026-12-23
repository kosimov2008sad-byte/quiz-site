import type { LevelProgress as LevelProgressType } from "@/lib/api";

export function LevelProgressCard({ progress }: { progress: LevelProgressType }) {
  const pct = Math.min(100, (progress.xpIntoLevel / progress.xpSpan) * 100);
  return (
    <div className="rounded-[24px] bg-header p-5 text-white">
      <div className="flex items-center justify-between">
        <span>
          Уровень {progress.level} · {progress.levelName}
        </span>
        <span className="rounded-full bg-lime px-2 py-1 text-xs font-bold text-ink">{progress.xpTotal} XP</span>
      </div>
      <div className="mt-4 h-2 rounded-full bg-white/20">
        <div className="h-2 rounded-full bg-teal" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-white/70">Ещё {progress.xpToNext} XP до следующего уровня</p>
    </div>
  );
}
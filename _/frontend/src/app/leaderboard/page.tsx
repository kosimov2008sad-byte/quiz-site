"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Shell } from "@/components/Shell";
import {
  getLeaderboard,
  getLeaderboardMe,
  type LeaderboardRow,
} from "@/lib/api";

type Period = "all" | "week";

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<Period>("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const [board, me] = await Promise.all([
        getLeaderboard({ period, search: search.trim() }),
        getLeaderboardMe(period),
      ]);
      if (cancelled) return;
      if ("error" in board) setRows([]);
      else setRows(board.items);
      setMyRank(me?.rank ?? null);
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [period, search]);

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold">Рейтинг участников</h1>
        <p className="mt-2 text-muted">Сортировка по XP и уровню.</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Tab active={period === "all"} onClick={() => setPeriod("all")}>
          За всё время
        </Tab>
        <Tab active={period === "week"} onClick={() => setPeriod("week")}>
          За неделю
        </Tab>
        {myRank ? (
          <span className="ml-auto rounded-full bg-mint px-3 py-1 text-sm font-semibold text-deep">
            Ваше место: {myRank}
          </span>
        ) : null}
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Поиск по псевдониму"
        className="mb-4 w-full max-w-md rounded-xl border border-line bg-card px-4 py-3"
      />

      {loading ? (
        <p className="text-muted">Загрузка…</p>
      ) : rows.length === 0 ? (
        <div className="mt-8">
          <p className="text-muted">Участников с XP пока нет.</p>
          <Link href="/" className="mt-4 inline-block rounded-xl bg-teal px-5 py-3 font-bold text-ink">
            На главную
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[28px] border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-header text-white">
              <tr>
                <th className="p-4">#</th>
                <th className="p-4">Участник</th>
                <th className="p-4">Уровень</th>
                <th className="p-4">XP</th>
                <th className="p-4">Стрик</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId} className="border-b border-line">
                  <td className="p-4 font-extrabold">{row.rank}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-soft font-bold">
                        {row.nickname[0]}
                      </span>
                      <span className="font-semibold">{row.nickname}</span>
                    </div>
                  </td>
                  <td className="p-4">{row.level}</td>
                  <td className="p-4 font-bold text-teal">{row.xp}</td>
                  <td className="p-4">{row.streakDays} дн.</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 text-sm text-muted">
        <Link href="/pin" className="font-bold text-teal">
          Войти по PIN
        </Link>{" "}
        или выберите квиз на главной.
      </p>
    </Shell>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2 text-sm font-semibold ${
        active ? "bg-header text-white" : "bg-soft text-ink"
      }`}
    >
      {children}
    </button>
  );
}
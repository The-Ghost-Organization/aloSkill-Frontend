"use client";

import { Gamepad2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  type AdminGameList,
  GAME_NAMES,
  gameApi,
  type GameKind,
} from "@/lib/gamification/playAndWin";
import { buttonClass, cardClass, EmptyRow, formatDateTime, Notice } from "../AdminUi";
import GameEditor from "./GameEditor";

const n = (v: number) => v.toLocaleString("en-US");

/**
 * Admin → Gamification → Homepage games: all five reward games with their
 * schedule, which one the homepage shows now, and an editor for the picked game.
 */
export default function HomepageGamesSettings() {
  const [list, setList] = useState<AdminGameList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<GameKind>("quiz");

  const load = useCallback(async () => {
    const r = await apiClient.get<AdminGameList>(gameApi.admin);
    if (r.success && r.data) {
      setList(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load the homepage games.");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const status = (g: AdminGameList["games"][number]) => {
    if (g.live) return { text: "Live", tone: "bg-emerald-500/10 text-emerald-400" };
    if (!g.isEnabled) return { text: "Off", tone: "bg-slate-800 text-slate-400" };
    if (g.setupProblem) return { text: "Needs setup", tone: "bg-red-500/10 text-red-400" };
    if (g.startsAt && new Date(g.startsAt) > new Date())
      return { text: "Scheduled", tone: "bg-blue-500/10 text-blue-400" };
    return { text: "Ended", tone: "bg-amber-500/10 text-amber-400" };
  };

  return (
    <>
      <section className={`${cardClass} mb-4 overflow-x-auto p-5`}>
        <h3 className='flex items-center gap-2 font-semibold text-slate-100'>
          <Gamepad2
            size={16}
            className='text-orange-400'
          />{" "}
          Homepage games
        </h3>
        <p className='mt-1 max-w-3xl text-xs text-slate-400'>
          Switch games on for an occasion with start and end dates. The homepage shows one game at a
          time: the live game with the highest priority. Each game has its own prizes, and an
          account can play each game once per round.
        </p>
        {error && <Notice tone='error'>{error}</Notice>}
        {!list && !error && <EmptyRow>Loading games…</EmptyRow>}
        {list && (
          <>
            <p className='mt-3 text-sm text-slate-300'>
              On the homepage now:{" "}
              <span className='font-semibold text-orange-400'>
                {list.onHomepage ? GAME_NAMES[list.onHomepage] : "nothing (no game is live)"}
              </span>
            </p>
            <table className='mt-3 w-full min-w-[760px] text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='py-2 pr-3 font-medium'>Game</th>
                  <th className='px-3 py-2 font-medium'>Status</th>
                  <th className='px-3 py-2 font-medium'>Starts</th>
                  <th className='px-3 py-2 font-medium'>Ends</th>
                  <th className='px-3 py-2 text-right font-medium'>Priority</th>
                  <th className='px-3 py-2 text-right font-medium'>Plays</th>
                  <th className='px-3 py-2 text-right font-medium'>Coupons used</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.games.map(g => {
                  const st = status(g);
                  return (
                    <tr
                      key={g.game}
                      className={`border-b border-slate-800/70 last:border-0 ${editing === g.game ? "bg-slate-800/40" : ""}`}
                    >
                      <td className='py-2 pr-3'>
                        <div className='text-slate-100'>{GAME_NAMES[g.game]}</div>
                        <div className='text-xs text-slate-500'>{g.title}</div>
                      </td>
                      <td className='px-3 py-2'>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${st.tone}`}
                        >
                          {st.text}
                        </span>
                      </td>
                      <td className='px-3 py-2 text-xs text-slate-400'>
                        {g.startsAt ? formatDateTime(g.startsAt) : "—"}
                      </td>
                      <td className='px-3 py-2 text-xs text-slate-400'>
                        {g.endsAt ? formatDateTime(g.endsAt) : "—"}
                      </td>
                      <td className='px-3 py-2 text-right tabular-nums text-slate-300'>
                        {g.priority}
                      </td>
                      <td className='px-3 py-2 text-right tabular-nums text-slate-300'>
                        {n(g.plays)}
                      </td>
                      <td className='px-3 py-2 text-right tabular-nums text-slate-300'>
                        {n(g.couponsUsed)}
                      </td>
                      <td className='py-2 pl-3 text-right'>
                        <button
                          type='button'
                          className={buttonClass.ghost}
                          aria-pressed={editing === g.game}
                          onClick={() => setEditing(g.game)}
                        >
                          {editing === g.game ? "Editing" : "Edit"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </section>
      <GameEditor
        key={editing}
        kind={editing}
        onSaved={() => void load()}
      />
    </>
  );
}

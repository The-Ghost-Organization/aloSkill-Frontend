"use client";

import { Gift, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  type AdminGame,
  type AdminPrize,
  type AdminQuestion,
  type CouponScope,
  GAME_NAMES,
  gameApi,
  type GameKind,
  prizeChances,
} from "@/lib/gamification/playAndWin";
import { buttonClass, cardClass, EmptyRow, inputClass, Notice, StatTile } from "../AdminUi";

type Form = Pick<
  AdminGame,
  | "isEnabled"
  | "title"
  | "subtitle"
  | "validHours"
  | "firstPurchaseOnly"
  | "priority"
  | "questions"
  | "prizes"
> & { startsAt: string; endsAt: string };

/** ISO time to the value of a datetime-local input (the admin's own time zone), and back. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

const SCORE_LABEL: Record<GameKind, string> = {
  quiz: "Correct needed",
  founder: "Stars needed",
  dokan: "Stars needed",
  mela: "Stars needed",
  wheel: "—",
};

const SCOPES: { value: CouponScope; label: string }[] = [
  { value: "ALL", label: "Anything" },
  { value: "COURSES", label: "Courses" },
  { value: "BOOKS", label: "Books" },
  { value: "PRODUCTS", label: "Products" },
];

const newId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const n = (v: number) => v.toLocaleString("en-US");
const pct = (v: number) => `${v.toFixed(v > 0 && v < 1 ? 1 : 0)}%`;
const toNumber = (v: string) => (v.trim() === "" ? null : Math.max(0, Number(v)));

/**
 * Admin → Gamification → Homepage games: one game's schedule, words, prizes
 * and odds, and how it converts. Prizes become one-time coupons that only the
 * winner can use. Only the quiz has editable questions.
 */
export default function GameEditor({ kind, onSaved }: { kind: GameKind; onSaved: () => void }) {
  const [game, setGame] = useState<AdminGame | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRound, setConfirmRound] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<AdminGame>(gameApi.adminGame(kind));
    if (!r.success || !r.data) {
      setError(r.message ?? "Could not load the game.");
      return;
    }
    const d = r.data;
    setGame(d);
    setForm({
      isEnabled: d.isEnabled,
      title: d.title,
      subtitle: d.subtitle,
      validHours: d.validHours,
      firstPurchaseOnly: d.firstPurchaseOnly,
      priority: d.priority,
      startsAt: toLocalInput(d.startsAt),
      endsAt: toLocalInput(d.endsAt),
      questions: d.questions,
      prizes: d.prizes,
    });
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const chances = useMemo(
    () =>
      form
        ? {
            lowest: prizeChances(form.prizes, 0),
            highest: prizeChances(
              form.prizes,
              kind === "quiz" ? form.questions.length : (game?.maxScore ?? 0)
            ),
          }
        : null,
    [form, kind, game?.maxScore]
  );

  if (!form || !game) {
    return (
      <section className={`${cardClass} mb-6 p-5`}>
        {error ? (
          <Notice tone='error'>{error}</Notice>
        ) : (
          <EmptyRow>Loading {GAME_NAMES[kind]}…</EmptyRow>
        )}
      </section>
    );
  }

  const setQuestion = (i: number, patch: Partial<AdminQuestion>) =>
    setForm({
      ...form,
      questions: form.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)),
    });
  const setPrize = (i: number, patch: Partial<AdminPrize>) =>
    setForm({ ...form, prizes: form.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });

  const save = async () => {
    setSaving(true);
    const { startsAt, endsAt, questions, ...rest } = form;
    const r = await apiClient.put<AdminGame>(gameApi.adminGame(kind), {
      ...rest,
      ...(kind === "quiz" ? { questions } : {}),
      startsAt: fromLocalInput(startsAt),
      endsAt: fromLocalInput(endsAt),
    });
    setSaving(false);
    if (!r.success) {
      setError(r.message ?? "Could not save the game.");
      setNotice(null);
      return;
    }
    setError(null);
    setNotice(
      form.isEnabled
        ? "Saved. The game is on; it shows on the homepage while it is inside its dates and has the highest priority."
        : "Saved. The game is switched off."
    );
    void load();
    onSaved();
  };

  const newRound = async () => {
    setConfirmRound(false);
    const r = await apiClient.post<AdminGame>(gameApi.adminRound(kind), {});
    if (!r.success) {
      setError(r.message ?? "Could not start a new round.");
      return;
    }
    setError(null);
    setNotice(
      "New round started. Everyone can play once more; coupons already won stay valid until they expire."
    );
    void load();
  };

  const s = game.stats;
  const conversion = s.playsThisRound ? (s.couponsUsedThisRound / s.playsThisRound) * 100 : 0;

  return (
    <section className={`${cardClass} mb-6 p-5`}>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h3 className='flex items-center gap-2 font-semibold text-slate-100'>
            <Gift
              size={16}
              className='text-orange-400'
            />{" "}
            {GAME_NAMES[kind]}
          </h3>
          <p className='mt-1 max-w-2xl text-xs text-slate-400'>
            {kind === "quiz"
              ? "Visitors answer a short quiz. More correct answers add bigger prizes to the draw."
              : kind === "wheel"
                ? "Visitors spin a wheel after signing in. Weights set how often each segment comes up."
                : "Visitors make 5 business decisions in a short Bangla story. Their score earns 0 to 3 stars; more stars add bigger prizes to the draw."}{" "}
            Everyone signs in to unlock a personal, one-time coupon. Round {game.round}.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            game.live
              ? "bg-emerald-500/10 text-emerald-400"
              : game.isEnabled
                ? "bg-amber-500/10 text-amber-400"
                : "bg-slate-800 text-slate-400"
          }`}
        >
          {game.live ? "Live now" : game.isEnabled ? "Scheduled / not live" : "Off"}
        </span>
      </div>

      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}
      {game.setupProblem && <Notice tone='info'>{game.setupProblem}</Notice>}

      <div className='mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatTile
          label='Plays this round'
          value={n(s.playsThisRound)}
          tone='text-orange-400'
        />
        <StatTile
          label='Coupons used this round'
          value={`${n(s.couponsUsedThisRound)} (${pct(conversion)})`}
          tone='text-emerald-400'
        />
        <StatTile
          label='Plays, all rounds'
          value={n(s.plays)}
        />
        <StatTile
          label='Discount given, all rounds'
          value={`৳${n(s.discountGiven)}`}
          tone='text-emerald-400'
        />
      </div>

      <div className='grid gap-3 lg:grid-cols-2'>
        <label className='flex cursor-pointer items-center gap-2 text-sm text-slate-300'>
          <input
            type='checkbox'
            checked={form.isEnabled}
            onChange={e => setForm({ ...form, isEnabled: e.target.checked })}
            className='accent-orange-500'
          />
          Game is on (shows on the homepage inside its dates)
        </label>
        <label className='flex cursor-pointer items-center gap-2 text-sm text-slate-300'>
          <input
            type='checkbox'
            checked={form.firstPurchaseOnly}
            onChange={e => setForm({ ...form, firstPurchaseOnly: e.target.checked })}
            className='accent-orange-500'
          />
          First-time buyers only (prize works on a first purchase)
        </label>
        <label className='grid gap-1 text-xs text-slate-400'>
          Headline
          <input
            className={inputClass}
            maxLength={80}
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
          />
        </label>
        <label className='grid gap-1 text-xs text-slate-400'>
          Prize valid for (hours)
          <input
            className={inputClass}
            type='number'
            min={1}
            max={2160}
            value={form.validHours}
            onChange={e =>
              setForm({ ...form, validHours: Math.max(1, Math.floor(Number(e.target.value) || 1)) })
            }
          />
        </label>
        <label className='grid gap-1 text-xs text-slate-400'>
          Starts (leave empty to start now)
          <input
            className={inputClass}
            type='datetime-local'
            value={form.startsAt}
            onChange={e => setForm({ ...form, startsAt: e.target.value })}
          />
        </label>
        <label className='grid gap-1 text-xs text-slate-400'>
          Ends (leave empty to run until switched off)
          <input
            className={inputClass}
            type='datetime-local'
            value={form.endsAt}
            onChange={e => setForm({ ...form, endsAt: e.target.value })}
          />
        </label>
        <label className='grid gap-1 text-xs text-slate-400'>
          Priority (0-100; when games overlap, the highest shows)
          <input
            className={inputClass}
            type='number'
            min={0}
            max={100}
            value={form.priority}
            onChange={e =>
              setForm({
                ...form,
                priority: Math.min(100, Math.max(0, Math.floor(Number(e.target.value) || 0))),
              })
            }
          />
        </label>
        <label className='grid gap-1 text-xs text-slate-400 lg:col-span-2'>
          Text under the headline
          <input
            className={inputClass}
            maxLength={200}
            value={form.subtitle}
            onChange={e => setForm({ ...form, subtitle: e.target.value })}
          />
        </label>
      </div>

      {game.story && (
        <div className='mt-6 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs text-slate-400'>
          <p className='mb-1 font-semibold text-slate-200'>Story content is built in</p>
          Score needed for 1, 2 and 3 stars: {game.story.stars.map(n).join(" / ")}. Player types:{" "}
          {Object.values(game.story.types)
            .map(t => t.title)
            .join(", ")}
          .
        </div>
      )}

      {kind === "quiz" && (
        <>
          <h4 className='mb-2 mt-6 text-sm font-semibold text-slate-200'>Questions</h4>
          <div className='grid gap-3'>
            {form.questions.map((q, i) => (
              <div
                key={q.id}
                className='rounded-xl border border-slate-800 bg-slate-950/50 p-3'
              >
                <div className='flex items-center gap-2'>
                  <span className='font-mono text-xs text-slate-500'>Q{i + 1}</span>
                  <input
                    className={`${inputClass} flex-1`}
                    placeholder='Question'
                    maxLength={200}
                    value={q.prompt}
                    onChange={e => setQuestion(i, { prompt: e.target.value })}
                  />
                  <button
                    type='button'
                    className={buttonClass.danger}
                    disabled={form.questions.length <= 1}
                    onClick={() =>
                      setForm({ ...form, questions: form.questions.filter((_, k) => k !== i) })
                    }
                    aria-label={`Remove question ${i + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className='mt-2 grid gap-2 sm:grid-cols-2'>
                  {q.options.map((option, k) => (
                    <div
                      key={k}
                      className='flex items-center gap-2'
                    >
                      <input
                        type='radio'
                        name={`answer-${q.id}`}
                        checked={q.answer === k}
                        onChange={() => setQuestion(i, { answer: k })}
                        className='accent-emerald-500'
                        aria-label={`Option ${k + 1} is correct`}
                        title='Correct answer'
                      />
                      <input
                        className={`${inputClass} flex-1`}
                        placeholder={`Option ${k + 1}`}
                        maxLength={100}
                        value={option}
                        onChange={e =>
                          setQuestion(i, {
                            options: q.options.map((o, j) => (j === k ? e.target.value : o)),
                          })
                        }
                      />
                      {q.options.length > 2 && (
                        <button
                          type='button'
                          className={buttonClass.ghost}
                          onClick={() =>
                            setQuestion(i, {
                              options: q.options.filter((_, j) => j !== k),
                              answer: q.answer === k ? 0 : q.answer > k ? q.answer - 1 : q.answer,
                            })
                          }
                          aria-label={`Remove option ${k + 1}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {q.options.length < 4 && (
                  <button
                    type='button'
                    className={`${buttonClass.ghost} mt-2`}
                    onClick={() => setQuestion(i, { options: [...q.options, ""] })}
                  >
                    <Plus size={12} /> Option
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type='button'
            className={`${buttonClass.ghost} mt-2`}
            disabled={form.questions.length >= 10}
            onClick={() =>
              setForm({
                ...form,
                questions: [
                  ...form.questions,
                  { id: newId("q"), prompt: "", options: ["", ""], answer: 0 },
                ],
              })
            }
          >
            <Plus size={12} /> Question
          </button>
          <p className='mt-1 text-xs text-slate-500'>
            Keep it to 3 to 5 easy questions. The green dot marks the correct answer.
          </p>
        </>
      )}

      <h4 className='mb-2 mt-6 text-sm font-semibold text-slate-200'>Prizes and odds</h4>
      <div className='overflow-x-auto'>
        <table className='w-full min-w-[900px] text-left text-sm'>
          <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
            <tr>
              <th className='py-2 pr-2 font-medium'>Prize name</th>
              <th className='px-2 py-2 font-medium'>Discount</th>
              <th className='px-2 py-2 font-medium'>Cap ৳</th>
              <th className='px-2 py-2 font-medium'>Min order ৳</th>
              <th className='px-2 py-2 font-medium'>On</th>
              <th className='px-2 py-2 font-medium'>Weight</th>
              <th className='px-2 py-2 font-medium'>{SCORE_LABEL[kind]}</th>
              <th className='px-2 py-2 text-right font-medium'>
                {kind === "wheel" ? "Chance" : "Chance lowest / best score"}
              </th>
              <th className='py-2 pl-2 text-right font-medium'>Won / used</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {form.prizes.map((p, i) => {
              const stat = s.byPrize.find(b => b.prizeId === p.id);
              return (
                <tr
                  key={p.id}
                  className='border-b border-slate-800/70 align-middle last:border-0'
                >
                  <td className='py-2 pr-2'>
                    <input
                      className={`${inputClass} w-44`}
                      maxLength={60}
                      value={p.label}
                      onChange={e => setPrize(i, { label: e.target.value })}
                    />
                  </td>
                  <td className='px-2 py-2'>
                    <div className='flex gap-1'>
                      <input
                        className={`${inputClass} w-20 text-right`}
                        type='number'
                        min={1}
                        value={p.discountValue}
                        onChange={e =>
                          setPrize(i, { discountValue: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                      <select
                        className={inputClass}
                        value={p.discountType}
                        onChange={e =>
                          setPrize(i, {
                            discountType: e.target.value as AdminPrize["discountType"],
                          })
                        }
                      >
                        <option value='PERCENT'>%</option>
                        <option value='FIXED'>৳</option>
                      </select>
                    </div>
                  </td>
                  <td className='px-2 py-2'>
                    <input
                      className={`${inputClass} w-24 text-right`}
                      type='number'
                      min={1}
                      placeholder='None'
                      disabled={p.discountType === "FIXED"}
                      value={p.discountType === "FIXED" ? "" : (p.maxDiscount ?? "")}
                      onChange={e => setPrize(i, { maxDiscount: toNumber(e.target.value) })}
                    />
                  </td>
                  <td className='px-2 py-2'>
                    <input
                      className={`${inputClass} w-24 text-right`}
                      type='number'
                      min={1}
                      placeholder='None'
                      value={p.minOrderAmount ?? ""}
                      onChange={e => setPrize(i, { minOrderAmount: toNumber(e.target.value) })}
                    />
                  </td>
                  <td className='px-2 py-2'>
                    <select
                      className={inputClass}
                      value={p.scope}
                      onChange={e => setPrize(i, { scope: e.target.value as CouponScope })}
                    >
                      {SCOPES.map(o => (
                        <option
                          key={o.value}
                          value={o.value}
                        >
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className='px-2 py-2'>
                    <input
                      className={`${inputClass} w-20 text-right`}
                      type='number'
                      min={0}
                      max={1000}
                      value={p.weight}
                      onChange={e =>
                        setPrize(i, {
                          weight: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </td>
                  <td className='px-2 py-2'>
                    <input
                      className={`${inputClass} w-16 text-right`}
                      type='number'
                      min={0}
                      max={kind === "quiz" ? form.questions.length : game.maxScore}
                      disabled={kind === "wheel"}
                      value={p.minCorrect}
                      onChange={e =>
                        setPrize(i, {
                          minCorrect: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </td>
                  <td className='px-2 py-2 text-right tabular-nums text-slate-300'>
                    {kind === "wheel"
                      ? pct(chances?.lowest.get(p.id) ?? 0)
                      : `${pct(chances?.lowest.get(p.id) ?? 0)} / ${pct(chances?.highest.get(p.id) ?? 0)}`}
                  </td>
                  <td className='py-2 pl-2 text-right tabular-nums text-slate-400'>
                    {n(stat?.won ?? 0)} / {n(stat?.used ?? 0)}
                  </td>
                  <td className='py-2 pl-2 text-right'>
                    <button
                      type='button'
                      className={buttonClass.danger}
                      disabled={form.prizes.length <= 1}
                      onClick={() =>
                        setForm({ ...form, prizes: form.prizes.filter((_, k) => k !== i) })
                      }
                      aria-label={`Remove ${p.label}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button
        type='button'
        className={`${buttonClass.ghost} mt-2`}
        disabled={form.prizes.length >= 8}
        onClick={() =>
          setForm({
            ...form,
            prizes: [
              ...form.prizes,
              {
                id: newId("p"),
                label: "New prize",
                discountType: "PERCENT",
                discountValue: 10,
                maxDiscount: 500,
                minOrderAmount: null,
                scope: "COURSES",
                weight: 10,
                minCorrect: 0,
              },
            ],
          })
        }
      >
        <Plus size={12} /> Prize
      </button>
      <p className='mt-1 text-xs text-slate-500'>
        A player is in the draw for every prize whose score needed (correct answers or stars) they reach; weight
        sets the relative chance. Keep at least one prize at 0 so everyone wins. Prizes are
        platform-funded, single-use and only usable by the winner. Won / used counts are for this
        round.
      </p>

      <div className='mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4'>
        {confirmRound ? (
          <div className='flex items-center gap-2 text-xs text-slate-300'>
            Let everyone play again?
            <button
              type='button'
              className={buttonClass.danger}
              onClick={() => void newRound()}
            >
              Yes, start round {game.round + 1}
            </button>
            <button
              type='button'
              className={buttonClass.ghost}
              onClick={() => setConfirmRound(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type='button'
            className={buttonClass.ghost}
            onClick={() => setConfirmRound(true)}
          >
            <RotateCcw size={13} /> Start a new round
          </button>
        )}
        <button
          type='button'
          disabled={saving}
          onClick={() => void save()}
          className={buttonClass.primary}
        >
          <Save size={13} /> {saving ? "Saving…" : "Save game"}
        </button>
      </div>
    </section>
  );
}

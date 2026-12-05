"use client";

import { Gift, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  type AdminGame,
  type AdminPrize,
  type AdminQuestion,
  type CouponScope,
  prizeChances,
} from "@/lib/gamification/playAndWin";
import { buttonClass, cardClass, EmptyRow, inputClass, Notice, StatTile } from "../AdminUi";

type Form = Pick<
  AdminGame,
  "isEnabled" | "title" | "subtitle" | "validHours" | "firstPurchaseOnly" | "questions" | "prizes"
>;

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
 * Admin → Gamification → "Play & win": the homepage quiz, its prizes and odds,
 * and how it converts. Prizes become one-time coupons that only the winner can use.
 */
export default function PlayAndWinSettings() {
  const [game, setGame] = useState<AdminGame | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRound, setConfirmRound] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<AdminGame>("/gamification/admin/play");
    if (!r.success || !r.data) {
      setError(r.message ?? "Could not load the Play & win game.");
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
      questions: d.questions,
      prizes: d.prizes,
    });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const chances = useMemo(
    () =>
      form
        ? {
            lowest: prizeChances(form.prizes, 0),
            highest: prizeChances(form.prizes, form.questions.length),
          }
        : null,
    [form]
  );

  if (!form || !game) {
    return (
      <section className={`${cardClass} mb-6 p-5`}>
        {error ? (
          <Notice tone='error'>{error}</Notice>
        ) : (
          <EmptyRow>Loading Play &amp; win…</EmptyRow>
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
    const r = await apiClient.put<AdminGame>("/gamification/admin/play", form);
    setSaving(false);
    if (!r.success) {
      setError(r.message ?? "Could not save the game.");
      setNotice(null);
      return;
    }
    setError(null);
    setNotice(
      form.isEnabled
        ? "Saved. The game is live on the homepage."
        : "Saved. The game is switched off."
    );
    void load();
  };

  const newRound = async () => {
    setConfirmRound(false);
    const r = await apiClient.post<AdminGame>("/gamification/admin/play/new-round", {});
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
            Play &amp; win (homepage quiz)
          </h3>
          <p className='mt-1 max-w-2xl text-xs text-slate-400'>
            Visitors answer a short quiz and sign in to unlock a personal, one-time discount coupon.
            Every player wins something; more correct answers add bigger prizes to the draw. Round{" "}
            {game.round}.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            game.isEnabled ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-800 text-slate-400"
          }`}
        >
          {game.isEnabled ? "Live" : "Off"}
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
          Show the game on the homepage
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
              <th className='px-2 py-2 font-medium'>Correct needed</th>
              <th className='px-2 py-2 text-right font-medium'>Chance 0 / all right</th>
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
                      max={form.questions.length}
                      value={p.minCorrect}
                      onChange={e =>
                        setPrize(i, {
                          minCorrect: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </td>
                  <td className='px-2 py-2 text-right tabular-nums text-slate-300'>
                    {pct(chances?.lowest.get(p.id) ?? 0)} / {pct(chances?.highest.get(p.id) ?? 0)}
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
        A player is in the draw for every prize whose &quot;correct needed&quot; they reach; weight
        sets the relative chance. Keep at least one prize at 0 correct so everyone wins. Prizes are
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

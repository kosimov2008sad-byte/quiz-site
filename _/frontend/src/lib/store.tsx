"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { demoAccount, events, questionBank } from "./data";
import type {
  Account,
  AppState,
  Attempt,
  GameEvent,
  Question,
  TeamStatus,
} from "./types";

const KEY = "vr-concept-state";

function literacySeed(): Attempt {
  const answers: Record<string, string[]> = {};
  questionBank.literacy.slice(0, 6).forEach((question, index) => {
    answers[question.id] = [index % 5 === 0 ? "Б" : "А"];
  });
  const correctCount = Object.values(answers).filter((value) => value[0] === "А").length;
  return {
    eventId: "literacy",
    answers,
    correctCount,
    score: correctCount * 100,
    seconds: 240,
    finished: false,
    index: 6,
  };
}

const initialState: AppState = {
  users: [demoAccount],
  currentUserId: null,
  registrations: { demo: ["vr", "engineering"] },
  attempts: { "demo:literacy": literacySeed() },
  drafts: {},
  draftSavedAt: { vr: "14:32" },
  published: { vr: true, literacy: true, safety: true, science: true, logic: true },
  teamStatus: { vector: "approved", orbit: "pending", impulse: "pending" },
  extraEvents: [],
  sound: true,
  effects: true,
  xp: 800,
};

type Store = AppState & {
  ready: boolean;
  user: Account | null;
  allEvents: GameEvent[];
  login: (email: string, password: string) => string | null;
  register: (account: Omit<Account, "id">) => string | null;
  logout: () => void;
  registerForEvent: (eventId: string) => void;
  isRegistered: (eventId: string) => boolean;
  questionsFor: (eventId: string) => Question[];
  getAttempt: (eventId: string) => Attempt | undefined;
  answerQuestion: (eventId: string, question: Question, selected: string[], elapsed: number) => void;
  finishAttempt: (eventId: string) => void;
  restartAttempt: (eventId: string) => void;
  updateQuestion: (eventId: string, question: Question) => void;
  addQuestion: (eventId: string) => void;
  duplicateQuestion: (eventId: string, questionId: string) => void;
  removeQuestion: (eventId: string, questionId: string) => void;
  saveDraft: (eventId: string) => void;
  publish: (eventId: string) => void;
  setTeamStatus: (id: string, status: TeamStatus) => void;
  createFromTemplate: (format: GameEvent["format"]) => string;
  setSound: (value: boolean) => void;
  setEffects: (value: boolean) => void;
  reset: () => void;
};

const StoreContext = createContext<Store | null>(null);

function playTone(frequency: number) {
  const audio = new window.AudioContext();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.value = 0.04;
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.08);
  window.setTimeout(() => void audio.close(), 200);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AppState;
        setState({ ...initialState, ...parsed, users: parsed.users?.length ? parsed.users : initialState.users });
      } catch {
        setState(initialState);
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, ready]);

  const api = useMemo<Store>(() => {
    const user = state.users.find((item) => item.id === state.currentUserId) ?? null;
    const allEvents = [...events, ...state.extraEvents];

    function attemptKey(eventId: string) {
      return `${state.currentUserId ?? "guest"}:${eventId}`;
    }

    return {
      ...state,
      ready,
      user,
      allEvents,
      login: (email, password) => {
        const found = state.users.find(
          (item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password,
        );
        if (!found) return "Неверный email или пароль.";
        setState((current) => ({ ...current, currentUserId: found.id }));
        return null;
      },
      register: (account) => {
        if (state.users.some((item) => item.email.toLowerCase() === account.email.toLowerCase())) {
          return "Аккаунт с таким email уже есть. Войди по почте.";
        }
        const created: Account = { ...account, id: crypto.randomUUID() };
        setState((current) => ({
          ...current,
          users: [...current.users, created],
          currentUserId: created.id,
        }));
        return null;
      },
      logout: () => setState((current) => ({ ...current, currentUserId: null })),
      registerForEvent: (eventId) => {
        if (!state.currentUserId) return;
        setState((current) => {
          const id = current.currentUserId ?? "";
          const list = new Set(current.registrations[id] ?? []);
          list.add(eventId);
          return { ...current, registrations: { ...current.registrations, [id]: [...list] } };
        });
      },
      isRegistered: (eventId) => {
        if (!state.currentUserId) return false;
        return (state.registrations[state.currentUserId] ?? []).includes(eventId);
      },
      questionsFor: (eventId) => state.drafts[eventId] ?? questionBank[eventId] ?? questionBank.vr,
      getAttempt: (eventId) => state.attempts[attemptKey(eventId)],
      answerQuestion: (eventId, question, selected, elapsed) => {
        if (!state.currentUserId) return;
        const key = attemptKey(eventId);
        setState((current) => {
          const previous = current.attempts[key] ?? {
            eventId,
            answers: {},
            correctCount: 0,
            score: 0,
            seconds: 0,
            finished: false,
            index: 0,
          };
          const correct =
            question.type === "text"
              ? selected[0]?.trim().toLowerCase() === question.correct[0]?.trim().toLowerCase()
              : [...selected].sort().join() === [...question.correct].sort().join();
          const answers = { ...previous.answers, [question.id]: selected };
          const already = previous.answers[question.id];
          const deltaCorrect = already ? 0 : correct ? 1 : 0;
          const deltaScore = already ? 0 : correct ? question.points : 0;
          return {
            ...current,
            attempts: {
              ...current.attempts,
              [key]: {
                ...previous,
                answers,
                correctCount: previous.correctCount + deltaCorrect,
                score: previous.score + deltaScore,
                seconds: previous.seconds + elapsed,
                index: Math.max(previous.index, previous.index + (already ? 0 : 1)),
              },
            },
          };
        });
      },
      finishAttempt: (eventId) => {
        const key = attemptKey(eventId);
        setState((current) => {
          const attempt = current.attempts[key];
          if (!attempt || attempt.finished) return current;
          return {
            ...current,
            xp: current.xp + attempt.score,
            attempts: {
              ...current.attempts,
              [key]: { ...attempt, finished: true },
            },
          };
        });
      },
      restartAttempt: (eventId) => {
        const key = attemptKey(eventId);
        setState((current) => {
          const next = { ...current.attempts };
          delete next[key];
          return { ...current, attempts: next };
        });
      },
      updateQuestion: (eventId, question) => {
        setState((current) => {
          const base = current.drafts[eventId] ?? questionBank[eventId] ?? [];
          return {
            ...current,
            drafts: {
              ...current.drafts,
              [eventId]: base.map((item) => (item.id === question.id ? question : item)),
            },
          };
        });
      },
      addQuestion: (eventId) => {
        setState((current) => {
          const base = current.drafts[eventId] ?? [...(questionBank[eventId] ?? [])];
          const index = base.length + 1;
          const question: Question = {
            id: crypto.randomUUID(),
            title: `Вопрос ${index}`,
            prompt: "Новый вопрос",
            type: "single",
            options: [
              { id: "А", label: "А", text: "Вариант А" },
              { id: "Б", label: "Б", text: "Вариант Б" },
              { id: "В", label: "В", text: "Вариант В" },
              { id: "Г", label: "Г", text: "Вариант Г" },
            ],
            correct: ["А"],
            explanation: "",
            seconds: 30,
            points: 100,
            hint: "",
          };
          return { ...current, drafts: { ...current.drafts, [eventId]: [...base, question] } };
        });
      },
      duplicateQuestion: (eventId, questionId) => {
        setState((current) => {
          const base = current.drafts[eventId] ?? [...(questionBank[eventId] ?? [])];
          const source = base.find((item) => item.id === questionId);
          if (!source) return current;
          const copy = { ...source, id: crypto.randomUUID(), title: `${source.title} (копия)` };
          const index = base.findIndex((item) => item.id === questionId);
          const next = [...base];
          next.splice(index + 1, 0, copy);
          return { ...current, drafts: { ...current.drafts, [eventId]: next } };
        });
      },
      removeQuestion: (eventId, questionId) => {
        setState((current) => {
          const base = current.drafts[eventId] ?? [...(questionBank[eventId] ?? [])];
          return {
            ...current,
            drafts: { ...current.drafts, [eventId]: base.filter((item) => item.id !== questionId) },
          };
        });
      },
      saveDraft: (eventId) => {
        const now = new Date();
        const stamp = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        setState((current) => ({
          ...current,
          draftSavedAt: { ...current.draftSavedAt, [eventId]: stamp },
          drafts: {
            ...current.drafts,
            [eventId]: current.drafts[eventId] ?? [...(questionBank[eventId] ?? [])],
          },
        }));
      },
      publish: (eventId) => {
        setState((current) => ({ ...current, published: { ...current.published, [eventId]: true } }));
      },
      setTeamStatus: (id, status) => {
        setState((current) => ({ ...current, teamStatus: { ...current.teamStatus, [id]: status } }));
      },
      createFromTemplate: (format) => {
        const id = crypto.randomUUID();
        const labels = {
          live: "Живой квиз",
          test: "Самостоятельный тест",
          team: "Командный турнир",
        } as const;
        const created: GameEvent = {
          id,
          title: "Новое мероприятие",
          format,
          formatLabel: labels[format],
          topic: "Технологии",
          dateLabel: "Дата не назначена",
          sortKey: "2026-12-01T12:00",
          details: "Черновик",
          audience: "Для всех",
          organizer: user?.name ?? "VR Concept",
          status: "open",
          statusLabel: "Черновик",
          cta: "Участвовать",
          year: "2026",
          blurb: "Черновик, созданный из шаблона.",
          long: "Опиши мероприятие, добавь вопросы и опубликуй, когда всё будет готово.",
          questions: 1,
          minutes: 10,
          attempts: 1,
          maxPoints: 100,
          when: "Черновик",
          timeRange: "время не задано",
          schedule: [{ time: "—", label: "Время появится после публикации" }],
          version: "Черновик",
          participantsLabel: "0",
          sessionStatus: "Черновик",
        };
        const question: Question = {
          id: crypto.randomUUID(),
          title: "Первый вопрос",
          prompt: "Сформулируй вопрос",
          type: "single",
          options: [
            { id: "А", label: "А", text: "Вариант А" },
            { id: "Б", label: "Б", text: "Вариант Б" },
          ],
          correct: ["А"],
          explanation: "",
          seconds: 30,
          points: 100,
          hint: "",
        };
        setState((current) => ({
          ...current,
          extraEvents: [created, ...current.extraEvents],
          drafts: { ...current.drafts, [id]: [question] },
        }));
        return id;
      },
      setSound: (value) => {
        setState((current) => ({ ...current, sound: value }));
        if (value) playTone(620);
      },
      setEffects: (value) => setState((current) => ({ ...current, effects: value })),
      reset: () => {
        window.localStorage.removeItem(KEY);
        setState(initialState);
      },
    };
  }, [ready, state]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Store missing");
  return store;
}

export function beep(enabled: boolean, frequency = 540) {
  if (!enabled) return;
  try {
    playTone(frequency);
  } catch {
    /* браузер может запретить звук до жеста */
  }
}

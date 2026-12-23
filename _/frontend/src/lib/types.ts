export type QuestionType = "single" | "multiple" | "text" | "match";

export type Option = {
  id: string;
  label: string;
  text: string;
};

export type Question = {
  id: string;
  title: string;
  prompt: string;
  type: QuestionType;
  options: Option[];
  correct: string[];
  explanation: string;
  seconds: number;
  points: number;
  hint: string;
};

export type EventFormat = "live" | "test" | "team";
export type EventStatus = "open" | "ready" | "invite" | "done";

export type GameEvent = {
  id: string;
  title: string;
  format: EventFormat;
  formatLabel: string;
  topic: string;
  dateLabel: string;
  sortKey: string;
  details: string;
  audience: string;
  organizer: string;
  status: EventStatus;
  statusLabel: string;
  cta: string;
  year: string;
  blurb: string;
  long: string;
  questions: number;
  minutes: number;
  attempts: number;
  maxPoints: number;
  pin?: string;
  registrationUntil?: string;
  when: string;
  timeRange: string;
  schedule: { time: string; label: string }[];
  version: string;
  participantsLabel: string;
  sessionStatus: string;
};

export type Account = {
  id: string;
  email: string;
  name: string;
  nickname: string;
  password: string;
  news: boolean;
};

export type Attempt = {
  eventId: string;
  answers: Record<string, string[]>;
  correctCount: number;
  score: number;
  seconds: number;
  finished: boolean;
  index: number;
};

export type TeamStatus = "pending" | "approved" | "rejected";

export type AppState = {
  users: Account[];
  currentUserId: string | null;
  registrations: Record<string, string[]>;
  attempts: Record<string, Attempt>;
  drafts: Record<string, Question[]>;
  draftSavedAt: Record<string, string>;
  published: Record<string, boolean>;
  teamStatus: Record<string, TeamStatus>;
  extraEvents: GameEvent[];
  sound: boolean;
  effects: boolean;
  xp: number;
};

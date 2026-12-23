const KEY = "vr-pin-ok:";

export function markPinVerified(quizId: string) {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(`${KEY}${quizId}`, "1");
}

export function isPinVerified(quizId: string) {
  if (typeof sessionStorage === "undefined") return false;
  return sessionStorage.getItem(`${KEY}${quizId}`) === "1";
}
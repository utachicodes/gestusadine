// "Value moments" gate growth prompts (install ask, #88): prompts only fire
// after the user has experienced core value instead of on a timer.
const COUNCIL_ANSWERS_KEY = 'xsd-council-answers';

export function councilAnswerCount(): number {
  try {
    return Number.parseInt(localStorage.getItem(COUNCIL_ANSWERS_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function recordCouncilAnswer() {
  try {
    localStorage.setItem(COUNCIL_ANSWERS_KEY, String(councilAnswerCount() + 1));
  } catch {
    /* private mode — prompt simply never escalates */
  }
  window.dispatchEvent(new Event('xsd-value-moment'));
}

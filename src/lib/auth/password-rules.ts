/**
 * Règles de complexité mot de passe — source unique client + serveur.
 */
export const PASSWORD_MIN_LENGTH = 10;

export type PasswordRuleId = "length" | "upper" | "lower" | "digit";

export type PasswordRuleCheck = {
  id: PasswordRuleId;
  label: string;
  met: boolean;
};

export type PasswordEvaluation = {
  rules: PasswordRuleCheck[];
  score: number;
  maxScore: number;
  valid: boolean;
  strength: "empty" | "weak" | "medium" | "strong";
};

export function evaluatePassword(value: string): PasswordEvaluation {
  const rules: PasswordRuleCheck[] = [
    {
      id: "length",
      label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`,
      met: value.length >= PASSWORD_MIN_LENGTH,
    },
    {
      id: "upper",
      label: "Une majuscule (A–Z)",
      met: /[A-Z]/.test(value),
    },
    {
      id: "lower",
      label: "Une minuscule (a–z)",
      met: /[a-z]/.test(value),
    },
    {
      id: "digit",
      label: "Un chiffre (0–9)",
      met: /[0-9]/.test(value),
    },
  ];

  const score = rules.filter((r) => r.met).length;
  const maxScore = rules.length;
  const valid = score === maxScore;

  let strength: PasswordEvaluation["strength"] = "empty";
  if (value.length > 0) {
    if (valid && value.length >= 14) {
      strength = "strong";
    } else if (valid) {
      strength = "strong";
    } else if (score >= 2) {
      strength = "medium";
    } else {
      strength = "weak";
    }
  }

  return { rules, score, maxScore, valid, strength };
}

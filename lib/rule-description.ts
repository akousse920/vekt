/**
 * French sentences describing what a preselection criterion expects.
 * Shared by the recruiter editor and the candidate-facing rejection reasons.
 */
type DescribedField = { key: string; label: string; type: string };
type DescribedCondition = { fieldKey: string; operator: string; value?: unknown };

export function displayValue(field: { type: string }, value: unknown) {
  if (field.type === "YES_NO") return value === "true" ? "Oui" : "Non";
  return String(value);
}

export function describeCondition(condition: DescribedCondition, fields: DescribedField[]) {
  const field = fields.find(f => f.key === condition.fieldKey);
  if (!field) return "question à choisir";
  const raw = Array.isArray(condition.value) ? condition.value : condition.value === undefined ? [] : [condition.value];
  const values = raw.map(v => typeof v === "number" && !Number.isFinite(v) ? "…" : displayValue(field, v));
  const list = values.join(", ") || "…";
  const answer = `la réponse à « ${field.label} »`;
  switch (condition.operator) {
    case "PRESENT": return field.type === "FILE" || field.type === "FILES" ? `le document « ${field.label} » est fourni` : `${answer} est renseignée`;
    case "EQUALS": return `${answer} est ${list}`;
    case "NOT_EQUALS": return `${answer} n’est pas ${list}`;
    case "GTE": return `${answer} est d’au moins ${list}`;
    case "LTE": return `${answer} est d’au plus ${list}`;
    case "BETWEEN": return `${answer} est comprise entre ${values[0] ?? "…"} et ${values[1] ?? "…"}`;
    case "IN": return `${answer} est l’un de ces choix : ${list}`;
    case "CONTAINS_ANY": return `${answer} inclut au moins un de ces choix : ${list}`;
    case "CONTAINS_ALL": return `${answer} inclut tous ces choix : ${list}`;
    case "CONTAINS_NONE": return `${answer} n’inclut aucun de ces choix : ${list}`;
    default: return `${answer} correspond au critère`;
  }
}

export function describeRule(rule: { mode: string; conditions: DescribedCondition[] }, fields: DescribedField[]) {
  return rule.conditions.map(c => describeCondition(c, fields)).join(rule.mode === "ALL" ? " et " : " ou ");
}

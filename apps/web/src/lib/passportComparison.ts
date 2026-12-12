import type { PassportData } from './usePassportReader';

export const fieldLabels = {
  release_id: 'Release ID',
  source_revision: 'Source revision',
  policy_decision: 'Reported policy',
  status: 'Passport status',
  verification: 'Passport verification field',
  subject_digest: 'Subject digest',
  evidence_digest: 'Evidence digest',
  policy_digest: 'Policy digest',
  report_digest: 'Passport digest',
} as const;

type Field = keyof typeof fieldLabels;
const fields = Object.keys(fieldLabels) as Field[];

// Both inputs have passed the v1 reader, including unique reference paths.
export function comparePassports(first: PassportData, second: PassportData) {
  const changedFields = fields.filter(field => first[field] !== second[field]);
  const warningsChanged = first.warnings.length !== second.warnings.length ||
    first.warnings.some((warning, i) => warning !== second.warnings[i]);

  const index = (passport: PassportData) =>
    new Map(passport.evidence_references.map(ref => [ref.path, ref.digest]));
  const left = index(first);
  const right = index(second);
  const paths = new Set([...left.keys(), ...right.keys()]);
  const evidence = [...paths].sort().flatMap(path => {
    const a = left.get(path) ?? null;
    const b = right.get(path) ?? null;
    if (a === b) return [];
    const change = a === null ? 'added' : b === null ? 'removed' : 'changed';
    return [{ path, change, a, b }];
  });

  const count = changedFields.length + evidence.length + Number(warningsChanged);
  return { changedFields, warningsChanged, evidence, count };
}

// Export only constrained values. Free text, filenames and paths stay in the tab.
const exportable = new Set<Field>([
  'policy_decision', 'status', 'verification', 'subject_digest', 'evidence_digest', 'policy_digest', 'report_digest',
]);

export function comparisonSummary(first: PassportData, second: PassportData) {
  const diff = comparePassports(first, second);
  return {
    schema_version: 1,
    viewer_assessment: 'unverified',
    change_count: diff.count,
    fields: diff.changedFields.map(field => exportable.has(field)
      ? { field, a: first[field], b: second[field] }
      : { field }),
    warnings_changed: diff.warningsChanged,
    evidence: diff.evidence.map(({ change, a, b }) => ({ change, a, b })),
  };
}

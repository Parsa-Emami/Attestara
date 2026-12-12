import { useEffect, useRef, useState } from 'react';
import { inspectJson } from './preview.mjs';

type EvidenceReference = { path: string; digest: string };
export type PassportData = {
  schema_version: '1';
  status: 'complete' | 'partial' | 'unverified';
  release_id: string;
  source_revision: string;
  subject_digest: string;
  evidence_digest: string;
  policy_digest: string;
  policy_decision: 'pass' | 'fail' | 'unknown';
  verification: 'unverified' | 'rejected';
  evidence_references: EvidenceReference[];
  warnings: string[];
  report_digest: string;
};

const fields = new Set(['schema_version', 'status', 'release_id', 'source_revision', 'subject_digest', 'evidence_digest', 'policy_digest', 'policy_decision', 'verification', 'evidence_references', 'warnings', 'report_digest']);
const digest = /^sha256:[a-f0-9]{64}$/;
const path = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '' && [...value].length <= 4096;

function readPassport(source: string, maxBytes: number): PassportData {
  const value = inspectJson(source, maxBytes).value as Record<string, unknown>;
  if (value.schema_version !== '1') throw new Error('Choose a version 1 Attestara passport.');
  if (Object.keys(value).length !== fields.size || Object.keys(value).some(key => !fields.has(key)) ||
      !text(value.release_id) || !text(value.source_revision) ||
      ![value.subject_digest, value.evidence_digest, value.policy_digest, value.report_digest].every(item => typeof item === 'string' && digest.test(item)) ||
      !['complete', 'partial', 'unverified'].includes(value.status as string) ||
      !['pass', 'fail', 'unknown'].includes(value.policy_decision as string) ||
      !['unverified', 'rejected'].includes(value.verification as string) ||
      !Array.isArray(value.evidence_references) || value.evidence_references.length > 2000 ||
      !value.evidence_references.every(item => record(item) && Object.keys(item).length === 2 && text(item.path) && path.test(item.path) && typeof item.digest === 'string' && digest.test(item.digest)) ||
      !Array.isArray(value.warnings) || !value.warnings.every(text)) {
    throw new Error('Choose a valid version 1 Attestara passport.');
  }
  const references = value.evidence_references as EvidenceReference[];
  if (value.status === 'complete' && value.policy_decision === 'unknown' ||
      value.status === 'unverified' && value.verification !== 'unverified' ||
      new Set(references.map(reference => reference.path)).size !== references.length ||
      references.some((reference, index) => index > 0 && reference.path < references[index - 1].path)) {
    throw new Error('Choose a valid version 1 Attestara passport.');
  }
  return value as PassportData;
}

type Selection = {
  passport: PassportData | null;
  sample: boolean;
  phase: 'empty' | 'reading' | 'cancelled' | 'loaded';
  error: string;
};
const empty: Selection = { passport: null, sample: false, phase: 'empty', error: '' };

export function usePassportReader(maxBytes: number) {
  const [selection, setSelection] = useState(empty);
  const active = useRef<FileReader | null>(null);

  function stop() {
    const previous = active.current;
    active.current = null;
    previous?.abort();
  }
  useEffect(() => stop, []);

  function parse(source: string, sample: boolean) {
    try {
      const passport = readPassport(source, maxBytes);
      setSelection({ ...empty, passport, sample, phase: 'loaded' });
    } catch (reason) {
      const error = sample ? 'The built-in example could not be displayed.'
        : reason instanceof Error ? reason.message : 'Unable to read this file.';
      setSelection({ ...empty, error });
    }
  }

  function load(file: File) {
    stop();
    if (!file.size) return setSelection({ ...empty, error: 'Passport file is empty.' });
    if (file.size > maxBytes) return setSelection({ ...empty, error: 'File exceeds the preview limit.' });

    const reader = new FileReader();
    active.current = reader;
    setSelection({ ...empty, phase: 'reading' });
    // A cancelled or replaced reader can still deliver a queued callback.
    reader.onload = () => {
      if (active.current !== reader) return;
      active.current = null;
      parse(String(reader.result), false);
    };
    const failed = () => {
      if (active.current !== reader) return;
      active.current = null;
      setSelection({ ...empty, error: 'Unable to read this file.' });
    };
    reader.onerror = failed;
    try { reader.readAsText(file); } catch { failed(); }
  }

  return {
    ...selection,
    load,
    loadExample(example: unknown) { stop(); parse(JSON.stringify(example), true); },
    cancel() { stop(); setSelection({ ...empty, phase: 'cancelled' }); },
    clear() { stop(); setSelection(empty); },
  };
}

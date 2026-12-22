import type { Check } from '../engine/checks';
import type { Narrative } from '../engine/narrative';
import type { Assessment } from '../engine/score';
import type { Company, YearData } from '../engine/types';

export interface TabProps {
  company: Company;
  years: YearData[];
  a: Assessment;
  n: Narrative;
  checks: Check[];
}

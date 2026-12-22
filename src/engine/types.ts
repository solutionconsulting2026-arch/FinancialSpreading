export interface PL {
  revenue: number;
  costOfSales: number;
  otherIncome: number;
  adminExpenses: number;
  financeCosts: number;
  /** Positive = expense, negative = credit. */
  taxExpense: number;
  depreciation: number;
  interestIncome: number;
  /** Non-recurring income inside other income (e.g. gain on bargain purchase). */
  oneOffIncome: number;
}

export interface BS {
  ppe: number;
  intangibles: number;
  inventories: number;
  tradeReceivables: number;
  otherReceivables: number;
  relatedReceivables: number;
  taxRecoverable: number;
  fixedDeposits: number;
  cash: number;
  shareCapital: number;
  reserves: number;
  nci: number;
  deferredTax: number;
  ltBorrowings: number;
  tradePayables: number;
  otherPayables: number;
  relatedPayables: number;
  stBorrowings: number;
  taxPayable: number;
}

export interface CF {
  opProfitBeforeWc: number;
  wcInventories: number;
  wcTradeReceivables: number;
  wcOtherReceivables: number;
  wcTradePayables: number;
  wcOtherPayables: number;
  taxPaid: number;
  cfo: number;
  capex: number;
  cfi: number;
  dividends: number;
  debtDrawn: number;
  principalRepaid: number;
  interestPaid: number;
  cff: number;
  fxEffect: number;
  openingCash: number;
  closingCash: number;
}

export interface YearData {
  fy: string;
  period: string;
  months: number;
  basis: 'Group' | 'Company';
  source: string;
  restated: boolean;
  pl: PL;
  bs: BS;
  cf: CF;
}

export interface AuditReport {
  opinion: string;
  auditor: string;
  partner: string;
  signedOn: string;
  goingConcern: string;
  emphasisOfMatter: string;
  keyAuditMatters: string;
  otherMatter: string;
  framework: string;
}

export interface Company {
  name: string;
  regNo: string;
  jobId: string;
  sector: string;
  sectorNote: string;
  currency: string;
  standards: string;
  auditor: string;
  documents: { name: string; kind: string; years: string; pages: number; basis: string; scanned: boolean }[];
  auditReports: Record<string, AuditReport>;
  disclosures: Record<string, string[]>;
}

export type Signal = 'green' | 'amber' | 'red' | 'na';

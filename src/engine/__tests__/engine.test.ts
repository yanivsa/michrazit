import { describe, expect, it } from 'vitest';
import { createDefaultWizardData, SEED_MUNICIPALITIES } from '../../data/defaults';
import { assembleTenderDocument } from '../assembler';
import { runLegalLinter } from '../legalLinter';
import type { MunicipalityProfile } from '../../types/tender';

const sampleMuni: MunicipalityProfile = {
  ...SEED_MUNICIPALITIES[0],
  officialName: 'עיריית אשדוד (בדיקה)',
  address: 'הגדוד העברי 10, אשדוד',
  tenderBoxLocation: 'בניין העירייה, קומה ב׳, חדר 210',
  contactEmail: 'tenders@ashdod-test.muni.il',
  defaultCourtCity: 'אשדוד',
};

describe('Michrazit Deterministic Legal Linter', () => {
  it('passes cleanly with zero errors on default SERVICES preset', () => {
    const data = createDefaultWizardData('SERVICES', '10/2026');
    const report = runLegalLinter(data, sampleMuni);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.score).toBe(100);
    expect(report.canExportFinal).toBe(true);
  });

  it('catches Elishra vague time phrase ("בשלוש השנים האחרונות") without duplicate overlapping warnings', () => {
    const data = createDefaultWizardData('SERVICES', '11/2026');
    data.thresholds.customConditions[0].description = 'ניסיון שנרכש בשלוש השנים האחרונות בגופים ציבוריים.';
    const report = runLegalLinter(data, sampleMuni);
    const timeFindings = report.findings.filter((f) => f.ruleCode === 'ELISHRA_VAGUE_TIME');
    expect(timeFindings).toHaveLength(1);
    expect(report.score).toBe(92);
  });

  it('catches Elishra vague scope phrase ("כדוגמת פרויקט זה")', () => {
    const data = createDefaultWizardData('WORKS', '12/2026');
    data.thresholds.customConditions[0].description = 'ניסיון בביצוע פרויקטים כדוגמת פרויקט זה.';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'ELISHRA_VAGUE_SCOPE')).toBe(true);
  });

  it('catches brand names without "או שווה ערך"', () => {
    const data = createDefaultWizardData('GOODS', '13/2026');
    data.contract.technicalSpecSummary = 'יש לספק מחשבים ניידים מתוצרת Dell ומתגי רשת של Cisco בלבד.';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.filter((f) => f.ruleCode === 'NO_BRAND_NAMES').length).toBeGreaterThanOrEqual(2);
  });

  it('allows brand names when explicitly paired with "או שווה ערך"', () => {
    const data = createDefaultWizardData('GOODS', '13B/2026');
    data.contract.technicalSpecSummary = 'יש לספק מתגי רשת ברמת Cisco או שווה ערך טכני העומד בתקן.';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'NO_BRAND_NAMES')).toBe(false);
  });

  it('blocks export when evaluation weights do not sum to 100%', () => {
    const data = createDefaultWizardData('SERVICES', '14/2026');
    data.criteria.items[0].weight = 50; // total becomes 90%
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'CRITERIA_WEIGHTS_SUM')).toBe(true);
    expect(report.canExportFinal).toBe(false);
  });

  it('warns on "התרשמות כללית" criterion', () => {
    const data = createDefaultWizardData('SERVICES', '15/2026');
    data.criteria.items[2].title = 'התרשמות כללית מהמציע';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'CRITERIA_GENERAL_IMPRESSION')).toBe(true);
  });

  it('warns when Sec. 2A checklist is incomplete on threshold condition', () => {
    const data = createDefaultWizardData('SERVICES', '16/2026');
    data.thresholds.customConditions[0].sec2aChecks.notTailored = false;
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'THRESHOLD_SEC2A_CHECKLIST')).toBe(true);
  });

  it('warns when turnover exceeds 3x annualized estimated budget', () => {
    const data = createDefaultWizardData('SERVICES', '17/2026');
    data.general.estimatedBudgetNis = 1_000_000;
    data.general.contractMonths = 24; // 500k/year
    const turn = data.thresholds.customConditions.find((c) => c.kind === 'TURNOVER');
    if (turn) turn.minAnnualTurnoverNis = 5_000_000;
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'THRESHOLD_TURNOVER_PROPORTIONALITY')).toBe(true);
  });

  it('blocks export when dates are out of chronological order', () => {
    const data = createDefaultWizardData('SERVICES', '18/2026');
    data.management.clarificationsDeadline = '2027-06-20';
    data.management.submissionDeadline = '2027-06-10';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'DATES_CHRONOLOGY')).toBe(true);
    expect(report.canExportFinal).toBe(false);
  });

  it('blocks export when personal data is involved but Privacy/InfoSec appendix is off', () => {
    const data = createDefaultWizardData('SERVICES', '19/2026');
    data.contract.involvesPersonalData = true;
    data.contract.includePrivacyAndInfoSec = false;
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'PRIVACY_APPENDIX_MISMATCH')).toBe(true);
    expect(report.canExportFinal).toBe(false);
  });

  it('catches duplicate threshold condition titles', () => {
    const data = createDefaultWizardData('SERVICES', '20/2026');
    data.thresholds.customConditions.push({
      ...data.thresholds.customConditions[0],
      id: 'dup-id',
    });
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'DUPLICATE_THRESHOLD_TITLES')).toBe(true);
  });

  it('blocks raw unresolved {{placeholder}} tokens in user input', () => {
    const data = createDefaultWizardData('SERVICES', '21/2026');
    data.general.purposeDescription = 'שירותים עבור {{municipality_name}}';
    const report = runLegalLinter(data, sampleMuni);
    expect(report.findings.some((f) => f.ruleCode === 'NO_UNRESOLVED_PLACEHOLDERS')).toBe(true);
  });
});

describe('Michrazit Deterministic Assembler & Zero-Leakage', () => {
  it('assembles all 3 canonical parts with continuous hierarchical numbering', () => {
    const data = createDefaultWizardData('WORKS', '22/2026');
    const doc = assembleTenderDocument(sampleMuni, data);
    expect(doc.sections.some((s) => s.part === 'PART_A_TENDER')).toBe(true);
    expect(doc.sections.some((s) => s.part === 'PART_B_TENDER_APPENDICES')).toBe(true);
    expect(doc.sections.some((s) => s.part === 'PART_C_CONTRACT')).toBe(true);
    expect(doc.dynamicClauseCount).toBeGreaterThan(10);

    // Check numbering has no gaps in section 2
    const sec2 = doc.sections.find((s) => s.id === 'sec-a-2');
    expect(sec2).toBeDefined();
    sec2!.clauses.forEach((c, idx) => {
      expect(c.number).toBe(`2.${idx + 1}`);
    });
  });

  it('omits Appendix C (Bid Guarantee) cleanly when bid guarantee is not required', () => {
    const data = createDefaultWizardData('GOODS', '23/2026');
    data.pricing.bidGuaranteeRequired = false;
    const doc = assembleTenderDocument(sampleMuni, data);
    expect(doc.sections.some((s) => s.id === 'sec-b-3')).toBe(false);
    expect(doc.executiveSummary.guaranteesSummary[0]).toContain('אינה נדרשת');
  });

  it('includes Privacy & InfoSec appendix when toggled on', () => {
    const data = createDefaultWizardData('SERVICES', '24/2026');
    data.contract.involvesPersonalData = true;
    data.contract.includePrivacyAndInfoSec = true;
    const doc = assembleTenderDocument(sampleMuni, data);
    const sec4 = doc.sections.find((s) => s.id === 'sec-c-4');
    expect(sec4).toBeDefined();
    expect(sec4!.title).toContain('הגנת פרטיות');
  });

  it('guarantees ZERO Beer Sheva leakage when assembled for another municipality', () => {
    const data = createDefaultWizardData('SERVICES', '25/2026');
    const doc = assembleTenderDocument(sampleMuni, data);
    const serialized = JSON.stringify(doc);
    expect(serialized).not.toContain('באר שבע');
    expect(serialized).not.toContain('br7.org.il');
    expect(serialized).not.toContain('מנחם בגין');
    expect(serialized).not.toContain('{{');
    expect(serialized).toContain('עיריית אשדוד (בדיקה)');
  });
});

import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { createDefaultWizardData, SEED_MUNICIPALITIES } from '../src/data/defaults';
import { assembleTenderDocument } from '../src/engine/assembler';
import {
  buildExecutiveSummaryDocx,
  buildLegalReviewDocx,
  buildTenderDocx,
  buildTenderSuiteZip,
} from '../src/docx/generator';
import {
  buildAwardLetterDocx,
  buildBidEvaluationDocx,
  buildBidEvaluationXlsx,
  buildClarificationsProtocolDocx,
  buildSingleSupplierDocx,
} from '../src/docx/complementary';
import type { MunicipalityProfile } from '../src/types/tender';

async function inspectDocx(bytes: Uint8Array, label: string) {
  const zip = await JSZip.loadAsync(bytes);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error(`[${label}] Missing word/document.xml inside DOCX zip!`);
  }
  const xml = await docXmlFile.async('string');
  return { zip, xml };
}

async function main() {
  console.log('🔍 Running Michrazit v2 DOCX, 5-File ZIP Suite, Excel Formulas & Zero-Leakage Verification...\n');

  const muniA: MunicipalityProfile = {
    ...SEED_MUNICIPALITIES[0],
    officialName: 'עיריית אשדוד (בדיקת QA)',
    address: 'הגדוד העברי 10, אשדוד',
    tenderBoxLocation: 'בניין העירייה, קומה ב׳, חדר 210',
    contactEmail: 'tenders@ashdod-qa.muni.il',
    accessibilityEmail: 'negishut@ashdod-qa.muni.il',
    defaultCourtCity: 'אשדוד',
  };

  const data = createDefaultWizardData('INFRASTRUCTURE_WORKS', '99/2026');
  data.contract.involvesPersonalData = true;
  data.contract.includePrivacyAndInfoSec = true;
  data.general.isFramework = true;
  data.general.winnerMode = 'FIXED_SPLIT';
  data.general.winnerCount = 3;

  const assembled = assembleTenderDocument(muniA, data);
  if (!assembled.linterReport.canExportFinal) {
    throw new Error('Default INFRASTRUCTURE_WORKS fixture unexpectedly failed linter!');
  }

  const draftBytes = await buildTenderDocx(assembled, { highlightChanges: true });
  const draft = await inspectDocx(draftBytes, 'Draft Tender DOCX');

  const cleanBytes = await buildTenderDocx(assembled, { highlightChanges: false });
  const clean = await inspectDocx(cleanBytes, 'Clean Publication DOCX');

  const summaryBytes = await buildExecutiveSummaryDocx(assembled);
  const summary = await inspectDocx(summaryBytes, 'Executive Summary DOCX');

  const legalBytes = await buildLegalReviewDocx(assembled);
  const legal = await inspectDocx(legalBytes, 'Legal Review DOCX');

  // 5-DOCX ZIP Suite
  const suiteZipBytes = await buildTenderSuiteZip(assembled, { highlightChanges: true });
  const suiteZip = await JSZip.loadAsync(suiteZipBytes);
  const suiteEntries = Object.keys(suiteZip.files).sort();

  // Complementary Wizards (DOCX + Excel)
  const evalDocxBytes = await buildBidEvaluationDocx(assembled, ['מציע 1', 'מציע 2']);
  const evalDocx = await inspectDocx(evalDocxBytes, 'Bid Evaluation DOCX');

  const evalXlsxBytes = buildBidEvaluationXlsx(assembled, ['מציע 1', 'מציע 2']);
  const wb = XLSX.read(evalXlsxBytes, { type: 'array' });
  const scoreSheet = wb.Sheets['מחשבון אמות מידה'];
  const sheetDump = JSON.stringify(scoreSheet);

  const awardBytes = await buildAwardLetterDocx(assembled, {
    mode: 'WINNER',
    recipientName: 'חברת אלפא',
    recipientCompanyId: '514000123',
    winningAmountNis: '2,500,000',
    decisionDate: '2026-12-22',
    contractSignDeadlineDays: 14,
  });
  const awardDocx = await inspectDocx(awardBytes, 'Award Letter DOCX');

  const clarBytes = await buildClarificationsProtocolDocx(assembled, 1, '2026-12-22', [
    { id: '1', sectionRef: '2.1', question: 'שאלה לדוגמה?', answer: 'תשובה מחייבת.' },
  ]);
  const clarDocx = await inspectDocx(clarBytes, 'Clarifications Protocol DOCX');

  const ssBytes = await buildSingleSupplierDocx(muniA, {
    procedureNumber: '93/2026',
    supplierName: 'ספק יחיד לדוגמה בע״מ',
    serviceTitle: 'תוכנית חינוכית ייחודית',
    estimatedAmountNis: 300000,
    professionalJustification: 'בלעדיות מוכחת.',
    objectionDeadlineDate: '2027-01-10',
    objectionDeadlineTime: '12:00',
    professionalReviewerName: 'ישראל ישראלי',
    professionalReviewerRole: 'מנהל אגף',
  });
  const ssDocx = await inspectDocx(ssBytes, 'Single Supplier DOCX');

  const checks: Array<{ name: string; pass: boolean; detail?: string }> = [
    { name: 'Valid non-empty Draft DOCX (> 8KB)', pass: draftBytes.byteLength > 8000, detail: `${draftBytes.byteLength} bytes` },
    { name: 'RTL bidirectional + run markers (w:bidi & w:rtl)', pass: draft.xml.includes('<w:bidi') && draft.xml.includes('<w:rtl') },
    { name: 'Hebrew language tag (he-IL) + Headings + Table Headers', pass: draft.xml.includes('he-IL') && draft.xml.includes('Heading1') && draft.xml.includes('w:tblHeader') },
    { name: 'Yellow highlighting present in draft (w:val="yellow")', pass: draft.xml.includes('w:val="yellow"') },
    { name: 'Clean publication DOCX has ZERO yellow highlights', pass: !clean.xml.includes('w:val="yellow"') },
    { name: 'Zero unresolved placeholders ({{)', pass: !draft.xml.includes('{{') && !draft.xml.includes('}}') },
    { name: 'Zero Beer Sheva residual leakage in Ashdod DOCX', pass: !draft.xml.includes('באר שבע') && !draft.xml.includes('br7.org.il') && !draft.xml.includes('מנחם בגין') },
    { name: 'Accessibility email & pricing items table injected into DOCX', pass: draft.xml.includes('negishut@ashdod-qa.muni.il') && draft.xml.includes('רכיבי הצעת המחיר') },
    { name: '5-DOCX ZIP suite contains exactly 5 accessible Word files', pass: suiteEntries.length === 5 && suiteEntries.every((e) => e.endsWith('.docx')), detail: suiteEntries.join(', ') },
    { name: 'Executive Summary & Legal Changes Report DOCX valid', pass: summary.xml.includes('תמצית מנהלים') && legal.xml.includes('דוח שינויים') },
    { name: 'Complementary Wizard 1: Bid Evaluation DOCX + Excel with SUMPRODUCT formula', pass: evalDocx.xml.includes('בדיקת הצעות') && wb.SheetNames.includes('מחשבון אמות מידה') && sheetDump.includes('SUMPRODUCT') },
    { name: 'Complementary Wizards 2-4: Award Letter, Clarifications Protocol, Single Supplier (Reg 3(4))', pass: awardDocx.xml.includes('הודעה על זכייה') && clarDocx.xml.includes('פרוטוקול שאלות ותשובות') && ssDocx.xml.includes('תקנה 3(4)') },
  ];

  let failed = 0;
  for (const c of checks) {
    const icon = c.pass ? '✅' : '❌';
    console.log(`${icon} ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
    if (!c.pass) failed++;
  }

  console.log('');
  if (failed > 0) {
    console.error(`❌ ${failed} verification check(s) failed!`);
    process.exit(1);
  }
  console.log(`🎉 All ${checks.length} v2 DOCX/ZIP/Excel/Complementary checks passed!`);
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});

import JSZip from 'jszip';
import { createDefaultWizardData, SEED_MUNICIPALITIES } from '../src/data/defaults';
import { assembleTenderDocument } from '../src/engine/assembler';
import {
  buildExecutiveSummaryDocx,
  buildLegalReviewDocx,
  buildTenderDocx,
} from '../src/docx/generator';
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
  console.log('🔍 Running Michrazit DOCX OOXML, RTL, Accessibility & Zero-Leakage Verification...\n');

  const muniA: MunicipalityProfile = {
    ...SEED_MUNICIPALITIES[0],
    officialName: 'עיריית אשדוד (בדיקת QA)',
    address: 'הגדוד העברי 10, אשדוד',
    tenderBoxLocation: 'בניין העירייה, קומה ב׳, חדר 210',
    contactEmail: 'tenders@ashdod-qa.muni.il',
    defaultCourtCity: 'אשדוד',
  };

  const data = createDefaultWizardData('WORKS', '99/2026');
  data.contract.involvesPersonalData = true;
  data.contract.includePrivacyAndInfoSec = true;

  const assembled = assembleTenderDocument(muniA, data);
  if (!assembled.linterReport.canExportFinal) {
    throw new Error('Default WORKS fixture unexpectedly failed linter!');
  }

  // 1. Highlighted draft DOCX
  const draftBytes = await buildTenderDocx(assembled, { highlightChanges: true });
  const draft = await inspectDocx(draftBytes, 'Draft Tender DOCX');

  // Assertions on Draft DOCX
  const checks: Array<{ name: string; pass: boolean; detail?: string }> = [
    {
      name: 'Valid non-empty OOXML ZIP (> 8KB)',
      pass: draftBytes.byteLength > 8000,
      detail: `${draftBytes.byteLength} bytes`,
    },
    {
      name: 'RTL bidirectional paragraph markers (w:bidi)',
      pass: draft.xml.includes('<w:bidi'),
    },
    {
      name: 'RTL run markers (w:rtl)',
      pass: draft.xml.includes('<w:rtl'),
    },
    {
      name: 'Hebrew language tag (he-IL) for accessibility',
      pass: draft.xml.includes('he-IL'),
    },
    {
      name: 'Accessible Heading styles (Heading1 / Heading2)',
      pass: draft.xml.includes('Heading1') && draft.xml.includes('Heading2'),
    },
    {
      name: 'Accessible repeating table headers (w:tblHeader)',
      pass: draft.xml.includes('w:tblHeader'),
    },
    {
      name: 'Yellow highlighting present in draft (w:highlight w:val="yellow")',
      pass: draft.xml.includes('w:val="yellow"'),
    },
    {
      name: 'Zero unresolved placeholders ({{)',
      pass: !draft.xml.includes('{{') && !draft.xml.includes('}}'),
    },
    {
      name: 'Zero Beer Sheva residual leakage in Ashdod document',
      pass:
        !draft.xml.includes('באר שבע') &&
        !draft.xml.includes('br7.org.il') &&
        !draft.xml.includes('מנחם בגין'),
    },
    {
      name: 'Contains target municipality name',
      pass: draft.xml.includes('עיריית אשדוד (בדיקת QA)'),
    },
  ];

  // 2. Clean publication DOCX (no yellow highlight)
  const cleanBytes = await buildTenderDocx(assembled, { highlightChanges: false });
  const clean = await inspectDocx(cleanBytes, 'Clean Publication DOCX');
  checks.push({
    name: 'Clean publication DOCX has ZERO yellow highlights',
    pass: !clean.xml.includes('w:val="yellow"'),
  });

  // 3. Executive Summary DOCX
  const summaryBytes = await buildExecutiveSummaryDocx(assembled);
  const summary = await inspectDocx(summaryBytes, 'Executive Summary DOCX');
  checks.push({
    name: 'Executive Summary DOCX valid, RTL, contains internal budget section',
    pass:
      summaryBytes.byteLength > 5000 &&
      summary.xml.includes('<w:bidi') &&
      summary.xml.includes('תמצית מנהלים'),
  });

  // 4. Legal Review DOCX
  const legalBytes = await buildLegalReviewDocx(assembled);
  const legal = await inspectDocx(legalBytes, 'Legal Review DOCX');
  checks.push({
    name: 'Legal Review DOCX valid, RTL, contains checklist',
    pass:
      legalBytes.byteLength > 5000 &&
      legal.xml.includes('<w:bidi') &&
      legal.xml.includes('יועץ משפטי'),
  });

  let failed = 0;
  for (const c of checks) {
    const icon = c.pass ? '✅' : '❌';
    console.log(`${icon} ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
    if (!c.pass) failed++;
  }

  console.log('');
  if (failed > 0) {
    console.error(`❌ ${failed} DOCX verification check(s) failed!`);
    process.exit(1);
  }

  console.log(`🎉 All ${checks.length} DOCX verification checks passed!`);
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});

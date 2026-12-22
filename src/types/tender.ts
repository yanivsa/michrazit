export type AuthorityType =
  | 'עירייה'
  | 'מועצה מקומית'
  | 'מועצה אזורית'
  | 'תאגיד עירוני';

export interface MunicipalityProfile {
  id: string;
  officialName: string;
  authorityType: AuthorityType;
  logoDataUrl?: string;
  address: string;
  tenderBoxLocation: string;
  committeeName: string;
  departmentName: string;
  legalAdvisorTitle: string;
  contactPhone: string;
  contactEmail: string;
  website: string;
  defaultCourtCity: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TenderCategory = 'SERVICES' | 'WORKS' | 'GOODS' | 'FRAMEWORK';
export type ProcedureType = 'ONE_STAGE' | 'TWO_STAGE' | 'FRAMEWORK';
export type TenderStatus = 'DRAFT' | 'LEGAL_REVIEW' | 'READY';

export type ThresholdConditionKind =
  | 'EXPERIENCE'
  | 'TURNOVER'
  | 'LICENSE'
  | 'STAFF'
  | 'CUSTOM';

export interface Sec2AChecks {
  servesPurpose: boolean;
  notOverlyStrict: boolean;
  notTailored: boolean;
}

export interface ThresholdCondition {
  id: string;
  kind: ThresholdConditionKind;
  title: string;
  description: string;
  experienceSinceYear?: number;
  projectCount?: number;
  projectSector?: string;
  minAnnualTurnoverNis?: number;
  licenseOrClassification?: string;
  sec2aChecks: Sec2AChecks;
}

export interface EvaluationCriterion {
  id: string;
  type: 'PRICE' | 'QUALITY';
  title: string;
  weight: number;
  measurementMethod: string;
}

export interface TenderWizardData {
  general: {
    tenderNumber: string;
    title: string;
    category: TenderCategory;
    procedureType: ProcedureType;
    purposeDescription: string;
    contractMonths: number;
    optionPeriodsCount: number;
    optionPeriodMonths: number;
    estimatedBudgetNis: number;
    documentPurchaseFeeNis: number;
    allowJointVenture: boolean;
  };
  thresholds: {
    requirePublicBodiesLaw: boolean;
    requireIsraeliEntity: boolean;
    requireValidBookkeeping: boolean;
    requireDisabilityRepresentation: boolean;
    customConditions: ThresholdCondition[];
  };
  criteria: {
    awardMethod: 'LOWEST_PRICE' | 'QUALITY_AND_PRICE';
    minQualityScore: number;
    items: EvaluationCriterion[];
  };
  pricing: {
    pricingModel: 'LUMP_SUM' | 'BILL_OF_QUANTITIES' | 'DISCOUNT_PERCENT' | 'HOURLY_RATE';
    vatIncluded: boolean;
    bidGuaranteeRequired: boolean;
    bidGuaranteeAmountNis: number;
    bidGuaranteeValidUntil: string;
    pricingNotes: string;
  };
  management: {
    publishDate: string;
    siteVisitMode: 'MANDATORY' | 'OPTIONAL' | 'NONE';
    siteVisitDate: string;
    siteVisitLocation: string;
    clarificationsDeadline: string;
    submissionDeadline: string;
    submissionTime: string;
    submissionChannel: 'PHYSICAL_BOX' | 'DIGITAL' | 'HYBRID';
    allowSplitAward: boolean;
    allowNegotiation: boolean;
    clarificationsProtocolMandatory: boolean;
  };
  contract: {
    paymentTermsDays: number;
    indexationType: 'NONE' | 'CPI' | 'CONSTRUCTION_INDEX';
    performanceGuaranteePercent: number;
    performanceGuaranteeExtraDays: number;
    liquidatedDamagesDailyNis: number;
    technicalSpecSummary: string;
    deliverablesList: string;
    insuranceTier: 'STANDARD_SERVICES' | 'CONSTRUCTION_WORKS' | 'IT_AND_DATA' | 'LIGHT_SUPPLY';
    includeConfidentiality: boolean;
    involvesPersonalData: boolean;
    includePrivacyAndInfoSec: boolean;
    declarations: {
      noCriminalRecord: boolean;
      noConflictOfInterest: boolean;
      equalRightsDisabilities: boolean;
      foreignWorkersAndMinWage: boolean;
    };
  };
  review: {
    acknowledgedWarnings: string[];
    highlightChangesInDocx: boolean;
    preparedByName: string;
    preparedByRole: string;
  };
}

export interface TenderRecord {
  id: string;
  municipalityId: string;
  tenderNumber: string;
  title: string;
  category: TenderCategory;
  procedureType: ProcedureType;
  status: TenderStatus;
  currentStep: number;
  wizardData: TenderWizardData;
  createdAt: string;
  updatedAt: string;
}

export interface TenderVersionRecord {
  id: string;
  tenderId: string;
  versionNumber: number;
  note: string;
  snapshot: TenderWizardData;
  createdAt: string;
}

export type LinterSeverity = 'ERROR' | 'WARNING' | 'INFO';

export interface LinterFinding {
  id: string;
  ruleCode: string;
  severity: LinterSeverity;
  step: number;
  fieldLabel: string;
  title: string;
  detail: string;
  suggestion: string;
  legalBasis: string;
}

export interface LinterReport {
  findings: LinterFinding[];
  errorCount: number;
  warningCount: number;
  infoCount: number;
  score: number; // 0..100 readiness score
  canExportFinal: boolean;
}

export interface TextRunSegment {
  text: string;
  highlight?: boolean;
  bold?: boolean;
}

export interface AssembledClause {
  id: string;
  number: string;
  title?: string;
  segments: TextRunSegment[];
  isDynamicClause: boolean;
  sourceClauseId: string;
  table?: {
    headers: string[];
    rows: string[][];
    highlightDynamicCells?: boolean;
  };
}

export interface AssembledSection {
  id: string;
  part: 'PART_A_TENDER' | 'PART_B_TENDER_APPENDICES' | 'PART_C_CONTRACT';
  partTitle: string;
  number: string;
  title: string;
  clauses: AssembledClause[];
}

export interface ExecutiveSummary {
  municipalityName: string;
  tenderNumber: string;
  tenderTitle: string;
  categoryLabel: string;
  procedureLabel: string;
  contractPeriodLabel: string;
  estimatedBudgetFormatted: string;
  keyDates: Array<{ label: string; value: string }>;
  thresholdConditionsSummary: string[];
  evaluationWeightsSummary: Array<{ title: string; weight: number; type: 'PRICE' | 'QUALITY' }>;
  guaranteesSummary: string[];
  appendicesIncluded: string[];
  linterSummary: {
    score: number;
    errorCount: number;
    warningCount: number;
    openWarnings: string[];
  };
  preparedBy: string;
  generatedAtIso: string;
}

export interface AssembledDocument {
  municipality: MunicipalityProfile;
  tenderNumber: string;
  tenderTitle: string;
  categoryLabel: string;
  procedureLabel: string;
  sections: AssembledSection[];
  executiveSummary: ExecutiveSummary;
  linterReport: LinterReport;
  dynamicClauseCount: number;
  totalClauseCount: number;
}

export const CATEGORY_LABELS: Record<TenderCategory, string> = {
  SERVICES: 'מכרז שירותים',
  WORKS: 'מכרז עבודות ובינוי',
  GOODS: 'מכרז רכש וטובין',
  FRAMEWORK: 'מכרז מסגרת',
};

export const PROCEDURE_LABELS: Record<ProcedureType, string> = {
  ONE_STAGE: 'מכרז פומבי חד-שלבי',
  TWO_STAGE: 'מכרז פומבי דו-שלבי (בדיקת איכות לפני פתיחת הצעת מחיר)',
  FRAMEWORK: 'מכרז מסגרת',
};

export const STATUS_LABELS: Record<TenderStatus, string> = {
  DRAFT: 'טיוטה בעבודה',
  LEGAL_REVIEW: 'לבדיקת יועמ"ש',
  READY: 'מוכן לפרסום',
};

export const PRICING_MODEL_LABELS: Record<TenderWizardData['pricing']['pricingModel'], string> = {
  LUMP_SUM: 'מחיר פאושלי (כוללני קבוע)',
  BILL_OF_QUANTITIES: 'כתב כמויות ומחירי יחידה',
  DISCOUNT_PERCENT: 'אחוז הנחה אחיד ממחירון קבוע',
  HOURLY_RATE: 'תעריף שעתי / יומי',
};

export const INDEXATION_LABELS: Record<TenderWizardData['contract']['indexationType'], string> = {
  NONE: 'ללא הצמדה (מחירים קבועים)',
  CPI: 'הצמדה למדד המחירים לצרכן (הלמ"ס)',
  CONSTRUCTION_INDEX: 'הצמדה למדד תשומות הבנייה למגורים (הלמ"ס)',
};

export const INSURANCE_TIER_LABELS: Record<TenderWizardData['contract']['insuranceTier'], string> = {
  STANDARD_SERVICES: 'שירותים עירוניים סטנדרטיים (צד ג׳, חבות מעבידים, אחריות מקצועית)',
  CONSTRUCTION_WORKS: 'עבודות קבלניות ובינוי (עבודות קבלניות, צד ג׳, חבות מעבידים, אחריות מקצועית)',
  IT_AND_DATA: 'מערכות מידע, סייבר ושירותי ענן (אחריות מקצועית, סייבר, צד ג׳, חבות מעבידים)',
  LIGHT_SUPPLY: 'אספקת טובין ורכש (חבות מוצר, צד ג׳, חבות מעבידים)',
};

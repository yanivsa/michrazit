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
  accessibilityEmail: string;
  officeHours: string;
  onlinePaymentUrl: string;
  defaultDocumentFeeNis: number;
  website: string;
  defaultCourtCity: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ProcurementType = 'PUBLIC_TENDER' | 'RFQ' | 'CALL_FOR_PROPOSALS';

export type TenderCategory =
  | 'SERVICES_MAINTENANCE'
  | 'CONSULTING'
  | 'INFRASTRUCTURE_WORKS'
  | 'EDUCATION_WELFARE_EVENTS'
  | 'SUPPLY_EQUIPMENT'
  | 'ASSETS_LEASING';

export type ProcedureType = 'ONE_STAGE' | 'TWO_STAGE' | 'FRAMEWORK';
export type TenderStatus = 'DRAFT' | 'LEGAL_REVIEW' | 'READY';

export type WinnerMode = 'SINGLE' | 'DISCRETIONARY_SPLIT' | 'FIXED_SPLIT';
export type FrameworkAllocationMethod = 'MINI_TENDER' | 'RANKING_ORDER' | 'ROTATION' | 'GEOGRAPHIC';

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

export interface PricingLineItem {
  id: string;
  description: string;
  unitOrMonthlyVolume: string;
  notes?: string;
}

export interface TenderWizardData {
  general: {
    procurementType: ProcurementType;
    tenderNumber: string;
    title: string;
    category: TenderCategory;
    procedureType: ProcedureType;
    purposeDescription: string;
    isFramework: boolean;
    frameworkAllocationMethod: FrameworkAllocationMethod;
    winnerMode: WinnerMode;
    winnerCount: number;
    contractMonths: number;
    optionPeriodsCount: number;
    optionPeriodMonths: number;
    estimatedBudgetNis: number;
    documentPurchaseFeeNis: number;
    allowJointVenture: boolean;
  };
  thresholds: {
    corporationsOnly: boolean;
    requirePublicBodiesLaw: boolean;
    requireIsraeliEntity: boolean;
    requireValidBookkeeping: boolean;
    requireDisabilityRepresentation: boolean;
    requireNoCollusion: boolean;
    requireNoConflict: boolean;
    requireNoConvictions: boolean;
    requireNotInsolvent: boolean;
    requireLicensedSoftware: boolean;
    requireNoNegativeExperience: boolean;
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
    bidGuaranteeDigitalAllowed: boolean;
    pricingItems: PricingLineItem[];
    pricingNotes: string;
  };
  management: {
    publishDate: string;
    siteVisitMode: 'MANDATORY' | 'OPTIONAL' | 'NONE';
    siteVisitDate: string;
    siteVisitLocation: string;
    clarificationsDeadline: string;
    clarificationsResponseDeadline: string;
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
  score: number;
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

export interface TemplateChangeEntry {
  sectionTitle: string;
  clauseNumber: string;
  clauseTitle: string;
  reason: string;
  dynamicValues: string[];
}

export interface ExecutiveSummary {
  municipalityName: string;
  procurementTypeLabel: string;
  tenderNumber: string;
  tenderTitle: string;
  categoryLabel: string;
  procedureLabel: string;
  winnersSummary: string;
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
  procurementTypeLabel: string;
  tenderNumber: string;
  tenderTitle: string;
  categoryLabel: string;
  procedureLabel: string;
  sections: AssembledSection[];
  executiveSummary: ExecutiveSummary;
  linterReport: LinterReport;
  changesFromMaster: TemplateChangeEntry[];
  dynamicClauseCount: number;
  totalClauseCount: number;
  wizardData: TenderWizardData;
}

export interface CopilotSuggestionBundle {
  source: 'gemini_ai' | 'deterministic_extractor';
  summaryNote: string;
  suggestedCategory?: TenderCategory;
  suggestedPurpose?: string;
  suggestedThresholds: ThresholdCondition[];
  suggestedCriteria: EvaluationCriterion[];
  suggestedPricingItems: PricingLineItem[];
  detectedRisks: string[];
}

export const PROCUREMENT_TYPE_LABELS: Record<ProcurementType, string> = {
  PUBLIC_TENDER: 'מכרז פומבי',
  RFQ: 'פנייה לקבלת הצעות מחיר',
  CALL_FOR_PROPOSALS: 'קול קורא',
};

export const CATEGORY_LABELS: Record<TenderCategory, string> = {
  SERVICES_MAINTENANCE: 'שירותים ותחזוקה',
  CONSULTING: 'ייעוץ מקצועי',
  INFRASTRUCTURE_WORKS: 'תשתיות ובינוי',
  EDUCATION_WELFARE_EVENTS: 'חינוך, רווחה ואירועים',
  SUPPLY_EQUIPMENT: 'אספקה וציוד',
  ASSETS_LEASING: 'השכרת / מכירת נכסים',
};

export const PROCEDURE_LABELS: Record<ProcedureType, string> = {
  ONE_STAGE: 'הליך חד-שלבי',
  TWO_STAGE: 'הליך דו-שלבי (בדיקת איכות לפני פתיחת הצעת מחיר)',
  FRAMEWORK: 'מכרז מסגרת',
};

export const WINNER_MODE_LABELS: Record<WinnerMode, string> = {
  SINGLE: 'זוכה יחיד בלבד',
  DISCRETIONARY_SPLIT: 'פיצול אפשרי בכפוף לשיקול דעת הרשות',
  FIXED_SPLIT: 'פיצול מוגדר מראש בין מספר זוכים',
};

export const FRAMEWORK_ALLOCATION_LABELS: Record<FrameworkAllocationMethod, string> = {
  MINI_TENDER: 'תיחור משני (מיני-מכרז) בין ספקי המסגרת לכל הזמנה',
  RANKING_ORDER: 'פנייה לפי דירוג הזוכים (ראשון, ובאי-זמינות לשני)',
  ROTATION: 'חלוקה בסבב שוויוני מחזורי בין הזוכים',
  GEOGRAPHIC: 'חלוקה לאזורים גיאוגרפיים / אשכולות עבודה',
};

export const STATUS_LABELS: Record<TenderStatus, string> = {
  DRAFT: 'טיוטה בעבודה',
  LEGAL_REVIEW: 'לבדיקת יועמ״ש',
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
  CPI: 'הצמדה למדד המחירים לצרכן (הלמ״ס)',
  CONSTRUCTION_INDEX: 'הצמדה למדד תשומות הבנייה למגורים (הלמ״ס)',
};

export const INSURANCE_TIER_LABELS: Record<TenderWizardData['contract']['insuranceTier'], string> = {
  STANDARD_SERVICES: 'שירותים עירוניים סטנדרטיים (צד ג׳, חבות מעבידים, אחריות מקצועית)',
  CONSTRUCTION_WORKS: 'עבודות קבלניות ובינוי (עבודות קבלניות, צד ג׳, חבות מעבידים, אחריות מקצועית)',
  IT_AND_DATA: 'מערכות מידע, סייבר ושירותי ענן (אחריות מקצועית, סייבר, צד ג׳, חבות מעבידים)',
  LIGHT_SUPPLY: 'אספקת טובין ורכש (חבות מוצר, צד ג׳, חבות מעבידים)',
};

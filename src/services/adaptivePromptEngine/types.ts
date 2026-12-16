import {
  AdaptivePromptConfig,
  AdaptivePromptMode,
  CinematicEffectId,
  ConflictResolutionChoice,
  FramingBackgroundVisibility,
  FramingSubjectScale,
  GenerativeModelProfileId,
  MorphologicalContinuityDimensionId,
  MorphologicalContinuityMode,
  MotionChannelState,
  MotionPriorityChannelId,
  ReferenceBudgetMode,
  ReferenceIntelligenceClass,
  ReferenceSelectionStrategy,
  ReferenceSourceFramingTag,
  ReferenceTaxonomyCategory,
  SceneReferencePriority,
  SceneReferenceRole,
  ShotSizeId,
  VisualDnaFieldKey,
} from '../../types/project';
import type { SubjectIntelligenceProfile } from './subjectIntelligence';

export type ReferenceDescriptionBucketKey =
  | 'identity'
  | 'morphology'
  | 'materials'
  | 'compositionRestrictions'
  | 'environment'
  | 'style';

export interface ParsedReferenceDescription {
  rawDescription: string;
  identity: string[];
  morphology: string[];
  materials: string[];
  compositionRestrictions: string[];
  environment: string[];
  style: string[];
  detectedSourceFraming: ReferenceSourceFramingTag;
  hasIndividualContinuityDetail: boolean;
}

export interface CompiledReferenceDescription {
  parsed: ParsedReferenceDescription;
  injectedText: string;
  compactInjectedText: string;
  includedBuckets: ReferenceDescriptionBucketKey[];
  excludedBuckets: ReferenceDescriptionBucketKey[];
  excludedCompositionClauses: string[];
  conflictNotesEs: string[];
}

export interface IdentityHierarchyResolution {
  activeMode: Exclude<MorphologicalContinuityMode, 'automatic'>;
  individualIdentityActive: boolean;
  suppressedVariationClauses: string[];
  filteredCharacterDesignText: string;
  preservedSharedLogicText: string;
  resolutionNotesEs: string[];
}

export interface ContinuityConflictNotice {
  code:
    | 'new_individual_vs_exact_identity'
    | 'family_morphology_vs_exact_geometry'
    | 'reference_role_continuity_incompatible';
  autoResolved: boolean;
  titleEs: string;
  detailEs: string;
  recommendationEs: string;
}

export interface ResolvedMorphologicalContinuity {
  requestedMode: MorphologicalContinuityMode;
  effectiveMode: Exclude<MorphologicalContinuityMode, 'automatic'>;
  modeLabelEs: string;
  activeDimensions: MorphologicalContinuityDimensionId[];
  activeDimensionLabelsEs: string[];
  subjectCategoryLabelEs: string;
  appliesToScene: boolean;
  compactDirectiveEn: string;
  structuredLinesEn: string[];
  isolationGuardEn: string;
  summaryEs: string;
  /** APE 1.3.2 semantic interpretation register derived from active reference role and scene intent */
  semanticRegister?: 'individual' | 'morphological_family' | 'design_family';
  /** APE 1.3.2 detected new-individual scene intent */
  newIndividualIntentDetected?: boolean;
  /** APE 1.3.2 detected continuity vs role/intent conflicts (auto-resolved or exposed transparently) */
  continuityConflicts?: ContinuityConflictNotice[];
}

export interface ReferenceCropRecommendation {
  refId: string;
  refName: string;
  sourceFramingTag: ReferenceSourceFramingTag;
  targetShotSize: ShotSizeId;
  recommendedLabelEs: string;
  reasonEs: string;
  isMetadataBased: true;
  suggestedCrop: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  hasPreparedDerivedAsset: boolean;
  preparedRefId?: string;
}

export interface ReferenceIntelligenceEvaluationItem {
  refId: string;
  refName: string;
  role: SceneReferenceRole;
  roleLabelEs: string;
  priority: SceneReferencePriority;
  classification: ReferenceIntelligenceClass;
  classificationLabelEs: string;
  relevanceScore: number;
  includedInFinalManifest: boolean;
  convertedToTextGuidance: boolean;
  textualGuidanceLine?: string;
  isPreparedDerived: boolean;
  originalRefId?: string;
  sourceFramingTag: ReferenceSourceFramingTag;
  hasContinuityDescription: boolean;
  reasonEs: string;
  isMetadataBased: true;
  /** APE 1.3.2 3-way functional reference taxonomy */
  taxonomyCategory?: ReferenceTaxonomyCategory;
  taxonomyLabelEs?: string;
}

export interface ReferenceManifestItem {
  orderNumber: number;
  refId: string;
  originalRefId?: string;
  isPreparedDerived: boolean;
  refName: string;
  fileName: string;
  dataUrl: string;
  role: SceneReferenceRole;
  roleLabelEs: string;
  roleEnglish: string;
  priority: SceneReferencePriority;
  priorityLabelEs: string;
  classification: ReferenceIntelligenceClass;
  classificationLabelEs: string;
  sourceFramingTag: ReferenceSourceFramingTag;
  reasonEs: string;
  /** APE 1.3.2 3-way functional reference taxonomy */
  taxonomyCategory?: ReferenceTaxonomyCategory;
  taxonomyLabelEs?: string;
}

export type ReferenceDiagnosticSeverity = 'info' | 'warning' | 'critical';
export type ReferenceDiagnosticNature = 'deterministic' | 'heuristic';

export interface ReferenceDiagnosticFinding {
  id: string;
  code:
    | 'missing_essential_reference'
    | 'conflicting_reference_roles'
    | 'reference_redundancy'
    | 'identity_vs_design_family_conflict'
    | 'source_vs_target_framing_conflict'
    | 'missing_individual_continuity_description'
    | 'excessive_reference_complexity'
    | 'reference_manifest_mismatch'
    | 'anatomical_deletion_vs_visibility'
    | 'model_capability_uncertainty'
    | 'new_individual_vs_exact_identity'
    | 'family_morphology_vs_exact_geometry'
    | 'locked_crop_vs_incompatible_scale'
    | 'optional_converted_to_mandatory'
    | 'lost_negation'
    | 'reference_role_continuity_incompatible';
  severity: ReferenceDiagnosticSeverity;
  nature: ReferenceDiagnosticNature;
  titleEs: string;
  detailEs: string;
  recommendationEs: string;
  affectedRefIds?: string[];
  isMetadataBased?: boolean;
  autoResolved?: boolean;
}

export interface ModelReferenceBudgetGuidance {
  modelProfileId: GenerativeModelProfileId;
  modelName: string;
  recommendedSoftLimit: number;
  recommendedRangeLabelEs: string;
  capabilityStatus: 'configurable_recommendation_unverified';
  uncertaintyNoteEs: string;
}

export interface ReferenceIntelligenceResult {
  selectionStrategy: ReferenceSelectionStrategy;
  budgetMode: ReferenceBudgetMode;
  effectiveBudgetLimit: number | null;
  modelBudgetGuidance: ModelReferenceBudgetGuidance;
  selectedCount: number;
  manifestCount: number;
  essentialCount: number;
  supportingCount: number;
  convertedToTextCount: number;
  evaluations: ReferenceIntelligenceEvaluationItem[];
  manifest: ReferenceManifestItem[];
  textualGuidanceLines: {
    refId: string;
    refName: string;
    role: SceneReferenceRole;
    targetSlot: 'visual_dna' | 'lighting_atmosphere' | 'subject_identity';
    textEn: string;
  }[];
  cropRecommendations: ReferenceCropRecommendation[];
  diagnostics: ReferenceDiagnosticFinding[];
  manifestConsistencyOk: boolean;
  summaryEs: string;
  metadataDisclaimerEs: string;
}

export type InstructionVisibilityStatus =
  | 'visible_relevant'
  | 'potentially_visible'
  | 'explicitly_excluded'
  | 'outside_framing'
  | 'unknown_visibility';

export interface ResolvedMotionChannelSpec {
  id: MotionPriorityChannelId;
  labelEs: string;
  englishLabel: string;
  state: MotionChannelState;
  locked: boolean;
  directiveEn: string;
}

export interface ResolvedMotionPrioritySpec {
  cameraMovementId: string;
  isDollyOut: boolean;
  isDollyIn: boolean;
  isStaticCamera: boolean;
  channels: ResolvedMotionChannelSpec[];
  cameraTrajectoryRuleEn: string;
  subjectStabilityRuleEn: string;
  secondaryMotionRuleEn?: string;
  environmentMotionRuleEn?: string;
  structureStabilityRuleEn: string;
  lightingStabilityRuleEn: string;
  summaryEs: string;
}

export type DnaProtectionTier =
  | 'immutable_source'
  | 'mandatory_identity'
  | 'explicit_composition'
  | 'technical_delivery'
  | 'applicable_treatment'
  | 'contextual_relevant'
  | 'optional_descriptive'
  | 'irrelevant';

export type CompressionOperation =
  | 'preserve'
  | 'summarize'
  | 'merge'
  | 'exclude';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export type ReferenceRelationshipClass =
  | 'complementary'
  | 'overlapping_compatible'
  | 'ambiguous'
  | 'potentially_conflicting'
  | 'explicitly_contradictory';

export type ReferenceScopeTag =
  | 'character_identity'
  | 'design_language'
  | 'facial_identity'
  | 'mask_helmet_geometry'
  | 'costume_design'
  | 'body_proportions'
  | 'materials'
  | 'pose'
  | 'composition'
  | 'lighting'
  | 'atmosphere'
  | 'visual_style'
  | 'continuity';

export interface ReferenceScopeRelationship {
  id: string;
  refAId: string;
  refAName: string;
  refBId: string;
  refBName: string;
  sharedRoleEs: string;
  classification: ReferenceRelationshipClass;
  classificationLabelEs: string;
  scopesA: ReferenceScopeTag[];
  scopesB: ReferenceScopeTag[];
  explanationEs: string;
}

export interface MandatoryConstraint {
  id: string;
  category:
    | 'mandatory_identity'
    | 'explicit_composition'
    | 'technical_delivery'
    | 'applicable_treatment'
    | 'cinematic_intent'
    | 'negative_restriction'
    | 'positive_preservation'
    | 'reference_association';
  sourceKey: VisualDnaFieldKey | 'scene' | 'framing' | 'delivery' | 'references';
  sourceLabelEs: string;
  textEn: string;
  matchTokens: string[];
  exactPhrase?: string;
  polarity?: 'positive' | 'negative';
  prohibitedCore?: string;
  numericValues?: string[];
  referenceOrderTag?: string;
  locked: boolean;
  restorable: boolean;
}

export interface ConstraintCoverageItem {
  constraint: MandatoryConstraint;
  status: 'covered' | 'restored' | 'missing' | 'polarity_inverted';
}

export interface ConstraintCoverageReport {
  total: number;
  coveredCount: number;
  restoredCount: number;
  missingCount: number;
  invertedCount: number;
  items: ConstraintCoverageItem[];
}

export interface LanguageNormalizationMapping {
  original: string;
  normalized: string;
  sourceLabelEs: string;
}

export interface LanguageNormalizationWarning {
  id: string;
  sourceLabelEs: string;
  untranslatedTerms: string[];
  excerpt: string;
  messageEs: string;
}

export interface FinalValidationFinding {
  id: string;
  severity: ValidationSeverity;
  checkDomain:
    | 'semantic_integrity'
    | 'mandatory_coverage'
    | 'composition_preservation'
    | 'framing_metrics'
    | 'reference_scope'
    | 'global_redundancy'
    | 'language_consistency'
    | 'technical_delivery'
    | 'cinematic_intent'
    | 'scene_source';
  domainLabelEs: string;
  titleEs: string;
  detailEs: string;
  sourceAttributeEs?: string;
}

export interface SceneVisibilityProfile {
  subjectType: 'character' | 'object_machine' | 'environment_architecture' | 'mixed';
  shotSize: ShotSizeId;
  shotTightness: 'extreme_tight' | 'tight' | 'medium' | 'wide';
  subjectScale: FramingSubjectScale;
  backgroundVisibility: FramingBackgroundVisibility;
  architectureVisible: boolean;
  environmentVisible: 'none' | 'minimal' | 'moderate' | 'extensive';
  characterVisible: boolean;
  /** True when the scene specifies a rear-facing / seen-from-behind subject (APE 1.2.2) */
  isRearFacing: boolean;
  faceOrMaskFocus: boolean;
  upperGarmentVisible: boolean;
  fullBodyVisible: boolean;
  objectDetailFocus: boolean;
  atmosphereVisible: boolean;
  explicitHexRequired: boolean;
  visibleDomainsEs: string[];
  hiddenDomainsEs: string[];
  summaryEs: string;
  /** APE 1.3.0 Universal Subject Intelligence profile shared by still-image & animation */
  subjectProfile?: SubjectIntelligenceProfile;
}

export interface CompressionTraceEntry {
  id: string;
  operation: CompressionOperation;
  sourceAttributeKey: VisualDnaFieldKey | 'framing' | 'palette' | 'references' | 'scene';
  sourceLabelEs: string;
  locked: boolean;
  tier: DnaProtectionTier;
  originalCharCount: number;
  resultingCharCount: number;
  originalExcerpt: string;
  resultingExcerpt: string;
  removedClauses?: string[];
  mergedFromKeys?: VisualDnaFieldKey[];
  mergedFromLabelsEs?: string[];
  reasonEs: string;
}

export interface DnaCategoryDiagnostic {
  key: VisualDnaFieldKey;
  labelEs: string;
  englishLabel: string;
  locked: boolean;
  tier: DnaProtectionTier;
  operation: CompressionOperation;
  value: string;
  originalValue: string;
  removedClauses?: string[];
  reasonEs: string;
}

export interface SelectiveDnaResult {
  included: DnaCategoryDiagnostic[];
  excluded: DnaCategoryDiagnostic[];
  compressedLines: {
    id: string;
    key: VisualDnaFieldKey | 'merged_style_era' | 'merged_look_optics';
    englishLabel: string;
    locked: boolean;
    operation: CompressionOperation;
    value: string;
    sourceKeys: VisualDnaFieldKey[];
    targetSlot: 'subject_identity' | 'visual_dna' | 'lighting_atmosphere' | 'restrictions';
  }[];
  trace: CompressionTraceEntry[];
  excludedClausesCount: number;
  normalizationMappings: LanguageNormalizationMapping[];
  normalizationWarnings: LanguageNormalizationWarning[];
}

export interface IsolatedReferenceDirective {
  orderNumber: number;
  refId: string;
  refName: string;
  role: SceneReferenceRole;
  roleLabelEs: string;
  roleEnglish: string;
  priority: SceneReferencePriority;
  priorityLabelEs: string;
  priorityEnglish: string;
  instruction: string;
  compactInstruction: string;
  isolationClause: string;
  referenceContext?: string;
  compiledContinuityDescription?: string;
  filteredOutClauses?: string[];
  detectedScopes?: ReferenceScopeTag[];
  classification?: ReferenceIntelligenceClass;
  isPreparedDerived?: boolean;
}

export type RedundancyCategory =
  | 'duplicate'
  | 'semantic_overlap'
  | 'cinematic_term'
  | 'style'
  | 'negative'
  | 'irrelevant_dna'
  | 'reference';

export interface RemovedRedundancyEntry {
  category: RedundancyCategory;
  categoryLabelEs: string;
  removedText: string;
  keptContext: string;
  reasonEs: string;
}

export type ConflictDomain =
  | 'shot_type'
  | 'camera_angle'
  | 'orientation'
  | 'posture'
  | 'cropping'
  | 'scale'
  | 'framing_metrics'
  | 'lighting'
  | 'color_palette'
  | 'reference_role'
  | 'character_identity'
  | 'locked_dna'
  | 'polarity_conflict'
  | 'cinematic_effect'
  | 'source_keyframe';

export interface ConflictResolutionOption {
  value: ConflictResolutionChoice;
  labelEs: string;
}

export interface PromptConflictEntry {
  id: string;
  severity: 'auto_resolved' | 'mandatory_warning';
  domain: ConflictDomain;
  domainLabelEs: string;
  titleEs: string;
  descriptionEs: string;
  sourceA: string;
  sourceB: string;
  resolutionEs: string;
  appliedRuleEs: string;
  resolvable: boolean;
  selectedChoice?: ConflictResolutionChoice;
  options?: ConflictResolutionOption[];
}

export interface ConflictAnalysisResult {
  conflicts: PromptConflictEntry[];
  /** Flags that guide downstream section assembly without mutating project Visual DNA */
  suppressSceneLighting?: boolean;
  suppressDnaLighting?: boolean;
  suppressConflictingRefComposition?: boolean;
  suppressSceneColorTerms?: boolean;
  suppressFramingCustomOverride?: boolean;
  /** APE 1.2.2: Scene explicitly prohibits film grain (and Film Grain effect is disabled) */
  suppressDnaFilmGrain?: boolean;
  /** APE 1.2.2: Film Grain effect explicitly enabled, overriding generic negative grain bans */
  suppressGenericGrainNegation?: boolean;
  /** APE 1.2.2: Contextual suppression of facial microdetail requirements (e.g. rear-facing / EWS) */
  suppressDnaFacialMicrodetails?: boolean;
  appliedOverridesEs?: string[];
  suppressedInstructionsEs?: string[];
  deprioritizedRefIds: Set<string>;
}

export interface ValidationReportItem {
  id: string;
  categoryLabelEs: string;
  titleEs: string;
  detailEs: string;
  severity: 'error' | 'warning' | 'resolved' | 'info';
}

export interface ActiveCinematicEffectReportItem {
  id: CinematicEffectId;
  labelEs: string;
  intensityLabelEs: string;
  timingLabelEs: string;
  timingValid: boolean;
  timingErrorEs?: string;
}

/**
 * APE 1.3.0 Pre-Assembly Prompt Validation Report (Spanish UI labels, never emitted into English prompt).
 */
export interface PromptValidationReport {
  engineVersion: '1.3.2';
  mode: 'image' | 'animation';
  sourceKeyframePriorityActive: boolean;
  sourceKeyframeStatusEs: string;
  detectedContradictions: ValidationReportItem[];
  autoResolvedConflicts: ValidationReportItem[];
  appliedOverrides: ValidationReportItem[];
  suppressedIrrelevant: ValidationReportItem[];
  activeCinematicEffects: ActiveCinematicEffectReportItem[];
  unresolvedWarnings: ValidationReportItem[];
}

export interface AnimationPromptResult {
  engineVersion: '1.3.2';
  prompt: string;
  sourceKeyframePriorityActive: boolean;
  activeCinematicEffects: ActiveCinematicEffectReportItem[];
  validationReport: PromptValidationReport;
  subjectProfile?: SubjectIntelligenceProfile;
  motionPriority?: ResolvedMotionPrioritySpec;
}

export interface SceneConsistencyWarning {
  id: string;
  severity: 'warning' | 'info';
  fieldLabelEs: string;
  titleEs: string;
  descriptionEs: string;
  currentSummary: string;
  approvedSummary: string;
}

export interface LengthTargetRange {
  min: number;
  max: number;
}

export interface PromptBlock {
  id: string;
  heading: string;
  lines: string[];
  protected?: boolean;
}

export interface ModelFormatContext {
  projectName: string;
  sceneNumber: number;
  sceneName: string;
  aspectRatio: string;
  resolution: string;
  durationSeconds: number;
  shotCode: string;
  shotLabelEn: string;
  framingLockEnabled: boolean;
  promptMode: AdaptivePromptMode;
  compositionFirst: boolean;
  referenceIsolation: boolean;
  hasReferences: boolean;
  cameraMovementEn?: string;
  /** APE 1.2.3: Artistic medium neutrality flags derived strictly from the active project/scene */
  isNonPhotographic?: boolean;
  requestsCinematicStyle?: boolean;
}

export interface GenerativeModelProfile {
  id: GenerativeModelProfileId;
  name: string;
  category: 'image' | 'video' | 'multimodal';
  summaryEs: string;
  /** Internal soft optimization length goals (never hard mechanical truncation limits) */
  lengthTargets: Record<AdaptivePromptMode, LengthTargetRange | null>;
  formatPrompt: (blocks: PromptBlock[], ctx: ModelFormatContext) => string;
}

export interface PromptDiagnostics {
  engineVersion: '1.3.2';
  /** Legacy alias equal to unoptimizedCharCount for backward compatibility */
  originalCharCount: number;
  /** Length of the current unoptimized full prompt generated from current scene & project fields */
  unoptimizedCharCount: number;
  /** Length of the stored/approved prompt currently saved on the scene (null if none saved) */
  storedPromptCharCount: number | null;
  /** True when the stored prompt belongs to an approved scene */
  storedPromptIsApproved: boolean;
  /** Percentage delta of optimized prompt vs. stored prompt (null if no stored prompt) */
  deltaVsStoredPercent: number | null;
  optimizedCharCount: number;
  deltaPercent: number;
  visibilityProfile: SceneVisibilityProfile;
  subjectProfile?: SubjectIntelligenceProfile;
  includedDnaCategories: DnaCategoryDiagnostic[];
  excludedDnaCategories: DnaCategoryDiagnostic[];
  compressionTrace: CompressionTraceEntry[];
  excludedClausesCount: number;
  activeReferenceRoles: {
    orderNumber: number;
    refId: string;
    refName: string;
    roleLabelEs: string;
    priorityLabelEs: string;
    detectedScopes?: ReferenceScopeTag[];
  }[];
  referenceRelationships: ReferenceScopeRelationship[];
  removedRedundancies: RemovedRedundancyEntry[];
  detectedConflicts: PromptConflictEntry[];
  sceneConsistencyWarnings: SceneConsistencyWarning[];
  constraintCoverage: ConstraintCoverageReport;
  languageNormalizationMappings: LanguageNormalizationMapping[];
  languageNormalizationWarnings: LanguageNormalizationWarning[];
  validationFindings: FinalValidationFinding[];
  /** APE 1.2.2 structured pre-assembly validation report */
  validationReport: PromptValidationReport;
  targetLengthRange: LengthTargetRange | null;
  lengthStatus: 'within_target' | 'above_target' | 'below_target' | 'unbounded';
  lengthWarningEs?: string;
  technicalDeliveryNoteEs: string;
  semanticEngineNoteEs: string;
  modelProfileId: GenerativeModelProfileId;
  modelProfileLabel: string;
  promptMode: AdaptivePromptMode;
  promptModeLabelEs: string;
  /** APE 1.3.1 Reference Intelligence, Adaptive Budget, Ordered Manifest & Diagnostics */
  referenceIntelligence?: ReferenceIntelligenceResult;
  /** APE 1.3.1 Universal Morphological Continuity resolution */
  morphologicalContinuity?: ResolvedMorphologicalContinuity;
  /** APE 1.3.1 Deterministic semantic hierarchy resolution between Visual DNA and individual identity */
  identityHierarchy?: IdentityHierarchyResolution;
}

export interface AdaptivePromptResult {
  optimizedPrompt: string;
  baselinePrompt: string;
  diagnostics: PromptDiagnostics;
  config: AdaptivePromptConfig;
}

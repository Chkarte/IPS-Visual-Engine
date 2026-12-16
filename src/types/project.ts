export type SaveStatus = 'saved' | 'saving' | 'error';

export type WorkspaceSection =
  | 'projects'
  | 'tech_vehicle_studio'
  | 'ambiance_studio'
  | 'director_ai'
  | 'reference_studio'
  | 'references'
  | 'dna'
  | 'scene_director'
  | 'prompt_builder'
  | 'animation_director'
  | 'storyboard'
  | 'continuity'
  | 'seo_studio';

export type ProjectProductionType = 'narrative' | 'ambiance' | 'tech_vehicle';

export type TechVehicleSubtype =
  | 'motorcycle'
  | 'car'
  | 'rover'
  | 'hyper_pod'
  | 'flying_craft'
  | 'random';

export type TechVehicleArchetype = TechVehicleSubtype;

export type TechVehicleCreationMode = 'reference_fusion' | 'free_concept';

export type TechVehicleVariationMode =
  | 'creative_variation'
  | 'subtle_variation'
  | 'faithful_morphology';

export interface TechVehicleVariationDirective {
  id: string;
  index: number;
  labelEs: string;
  summaryEs: string;
  architectureTwistEn: string;
  productIntegrationEn: string;
}

export interface TechVehicleConceptSpec {
  id: string;
  codename: string;
  resolvedSubtype: Exclude<TechVehicleSubtype, 'random'>;
  titleEs: string;
  summaryEs: string;
  chassisPromptEn?: string;
  chassisArchitectureEn?: string;
  armorPanelsAndLiveryEn?: string;
  exposedMechanicsEn?: string;
  propulsionOrWheelsEn?: string;
  cockpitControlsEn?: string;
  materialsPromptEn?: string;
  hardwarePromptEn?: string;
  paletteColors?: { name: string; hex: string; usage?: string }[];
  createdAt?: number;
}

export interface TechVehicleFusionProfile {
  detectedSubtype?: TechVehicleSubtype;
  productNameEs: string;
  productBrandMark: string;
  productDominantColorEn: string;
  productMaterialsEn: string;
  productHardwareMotifsEn: string;
  vehicleSummaryEs: string;
  vehicleMorphologyEn: string;
  hasExposedMechanics: boolean;
  paletteColors: { name: string; hex: string; role?: 'primary' | 'secondary' | 'accent'; usage?: string }[];
  analyzedAt: number;
  vehicleRefId?: string | null;
  productRefId?: string | null;
}

// =============================================================================
// AMBIANCE STUDIO TYPES (Mirrors Hi-Tech Sony Studio Architecture)
// =============================================================================

export type AmbianceCreationMode = 'seed_reference' | 'from_seed' | 'free_world';

export type AmbianceWorldArchetype =
  | 'nature'
  | 'sacred'
  | 'ancient_sanctuary'
  | 'cyber_rain'
  | 'cosmic'
  | 'cozy_interior'
  | 'random';

export type AmbianceMotionMood = 'ultra_still' | 'gentle_drift' | 'cinematic_slow';

export type AmbianceFidelityMode =
  | 'balanced_expansion'
  | 'balanced_world'
  | 'strict_world_lock';

export interface AmbianceWorldConceptSpec {
  id: string;
  codename: string;
  resolvedArchetype: Exclude<AmbianceWorldArchetype, 'random'>;
  titleEs: string;
  summaryEs: string;
  environmentPromptEn: string;
  architecturePromptEn: string;
  lightingPromptEn: string;
  atmospherePromptEn: string;
  soundscapeEs: string;
  paletteColors: { name: string; hex: string }[];
  createdAt: number;
}

export interface AmbianceWorldProfile {
  worldTitleEs?: string;
  worldSummaryEs?: string;
  detectedArchetype?: AmbianceWorldArchetype;
  environmentSummaryEs?: string;
  environmentSignatureEn?: string;
  architectureSummaryEs?: string;
  architectureAndMaterialsEn?: string;
  architecturalMotifsEn?: string;
  lightingSummaryEs?: string;
  lightingAndTimeEn?: string;
  lightingSignatureEn?: string;
  weatherAndAtmosphereEs?: string;
  atmosphereAndWeatherEn?: string;
  atmosphereEn?: string;
  materialsAndTexturesEs?: string;
  materialsAndTexturesEn?: string;
  scene00LoopCueEs?: string;
  soundscapeSuggestionEs?: string;
  soundscapeCueEn?: string;
  recommendedSoundscapeEn?: string;
  dominantColors?: { name: string; hex: string; role?: 'primary' | 'secondary' | 'accent'; usage?: string }[];
  paletteColors?: { name: string; hex: string; usage?: string }[];
  analyzedAt: number;
  seedRefId?: string | null;
  moodRefId?: string | null;
}

export type ReferenceCategoryId =
  | 'master'
  | 'architecture'
  | 'characters'
  | 'interiors'
  | 'atmosphere'
  | 'color_palette'
  | 'materials'
  | 'tech_props'
  | 'cinematography'
  | 'approved_scenes'
  | 'custom';

export type ReferenceRole = 'aesthetic' | 'character' | 'architecture' | 'composition';

export type SceneReferenceRole =
  | 'aesthetic'
  | 'character_identity'
  | 'character_design_language'
  | 'mask_object_design'
  | 'pose'
  | 'composition_framing'
  | 'composition'
  | 'framing'
  | 'architectural'
  | 'lighting_atmosphere'
  | 'lighting'
  | 'atmosphere'
  | 'color_palette'
  | 'materials_textures'
  | 'costume_accessories'
  | 'visual_continuity'
  | 'custom';

export type SceneReferencePriority = 'high' | 'medium' | 'low';

export interface SceneReferenceControl {
  role: SceneReferenceRole;
  priority: SceneReferencePriority;
  instructions: string;
  customInstruction?: string;
}

export type ReferenceIntelligenceClass =
  | 'essential'
  | 'supporting'
  | 'redundant_or_weak'
  | 'text_preferred';

export type ReferenceSourceFramingTag =
  | 'unspecified'
  | 'full_body'
  | 'turnaround'
  | 'multi_subject'
  | 'extreme_close_up'
  | 'close_up'
  | 'medium_close_up'
  | 'medium_shot'
  | 'medium_wide'
  | 'full_shot'
  | 'wide_shot'
  | 'extreme_wide';

export type ReferenceTaxonomyCategory =
  | 'exact_subject_identity'
  | 'design_family'
  | 'environment_material_atmosphere';

export interface VisualReference {
  id: string;
  category: ReferenceCategoryId;
  role: ReferenceRole;
  name: string;
  description: string;
  priority: number;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  uploadedAt: number;
  width?: number;
  height?: number;
  archived?: boolean;
  sourceFramingTag?: ReferenceSourceFramingTag;
  taxonomyCategory?: ReferenceTaxonomyCategory;
  tags?: string[];
  derivedFromReferenceId?: string;
  derivedCropRect?: { x: number; y: number; width: number; height: number };
  preparedCropDataUrl?: string;
  preparedCropNote?: string;
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  role?: string;
  usage?: string;
}

export interface VisualDna {
  artisticStyle: string;
  visualGenre: string;
  period: string;
  architecturalLanguage: string;
  characterDesign: string;
  environmentalDesign: string;
  materialsAndTextures: string;
  colorPalette: ColorSwatch[];
  colorGrading: string;
  saturationAndContrast: string;
  lightingDirectionIntensity: string;
  atmosphericDensity: string;
  filmGrain: string;
  photographicTreatment: string;
  visualRestrictions: string;
}

export type VisualDnaFieldKey = keyof VisualDna;

export type LockedDnaMap = Record<VisualDnaFieldKey, boolean>;

export type AspectRatioId = '9:16' | '16:9' | '4:5' | '1:1' | '2.39:1';

export type ResolutionId = '720p' | '1080p' | '1K' | '2K' | '4K';

export type ShotSizeId =
  | 'extreme_wide'
  | 'wide_shot'
  | 'full_shot'
  | 'medium_wide'
  | 'medium_shot'
  | 'medium_close_up'
  | 'close_up'
  | 'extreme_close_up';

export type CameraMovementId =
  | 'static'
  | 'dolly_in'
  | 'dolly_out'
  | 'pan_left'
  | 'pan_right'
  | 'tilt_up'
  | 'tilt_down'
  | 'tracking'
  | 'crane_up'
  | 'crane_down'
  | 'orbit';

export type AnimationIntensityId = 'subtle' | 'moderate' | 'dynamic';

export type CinematicEffectId =
  | 'filmGrain'
  | 'filmDust'
  | 'filmScratches'
  | 'lensFlare'
  | 'filmFlicker';

export type CinematicEffectIntensity = 'subtle' | 'moderate' | 'strong';

export type CinematicEffectTimingMode =
  | 'entire_shot'
  | 'beginning'
  | 'end'
  | 'custom_range';

export interface CinematicEffectSetting {
  enabled: boolean;
  intensity: CinematicEffectIntensity;
  timingMode: CinematicEffectTimingMode;
  startSeconds?: number;
  endSeconds?: number;
  notes?: string;
}

export type SceneCinematicEffectsConfig = Record<
  CinematicEffectId,
  CinematicEffectSetting
>;

export type FramingSubjectScale =
  | 'automatic'
  | 'small'
  | 'medium'
  | 'large'
  | 'dominant';

export type FramingScaleMode =
  | 'automatic'
  | 'qualitative'
  | 'explicit_percent'
  | 'unspecified';

export type FramingSubjectPosition =
  | 'automatic'
  | 'centered'
  | 'left_third'
  | 'right_third'
  | 'foreground'
  | 'midground'
  | 'background';

export type FramingHeadroomId =
  | 'automatic'
  | 'minimal'
  | 'tight'
  | 'balanced'
  | 'generous'
  | 'expansive';

export type FramingNegativeSpaceId =
  | 'automatic'
  | 'minimal'
  | 'moderate'
  | 'balanced'
  | 'generous'
  | 'extensive'
  | 'expansive';

export type FramingBackgroundVisibility =
  | 'automatic'
  | 'minimal'
  | 'moderate'
  | 'extensive'
  | 'unspecified';

export type FramingContextMode =
  | 'character'
  | 'environment_architecture'
  | 'object_machine';

export interface SceneFramingControl {
  enabled: boolean;
  subjectScale: FramingSubjectScale;
  subjectScalePercent: number | null;
  scaleMode: FramingScaleMode;
  lowerCropBoundary: string;
  subjectPosition: FramingSubjectPosition;
  headroom: FramingHeadroomId;
  negativeSpace: FramingNegativeSpaceId;
  backgroundVisibility: FramingBackgroundVisibility;
  customInstructions: string;
  contextMode?: FramingContextMode;
}

export type GenerativeModelProfileId =
  | 'google_flow_nano_banana'
  | 'google_flow_veo'
  | 'adobe_firefly'
  | 'midjourney'
  | 'kling_ai'
  | 'universal';

export type AdaptivePromptMode = 'reference_first' | 'compact' | 'balanced' | 'full_dna';

export type ConflictResolutionChoice =
  | 'prefer_dna'
  | 'prefer_scene'
  | 'prefer_reference'
  | 'keep_both'
  | 'follow_scene_direction'
  | 'follow_reference'
  | 'follow_dna'
  | 'blend';

export interface AdaptivePromptConfig {
  modelProfile: GenerativeModelProfileId;
  promptMode: AdaptivePromptMode;
  selectiveVisualDna: boolean;
  compositionFirst: boolean;
  referenceIsolation: boolean;
  redundancyRemoval: boolean;
  conflictResolution: boolean;
  conflictResolutions?: Record<string, ConflictResolutionChoice>;
}

export type ReferenceBudgetMode = 'automatic' | 'user_limit' | 'unlimited';

export type ReferenceSelectionStrategy =
  | 'automatic_recommendation'
  | 'manual_selection';

export interface SceneReferenceBudgetConfig {
  mode: ReferenceBudgetMode;
  maxReferences?: number;
  protectEssential: boolean;
  convertSupportingToText: boolean;
}

export interface SceneCompositionIsolationConfig {
  strictIsolation?: boolean;
  isolatePose: boolean;
  isolateCameraAngle: boolean;
  isolateFraming: boolean;
  isolateBackground: boolean;
  isolateLighting: boolean;
  preferVisibilityCropTerminology: boolean;
}

export interface SceneReferenceIntelligenceConfig {
  selectionStrategy: ReferenceSelectionStrategy;
  budget: SceneReferenceBudgetConfig;
  compositionIsolation: SceneCompositionIsolationConfig;
  excludedRecommendedRefIds?: string[];
  preparedReferenceMap?: Record<string, string>;
}

export type MotionChannelState =
  | 'static'
  | 'subtle'
  | 'controlled'
  | 'dynamic'
  | 'custom';

export type MotionPriorityChannelId =
  | 'camera'
  | 'primary_subject'
  | 'secondary_subject'
  | 'environment'
  | 'structure'
  | 'lighting';

export interface SceneMotionPriorityConfig {
  enabled?: boolean;
  camera: MotionChannelState;
  cameraLocked?: boolean;
  primarySubject?: MotionChannelState;
  primarySubjectLocked?: boolean;
  secondarySubject?: MotionChannelState;
  secondarySubjectNotes?: string;
  subject?: MotionChannelState;
  environment?: MotionChannelState;
  structure?: MotionChannelState;
  structureLocked?: boolean;
  lighting?: MotionChannelState;
  lightingLocked?: boolean;
  lighting_atmosphere?: MotionChannelState;
  lockStaticSubjectWhenImmobile?: boolean;
  customNotes?: string;
}

export type MorphologicalContinuityMode =
  | 'automatic'
  | 'design_family'
  | 'morphological_family'
  | 'individual_identity'
  | 'strict_morphological'
  | 'custom';

export type MorphologicalContinuityDimensionId =
  | 'individual_identity'
  | 'structural_morphology'
  | 'relative_proportions'
  | 'distinctive_silhouette'
  | 'construction_or_anatomical_logic'
  | 'surface_materials'
  | 'distinctive_features'
  | 'accessories_and_attachments';

export interface SceneMorphologicalContinuityConfig {
  enabled?: boolean;
  mode: MorphologicalContinuityMode;
  dimensions?: Partial<Record<MorphologicalContinuityDimensionId, boolean>>;
  lockedDimensions?: MorphologicalContinuityDimensionId[];
  allowPoseAdaptation?: boolean;
  allowFramingAdaptation?: boolean;
  customNotes?: string;
  customContinuityNote?: string;
}

export type SubjectCategoryId =
  | 'human'
  | 'humanoid_robot'
  | 'non_humanoid_robot'
  | 'animal'
  | 'fictional_creature'
  | 'product'
  | 'vehicle'
  | 'architecture'
  | 'natural_environment'
  | 'interior_environment'
  | 'abstract_subject'
  | 'multiple_subjects'
  | 'no_subject'
  | 'unknown_custom'
  | 'auto';

export interface SceneSubjectClassification {
  mode: 'auto' | 'manual';
  primaryCategory?: SubjectCategoryId;
  secondaryCategories?: SubjectCategoryId[];
  customLabel?: string;
}

export interface AnimationConfig {
  cameraMovement: CameraMovementId;
  intensity: AnimationIntensityId;
  durationSeconds: number;
  cameraNotes: string;
  subjectMovement: string;
  environmentalMovement: string;
  motionRestrictions: string;
  preventMorphing?: boolean;
  preventFlickering?: boolean;
  preventSpontaneousObjects?: boolean;
  preventUnintendedCamera?: boolean;
  promptStyle: 'concise' | 'detailed';
  generatedPrompt: string;
  isPromptManuallyEdited: boolean;
  cinematicEffects?: SceneCinematicEffectsConfig;
  motionPriority?: SceneMotionPriorityConfig;
}

export interface SceneImageVersion {
  id: string;
  label: string;
  dataUrl: string;
  fileName: string;
  uploadedAt: number;
  notes: string;
  approved?: boolean;
  promotedToReferenceId?: string | null;
  promptSnapshot?: string;
  referenceIdsSnapshot?: string[];
  continuityScore?: number;
}

export type ContinuityCriterionKey =
  | 'character'
  | 'architecture'
  | 'color'
  | 'lighting'
  | 'material'
  | 'atmosphere'
  | 'photographic';

export type ContinuityRating = 'consistent' | 'review' | 'deviation' | 'pending';

export interface SceneContinuityChecklist {
  criteria?: Record<ContinuityCriterionKey, ContinuityRating>;
  comparedReferenceId?: string | null;
  notes?: string;
  updatedAt?: number;
  evaluatedAt?: number | null;
}

export interface Scene {
  id: string;
  number: number;
  name: string;
  status: 'draft' | 'in_progress' | 'review' | 'approved';
  durationSeconds: number;
  aspectRatio: AspectRatioId;
  resolution: ResolutionId;
  modelTarget?: string;
  targetModelId: string;
  seed?: string;
  customDirectionBrief?: string;
  narrativeDescription: string;
  charactersInvolved: string;
  locationAndEnvironment: string;
  subjectAction: string;
  shotSize: ShotSizeId;
  focalLength: string;
  cameraAngle: string;
  depthOfField: string;
  composition: string;
  lighting: string;
  atmosphere?: string;
  negativeInstructions: string;
  selectedReferenceIds: string[];
  referenceControls?: Record<string, SceneReferenceControl>;
  visualContinuityInstruction?: string;
  framingControl?: SceneFramingControl;
  adaptivePrompt?: AdaptivePromptConfig;
  referenceBudget?: SceneReferenceBudgetConfig;
  referenceIntelligence?: SceneReferenceIntelligenceConfig;
  compositionIsolation?: SceneCompositionIsolationConfig;
  morphologicalContinuity?: SceneMorphologicalContinuityConfig;
  subjectCategory?: SubjectCategoryId;
  subjectClassification?: SceneSubjectClassification;
  generatedPrompt: string;
  isPromptManuallyEdited: boolean;
  promptFormat?: 'detailed' | 'compact';
  animation: AnimationConfig;
  versions: SceneImageVersion[];
  activeVersionId: string | null;
  continuity?: SceneContinuityChecklist;
  continuityChecklist?: SceneContinuityChecklist;
  notes?: string;
}

export interface ModelCapabilitySpec {
  id: string;
  name: string;
  vendor?: string;
  provider?: string;
  statusLabel?: string;
  category?: 'image' | 'video';
  maxReferences?: number;
  supportedAspectRatios: AspectRatioId[];
  supportedResolutions: ResolutionId[];
  promptStyleNote?: string;
  notes?: string;
  supportsSeed?: boolean;
  supportsNegativePrompt?: boolean;
}

export type SeoPlatformId = 'youtube' | 'tiktok' | 'instagram';
export type SeoFormatGoalId =
  | 'auto'
  | 'short_vertical'
  | 'long_horizontal'
  | 'long_landscape'
  | 'ambient_loop'
  | 'ambiance_loop'
  | 'reel_carousel';
export type SeoLanguageId = 'es' | 'en' | 'bilingual';

export interface SeoPlatformPackage {
  platform: SeoPlatformId;
  generatedAt: number;
  selectedTitle: string;
  titleOptions: string[];
  hookText: string;
  descriptionOrCaption: string;
  hashtags: string[];
  tags: string[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  pinnedCommentOrCta: string;
  thumbnailOrCoverText: string;
  altTextOrAccessibility: string;
  audioTitle: string;
  instagramTopics: string[];
  bestPostingNoteEs: string;
  algorithmStrategyNotesEs: string[];
  checklistCompletedIds: string[];
}

export interface ProjectSeoStudioState {
  lastPlatform?: SeoPlatformId;
  formatGoal: SeoFormatGoalId;
  language: SeoLanguageId;
  targetAudience?: string;
  audienceNotes?: string;
  channelNiche?: string;
  creatorNotes?: string;
  packages: Partial<Record<SeoPlatformId, SeoPlatformPackage>>;
  updatedAt?: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  creativeConcept: string;
  productionType: ProjectProductionType;
  vehicleSubtype?: TechVehicleSubtype;
  techVehicleSubtype?: TechVehicleSubtype;
  techVehicleArchetype?: TechVehicleSubtype;
  techVehicleMode?: TechVehicleCreationMode;
  techVehicleCreationMode?: TechVehicleCreationMode;
  techVehicleVariationMode?: TechVehicleVariationMode;
  techVehicleVariation?: TechVehicleVariationDirective | null;
  techVehicleFrontWheelEarcup?: boolean;
  techVehicleCustomFusionNote?: string;
  techVehicleConcept?: TechVehicleConceptSpec | null;
  techVehicleFusionProfile?: TechVehicleFusionProfile | null;
  activeTechVehicleRefId?: string | null;
  ambianceMode?: AmbianceCreationMode;
  ambianceCreationMode?: AmbianceCreationMode;
  ambianceArchetype?: AmbianceWorldArchetype;
  ambianceMotionMood?: AmbianceMotionMood;
  ambianceFidelityMode?: AmbianceFidelityMode;
  ambianceAspectRatio?: '16:9' | '9:16';
  ambianceSoundscapeNote?: string;
  ambianceSoundscapeProfile?: string;
  ambianceCustomNote?: string;
  ambianceWorldConcept?: AmbianceWorldConceptSpec | null;
  ambianceWorldProfile?: AmbianceWorldProfile | null;
  presetId: string;
  coverImageUrl?: string;
  visualDna: VisualDna;
  lockedDna: LockedDnaMap;
  references: VisualReference[];
  scenes: Scene[];
  seoStudio?: ProjectSeoStudioState;
  createdAt: number;
  updatedAt: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

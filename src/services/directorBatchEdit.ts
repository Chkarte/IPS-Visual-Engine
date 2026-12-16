import { Project, Scene, VisualDna } from '../types/project';
import {
  DirectorProjectBatchEdit,
  DirectorScenePatch,
  DirectorVisualDnaPatch,
} from './geminiClient';

export type EditableDnaStringKey = Exclude<keyof VisualDna, 'colorPalette'>;

export const DNA_FIELD_LABELS_ES: Record<EditableDnaStringKey, string> = {
  artisticStyle: 'Estilo artístico',
  visualGenre: 'Género visual',
  period: 'Época / Periodo',
  architecturalLanguage: 'Lenguaje arquitectónico',
  characterDesign: 'Diseño de personajes / sujeto',
  environmentalDesign: 'Diseño ambiental',
  materialsAndTextures: 'Materiales y texturas',
  colorGrading: 'Color grading',
  saturationAndContrast: 'Saturación y contraste',
  lightingDirectionIntensity: 'Iluminación',
  atmosphericDensity: 'Atmósfera',
  filmGrain: 'Grano fílmico',
  photographicTreatment: 'Tratamiento fotográfico',
  visualRestrictions: 'Restricciones visuales',
};

export interface ApplyBatchEditOptions {
  applyDna?: boolean;
  applyVisualDna?: boolean;
  selectedSceneNumbers?: number[];
  preserveApprovedScenes?: boolean;
}

export function getDnaPatchFieldKeys(
  patch?: DirectorVisualDnaPatch | null
): EditableDnaStringKey[] {
  if (!patch) return [];
  return (Object.keys(DNA_FIELD_LABELS_ES) as EditableDnaStringKey[]).filter(
    (k) => typeof patch[k] === 'string' && patch[k]!.trim().length > 0
  );
}

export function getScenePatchSummaryLabelsEs(patch: DirectorScenePatch): string[] {
  const labels: string[] = [];
  if (patch.name) labels.push('Título');
  if (patch.narrativeDescription) labels.push('Narrativa');
  if (patch.charactersInvolved !== undefined) labels.push('Sujetos');
  if (patch.locationAndEnvironment) labels.push('Entorno');
  if (patch.subjectAction) labels.push('Acción');
  if (patch.composition) labels.push('Composición');
  if (patch.lighting) labels.push('Iluminación');
  if (patch.atmosphere) labels.push('Atmósfera');
  if (patch.shotSize) labels.push('Tamaño de plano');
  if (patch.cameraAngle) labels.push('Ángulo');
  if (patch.focalLength) labels.push('Lente');
  if (patch.durationSeconds) labels.push('Duración');
  if (patch.negativeInstructions) labels.push('Restricciones');
  if (patch.animation && Object.keys(patch.animation).length > 0) labels.push('Animación');
  return labels;
}

export function applyDirectorBatchEditToProject(
  project: Project,
  batchEdit: DirectorProjectBatchEdit,
  options?: ApplyBatchEditOptions
): { project: Project; updatedDnaCount: number; updatedScenesCount: number } {
  const applyDna = options?.applyDna !== false;
  const preserveApproved = options?.preserveApprovedScenes !== false;
  const allowedNumbers =
    options?.selectedSceneNumbers && options.selectedSceneNumbers.length > 0
      ? new Set(options.selectedSceneNumbers)
      : null;

  let nextDna = { ...project.visualDna };
  let updatedDnaCount = 0;

  if (applyDna && batchEdit.visualDnaPatch) {
    const keys = getDnaPatchFieldKeys(batchEdit.visualDnaPatch);
    for (const key of keys) {
      const val = batchEdit.visualDnaPatch[key];
      if (typeof val === 'string') {
        nextDna = { ...nextDna, [key]: val };
        updatedDnaCount += 1;
      }
    }
  }

  const patchesByNumber = new Map<number, DirectorScenePatch>();
  for (const patch of batchEdit.scenePatches ?? []) {
    patchesByNumber.set(patch.sceneNumber, patch);
  }

  let updatedScenesCount = 0;
  const nextScenes: Scene[] = project.scenes.map((scene) => {
    const patch = patchesByNumber.get(scene.number);
    if (!patch) return scene;
    if (allowedNumbers && !allowedNumbers.has(scene.number)) return scene;
    if (preserveApproved && scene.status === 'approved') return scene;

    updatedScenesCount += 1;
    return {
      ...scene,
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.narrativeDescription !== undefined
        ? { narrativeDescription: patch.narrativeDescription }
        : {}),
      ...(patch.charactersInvolved !== undefined
        ? { charactersInvolved: patch.charactersInvolved }
        : {}),
      ...(patch.locationAndEnvironment !== undefined
        ? { locationAndEnvironment: patch.locationAndEnvironment }
        : {}),
      ...(patch.subjectAction !== undefined ? { subjectAction: patch.subjectAction } : {}),
      ...(patch.composition !== undefined ? { composition: patch.composition } : {}),
      ...(patch.lighting !== undefined ? { lighting: patch.lighting } : {}),
      ...(patch.atmosphere !== undefined ? { atmosphere: patch.atmosphere } : {}),
      ...(patch.shotSize ? { shotSize: patch.shotSize } : {}),
      ...(patch.cameraAngle !== undefined ? { cameraAngle: patch.cameraAngle } : {}),
      ...(patch.focalLength !== undefined ? { focalLength: patch.focalLength } : {}),
      ...(patch.depthOfField !== undefined ? { depthOfField: patch.depthOfField } : {}),
      ...(typeof patch.durationSeconds === 'number' && patch.durationSeconds > 0
        ? { durationSeconds: patch.durationSeconds }
        : {}),
      ...(patch.aspectRatio ? { aspectRatio: patch.aspectRatio } : {}),
      ...(patch.negativeInstructions !== undefined
        ? { negativeInstructions: patch.negativeInstructions }
        : {}),
      animation: patch.animation
        ? {
            ...scene.animation,
            ...patch.animation,
            isPromptManuallyEdited: false,
          }
        : scene.animation,
      isPromptManuallyEdited: false,
    };
  });

  return {
    project: {
      ...project,
      visualDna: nextDna,
      scenes: nextScenes,
      updatedAt: Date.now(),
    },
    updatedDnaCount,
    updatedScenesCount,
  };
}

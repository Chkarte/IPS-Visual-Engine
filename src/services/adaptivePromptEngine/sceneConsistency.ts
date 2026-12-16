import {
  ResolvedFramingDefinition,
  SHOT_SIZE_OPTIONS,
} from '../../data/catalogs';
import { Project, Scene, ShotSizeId } from '../../types/project';
import { SceneConsistencyWarning } from './types';

function cleanText(v: string | undefined): string {
  return (v ?? '').trim();
}

const SHOT_CODE_DETECTION: { id: ShotSizeId; pattern: RegExp; label: string }[] = [
  { id: 'extreme_close_up', pattern: /\b(extreme close[- ]?up|\(ECU\)|\bECU\b)\b/i, label: 'ECU' },
  { id: 'medium_close_up', pattern: /\b(medium close[- ]?up|\(MCU\)|\bMCU\b)\b/i, label: 'MCU' },
  { id: 'close_up', pattern: /\b(close[- ]?up|\(CU\)|\bCU\b)\b/i, label: 'CU' },
  { id: 'medium_wide', pattern: /\b(medium long shot|\(MLS\)|\bMLS\b)\b/i, label: 'MLS' },
  { id: 'medium_shot', pattern: /\b(medium shot|\(MS\)|\bMS\b)\b/i, label: 'MS' },
  { id: 'full_shot', pattern: /\b(full shot|\(FS\)|\bFS\b)\b/i, label: 'FS' },
  { id: 'extreme_wide', pattern: /\b(extreme wide shot|\(EWS\)|\bEWS\b)\b/i, label: 'EWS' },
  { id: 'wide_shot', pattern: /\b(wide shot|\(WS\)|\bWS\b)\b/i, label: 'WS' },
];

function detectShotCodeInPrompt(promptText: string): { id: ShotSizeId; label: string } | null {
  for (const item of SHOT_CODE_DETECTION) {
    if (item.pattern.test(promptText)) {
      return { id: item.id, label: item.label };
    }
  }
  return null;
}

function extractSignatureWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5)
    .slice(0, 12);
}

/**
 * Verifies consistency between the current intended scene direction/composition
 * and any existing approved prompt or approved scene metadata (APE 1.1 Section 12).
 * Completely non-destructive: never modifies approved prompts or infers poses from images.
 */
export function checkSceneSourceConsistency(
  project: Project,
  scene: Scene,
  framingSpec: ResolvedFramingDefinition,
  activeReferenceCount?: number
): SceneConsistencyWarning[] {
  const warnings: SceneConsistencyWarning[] = [];
  const storedPrompt = cleanText(scene.generatedPrompt);

  if (!storedPrompt) {
    return warnings;
  }

  const isApprovedOrManual =
    scene.status === 'approved' || Boolean(scene.isPromptManuallyEdited);
  if (!isApprovedOrManual) {
    return warnings;
  }

  const promptLower = storedPrompt.toLowerCase();

  // 1. Shot Size divergence between current scene direction and stored/approved prompt
  const promptShot = detectShotCodeInPrompt(storedPrompt);
  if (promptShot && promptShot.id !== scene.shotSize) {
    const currentShotMeta = SHOT_SIZE_OPTIONS.find((s) => s.id === scene.shotSize);
    warnings.push({
      id: 'consistency_shot_size',
      severity: 'warning',
      fieldLabelEs: 'Tamaño de plano',
      titleEs: 'El tamaño de plano actual difiere del prompt guardado/aprobado',
      descriptionEs: `La dirección actual de la escena indica ${currentShotMeta?.label ?? framingSpec.shotCode}, mientras el prompt guardado referencia ${promptShot.label}. El prompt aprobado se conserva intacto hasta que decidas regenerarlo.`,
      currentSummary: currentShotMeta?.label ?? framingSpec.shotCode,
      approvedSummary: `Prompt guardado (${promptShot.label})`,
    });
  }

  // 2. Subject action / posture divergence (checks if key words of current action appear nowhere in stored prompt)
  const currentAction = cleanText(scene.subjectAction);
  if (currentAction.length >= 24) {
    const actionWords = extractSignatureWords(currentAction);
    if (actionWords.length >= 3) {
      const matched = actionWords.filter((w) => promptLower.includes(w));
      if (matched.length === 0) {
        warnings.push({
          id: 'consistency_subject_action',
          severity: 'warning',
          fieldLabelEs: 'Acción y postura del sujeto',
          titleEs: 'La acción/postura actual no aparece reflejada en el prompt aprobado',
          descriptionEs:
            'La acción del sujeto configurada en el Director de escenas difiere del contenido del prompt guardado. La vista previa APE usa la dirección actual sin sobrescribir la escena aprobada.',
          currentSummary: currentAction.slice(0, 90),
          approvedSummary: 'Prompt guardado anterior (sin coincidencia de postura actual)',
        });
      }
    }
  }

  // 3. Composition divergence
  const currentComp = cleanText(scene.composition);
  if (currentComp.length >= 24) {
    const compWords = extractSignatureWords(currentComp);
    if (compWords.length >= 3) {
      const matched = compWords.filter((w) => promptLower.includes(w));
      if (matched.length === 0) {
        warnings.push({
          id: 'consistency_composition',
          severity: 'info',
          fieldLabelEs: 'Composición',
          titleEs: 'Las notas actuales de composición difieren del prompt guardado',
          descriptionEs:
            'Se detectaron cambios en el campo de composición que aún no están reflejados en el prompt guardado/aprobado.',
          currentSummary: currentComp.slice(0, 90),
          approvedSummary: 'Composición anterior en prompt guardado',
        });
      }
    }
  }

  // 4. Reference count / selection mismatch vs stored prompt references
  // Compare against the resolved active manifest count when available so superseded/demoted
  // references don't trigger false-positive mismatch warnings against the saved prompt.
  const selectedRefs = project.references.filter((r) =>
    scene.selectedReferenceIds.includes(r.id)
  );
  const effectiveRefCount =
    typeof activeReferenceCount === 'number' ? activeReferenceCount : selectedRefs.length;
  const promptRefMatches = storedPrompt.match(/(?:Reference\s+\d{2}|Ref\s*#?\d+)/gi) ?? [];
  const uniquePromptRefTags = new Set(
    promptRefMatches.map((m) => {
      const numMatch = m.match(/\d+/);
      return numMatch ? String(Number(numMatch[0])) : m.toLowerCase();
    })
  );
  if (
    effectiveRefCount > 0 &&
    uniquePromptRefTags.size > 0 &&
    effectiveRefCount !== uniquePromptRefTags.size
  ) {
    warnings.push({
      id: 'consistency_references',
      severity: 'info',
      fieldLabelEs: 'Referencias visuales',
      titleEs: 'La cantidad de referencias activas cambió respecto al prompt guardado',
      descriptionEs: `La escena tiene actualmente ${effectiveRefCount} referencia(s) activa(s), mientras el prompt guardado referencia ${uniquePromptRefTags.size}.`,
      currentSummary: `${effectiveRefCount} referencia(s) activa(s)`,
      approvedSummary: `${uniquePromptRefTags.size} referencia(s) en prompt guardado`,
    });
  }

  // 5. Approved version notes vs current shot check (non-destructive informational note)
  const activeVersion = scene.versions.find((v) => v.id === scene.activeVersionId);
  if (scene.status === 'approved' && activeVersion?.notes) {
    const notesShot = detectShotCodeInPrompt(activeVersion.notes);
    if (notesShot && notesShot.id !== scene.shotSize) {
      warnings.push({
        id: 'consistency_approved_version_notes',
        severity: 'warning',
        fieldLabelEs: 'Metadatos de toma aprobada',
        titleEs: 'Las notas de la versión aprobada mencionan otro tamaño de plano',
        descriptionEs: `La versión aprobada ("${activeVersion.label}") menciona ${notesShot.label} en sus notas, mientras la dirección actual usa ${framingSpec.shotCode}.`,
        currentSummary: framingSpec.shotCode,
        approvedSummary: `${activeVersion.label} (${notesShot.label})`,
      });
    }
  }

  return warnings;
}

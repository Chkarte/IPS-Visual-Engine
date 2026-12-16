import { resolveSceneFramingControl } from '../data/catalogs';
import {
  ContinuityCriterionKey,
  ContinuityRating,
  Project,
  Scene,
} from '../types/project';

export type ContinuityAuditSeverity = 'critical' | 'warning' | 'info' | 'pass';

export interface ContinuityAuditIssue {
  id: string;
  code: string;
  criterion: ContinuityCriterionKey;
  severity: ContinuityAuditSeverity;
  titleEs: string;
  detailEs: string;
  fixLabelEs?: string;
  canQuickFix: boolean;
}

export interface SceneContinuityAuditReport {
  sceneId: string;
  sceneNumber: number;
  score: number;
  criticalCount: number;
  warningCount: number;
  passedCount: number;
  status: 'ready' | 'review' | 'blocked';
  issues: ContinuityAuditIssue[];
  summaryEs: string;
}

export interface ProjectContinuitySummary {
  averageScore: number;
  readyCount: number;
  reviewCount: number;
  blockedCount: number;
  reports: SceneContinuityAuditReport[];
}

const MUSIC_LEAK_RX =
  /\b(music|soundtrack|synth\s*pad|lo[\s-]?fi|piano\s+score|ambient\s+music|background\s+beat|melody|voiceover|narration|m[uú]sica|banda\s+sonora|voz\s+en\s+off)\b/i;

export function evaluateSceneVisualContinuity(
  project: Project,
  scene: Scene
): SceneContinuityAuditReport {
  const issues: ContinuityAuditIssue[] = [];
  let passedCount = 0;

  const activeRefs = project.references.filter((r) => !r.archived);
  const selectedRefs = scene.selectedReferenceIds
    .map((id) => activeRefs.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const isTechVehicle = project.productionType === 'tech_vehicle';
  const isAmbiance = project.productionType === 'ambiance';

  // 1. Reference anchor presence
  if (selectedRefs.length === 0 && activeRefs.length > 0) {
    issues.push({
      id: 'missing_scene_refs',
      code: 'missing_scene_refs',
      criterion: 'character',
      severity: 'critical',
      titleEs: 'Escena sin referencias visuales vinculadas',
      detailEs:
        'El proyecto tiene referencias en biblioteca pero esta escena no tiene ninguna seleccionada para mantener continuidad.',
      fixLabelEs: 'Vincular referencia maestra',
      canQuickFix: true,
    });
  } else if (selectedRefs.length > 4) {
    issues.push({
      id: 'excessive_scene_refs',
      code: 'excessive_scene_refs',
      criterion: 'material',
      severity: 'warning',
      titleEs: `Demasiadas referencias activas (${selectedRefs.length})`,
      detailEs:
        'Enviar más de 4 referencias puede diluir la fidelidad geométrica. Se recomienda mantener entre 1 y 4 referencias clave.',
      fixLabelEs: 'Recortar a las 3 principales',
      canQuickFix: true,
    });
  } else {
    passedCount += 1;
  }

  // 2. Aspect ratio consistency across project scenes
  const primaryAspect = project.scenes[0]?.aspectRatio;
  if (primaryAspect && scene.aspectRatio !== primaryAspect) {
    issues.push({
      id: 'aspect_ratio_mismatch',
      code: 'aspect_ratio_mismatch',
      criterion: 'photographic',
      severity: 'critical',
      titleEs: `Formato distinto al proyecto (${scene.aspectRatio} vs ${primaryAspect})`,
      detailEs:
        'Mantener una única relación de aspecto en todas las escenas evita saltos de encuadre al editar el video.',
      fixLabelEs: `Igualar a ${primaryAspect}`,
      canQuickFix: true,
    });
  } else {
    passedCount += 1;
  }

  // 3. Lighting & atmosphere presence
  if (!scene.lighting?.trim() && !project.visualDna.lightingDirectionIntensity?.trim()) {
    issues.push({
      id: 'missing_lighting',
      code: 'missing_lighting',
      criterion: 'lighting',
      severity: 'warning',
      titleEs: 'Falta directriz de iluminación',
      detailEs: 'Define la dirección e intensidad lumínica para evitar saltos de exposición entre planos.',
      fixLabelEs: 'Heredar iluminación del ADN',
      canQuickFix: Boolean(project.visualDna.lightingDirectionIntensity?.trim()),
    });
  } else {
    passedCount += 1;
  }

  // 4. Framing lock sanity check
  const framing = resolveSceneFramingControl(scene);
  if (!framing.enabled) {
    issues.push({
      id: 'framing_lock_off',
      code: 'framing_lock_off',
      criterion: 'photographic',
      severity: 'info',
      titleEs: 'Bloqueo de encuadre desactivado',
      detailEs: 'Activar el bloqueo de encuadre ayuda a que el generador respete exactamente el tamaño de plano.',
      fixLabelEs: 'Activar bloqueo de encuadre',
      canQuickFix: true,
    });
  } else {
    passedCount += 1;
  }

  // 5. Production-specific fidelity rules
  if (isAmbiance) {
    // Scene 00 must use static camera
    if (scene.number === 0 && scene.animation.cameraMovement !== 'static') {
      issues.push({
        id: 'ambiance_s00_not_static',
        code: 'ambiance_s00_not_static',
        criterion: 'architecture',
        severity: 'critical',
        titleEs: 'Escena 00 debe tener cámara estática (trípode)',
        detailEs:
          'La Escena 00 funciona como bucle maestro continuo; mover la cámara rompe el loop relajante.',
        fixLabelEs: 'Bloquear cámara en trípode',
        canQuickFix: true,
      });
    } else {
      passedCount += 1;
    }

    // Ambiance must never request music or voiceover
    const combinedAmbianceText = [
      scene.animation.cameraNotes,
      scene.animation.environmentalMovement,
      scene.atmosphere,
      project.ambianceSoundscapeProfile,
    ]
      .filter(Boolean)
      .join(' ');
    if (MUSIC_LEAK_RX.test(combinedAmbianceText)) {
      issues.push({
        id: 'ambiance_music_leak',
        code: 'ambiance_music_leak',
        criterion: 'atmosphere',
        severity: 'warning',
        titleEs: 'Posible mención a música o voz en escena Ambiance',
        detailEs:
          'Los proyectos Ambiance deben usar exclusivamente sonido ambiental natural real, sin música ni narración.',
        fixLabelEs: 'Forzar regla sin música',
        canQuickFix: true,
      });
    } else {
      passedCount += 1;
    }

    // Scene 01+ continuity check against previous approved scene
    if (scene.number > 0) {
      const hasWorldAnchor =
        selectedRefs.length > 0 ||
        Boolean(project.ambianceWorldProfile?.environmentSignatureEn?.trim());
      if (!hasWorldAnchor) {
        issues.push({
          id: 'ambiance_missing_world_anchor',
          code: 'ambiance_missing_world_anchor',
          criterion: 'architecture',
          severity: 'warning',
          titleEs: 'Sin ancla de mundo (Semilla o ADN sincronizado)',
          detailEs:
            'Sube una imagen semilla o sincroniza el ADN del mundo para mantener arquitectura, luz y paleta idénticas.',
          canQuickFix: false,
        });
      } else {
        passedCount += 1;
      }
    }
  } else if (isTechVehicle) {
    // Check that parked vehicle isn't accidentally told to drive/roll
    const motionHay = `${scene.animation.subjectMovement ?? ''} ${scene.subjectAction ?? ''}`;
    if (/\b(driving|accelerating|speeding|wheels\s+spinning|riding\s+down|corriendo|acelerando)\b/i.test(motionHay)) {
      issues.push({
        id: 'tech_vehicle_moving_violation',
        code: 'tech_vehicle_moving_violation',
        criterion: 'character',
        severity: 'critical',
        titleEs: 'El vehículo parece en movimiento (debe estar 100% fijo)',
        detailEs:
          'En la plantilla Hi-Tech Sony solo se mueve la cámara alrededor del vehículo estacionado en el hangar.',
        fixLabelEs: 'Bloquear vehículo estático',
        canQuickFix: true,
      });
    } else {
      passedCount += 1;
    }
  } else {
    // Narrative visual DNA lock presence
    if (!project.visualDna.artisticStyle?.trim()) {
      issues.push({
        id: 'missing_dna_style',
        code: 'missing_dna_style',
        criterion: 'color',
        severity: 'warning',
        titleEs: 'ADN visual sin estilo artístico definido',
        detailEs: 'Define el estilo artístico global para mantener cohesión estética entre escenas.',
        canQuickFix: false,
      });
    } else {
      passedCount += 1;
    }
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const penalty = criticalCount * 28 + warningCount * 12 + issues.filter((i) => i.severity === 'info').length * 4;
  const score = Math.max(15, Math.min(100, 100 - penalty));

  const status: SceneContinuityAuditReport['status'] =
    criticalCount > 0 ? 'blocked' : warningCount > 0 ? 'review' : 'ready';

  const summaryEs =
    criticalCount > 0
      ? `${criticalCount} alerta(s) crítica(s) de continuidad antes de generar.`
      : warningCount > 0
        ? `Fidelidad buena (${score}%) con ${warningCount} sugerencia(s) de mejora.`
        : `Continuidad verificada (${score}%): escena lista para generar.`;

  return {
    sceneId: scene.id,
    sceneNumber: scene.number,
    score,
    criticalCount,
    warningCount,
    passedCount,
    status,
    issues,
    summaryEs,
  };
}

export const auditPreGenerationContinuity = evaluateSceneVisualContinuity;

export function applyContinuityQuickFix(
  project: Project,
  scene: Scene,
  issueCode: string
): Scene {
  const activeRefs = project.references.filter((r) => !r.archived);
  const primaryAspect = project.scenes[0]?.aspectRatio ?? scene.aspectRatio;

  switch (issueCode) {
    case 'missing_scene_refs': {
      const master =
        activeRefs.find((r) => r.category === 'master' || r.category === 'atmosphere') ??
        activeRefs[0];
      if (!master) return scene;
      return {
        ...scene,
        selectedReferenceIds: [master.id],
      };
    }
    case 'excessive_scene_refs': {
      return {
        ...scene,
        selectedReferenceIds: scene.selectedReferenceIds.slice(0, 3),
      };
    }
    case 'aspect_ratio_mismatch': {
      return {
        ...scene,
        aspectRatio: primaryAspect,
      };
    }
    case 'missing_lighting': {
      return {
        ...scene,
        lighting: project.visualDna.lightingDirectionIntensity || scene.lighting,
      };
    }
    case 'framing_lock_off': {
      const currentFraming = resolveSceneFramingControl(scene);
      return {
        ...scene,
        framingControl: {
          ...currentFraming,
          enabled: true,
        },
      };
    }
    case 'ambiance_s00_not_static': {
      return {
        ...scene,
        animation: {
          ...scene.animation,
          cameraMovement: 'static',
          intensity: 'subtle',
          cameraNotes:
            '100% locked static tripod camera — strictly zero pan, tilt, zoom, or drift for seamless ambient loop.',
        },
      };
    }
    case 'ambiance_music_leak': {
      return {
        ...scene,
        negativeInstructions: [
          scene.negativeInstructions,
          'Strictly no music, no melody, no beats, no voices or narration',
        ]
          .filter(Boolean)
          .join('. '),
      };
    }
    case 'tech_vehicle_moving_violation': {
      return {
        ...scene,
        subjectAction:
          'Vehicle remains 100% parked, completely immobilized, and grounded on the clean white hangar floor.',
        animation: {
          ...scene.animation,
          subjectMovement:
            'Zero vehicle movement — 100% stationary parked prototype; only the camera moves smoothly.',
        },
      };
    }
    default:
      return scene;
  }
}

export function applyAllContinuityQuickFixes(
  project: Project,
  scene: Scene
): Scene {
  const report = evaluateSceneVisualContinuity(project, scene);
  let nextScene = scene;
  for (const issue of report.issues) {
    if (issue.canQuickFix) {
      nextScene = applyContinuityQuickFix(project, nextScene, issue.code);
    }
  }
  return nextScene;
}

export function evaluateProjectVisualContinuity(project: Project): ProjectContinuitySummary {
  const reports = project.scenes.map((scene) => evaluateSceneVisualContinuity(project, scene));
  const averageScore =
    reports.length > 0
      ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / reports.length)
      : 100;

  return {
    averageScore,
    readyCount: reports.filter((r) => r.status === 'ready').length,
    reviewCount: reports.filter((r) => r.status === 'review').length,
    blockedCount: reports.filter((r) => r.status === 'blocked').length,
    reports,
  };
}

export function buildChecklistCriteriaFromReport(
  report: SceneContinuityAuditReport
): Record<ContinuityCriterionKey, ContinuityRating> {
  const base: Record<ContinuityCriterionKey, ContinuityRating> = {
    character: 'consistent',
    architecture: 'consistent',
    color: 'consistent',
    lighting: 'consistent',
    material: 'consistent',
    atmosphere: 'consistent',
    photographic: 'consistent',
  };

  for (const issue of report.issues) {
    if (issue.severity === 'critical') {
      base[issue.criterion] = 'deviation';
    } else if (issue.severity === 'warning' && base[issue.criterion] !== 'deviation') {
      base[issue.criterion] = 'review';
    }
  }
  return base;
}

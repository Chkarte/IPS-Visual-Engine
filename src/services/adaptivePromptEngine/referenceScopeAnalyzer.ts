import { getSceneReferenceRoleMeta, resolveSceneReferenceControl } from '../../data/catalogs';
import {
  Scene,
  SceneReferenceControl,
  SceneReferenceRole,
  VisualReference,
} from '../../types/project';
import {
  ReferenceRelationshipClass,
  ReferenceScopeRelationship,
  ReferenceScopeTag,
} from './types';

const ROLE_TO_SCOPES: Record<SceneReferenceRole, ReferenceScopeTag[]> = {
  aesthetic: ['visual_style', 'lighting'],
  character_identity: ['character_identity', 'facial_identity', 'body_proportions'],
  character_design_language: ['design_language', 'costume_design', 'materials'],
  mask_object_design: ['mask_helmet_geometry', 'materials', 'design_language'],
  costume_accessories: ['costume_design', 'materials'],
  materials_textures: ['materials'],
  architectural: ['composition', 'materials', 'continuity'],
  lighting_atmosphere: ['lighting', 'atmosphere'],
  lighting: ['lighting'],
  atmosphere: ['atmosphere'],
  color_palette: ['visual_style', 'lighting'],
  composition_framing: ['composition'],
  composition: ['composition'],
  framing: ['composition'],
  pose: ['pose', 'body_proportions'],
  visual_continuity: ['continuity', 'character_identity', 'materials', 'lighting'],
  custom: ['design_language'],
};

const CLASSIFICATION_LABELS_ES: Record<ReferenceRelationshipClass, string> = {
  complementary: 'Complementarias',
  overlapping_compatible: 'Solapamiento compatible',
  ambiguous: 'Alcance ambiguo',
  potentially_conflicting: 'Posible conflicto',
  explicitly_contradictory: 'Contradicción explícita',
};

export function detectReferenceScopes(
  ref: VisualReference,
  control?: SceneReferenceControl
): ReferenceScopeTag[] {
  const scopes = new Set<ReferenceScopeTag>();
  if (control?.role && ROLE_TO_SCOPES[control.role]) {
    for (const s of ROLE_TO_SCOPES[control.role]) scopes.add(s);
  }

  const hay = `${ref.name ?? ''} ${ref.description ?? ''} ${control?.instructions ?? ''}`.toLowerCase();

  if (/\b(face|facial|portrait|eyes?|rostro|cara)\b/i.test(hay)) scopes.add('facial_identity');
  if (/\b(mask|helmet|visor|headlight|module|m[aá]scara|casco)\b/i.test(hay)) scopes.add('mask_helmet_geometry');
  if (/\b(coat|jacket|robe|suit|armor|wardrobe|vestuario|traje)\b/i.test(hay)) scopes.add('costume_design');
  if (/\b(material|texture|metal|carbon|ceramic|finish|textura|acabado)\b/i.test(hay)) scopes.add('materials');
  if (/\b(light|lighting|shadow|key\s+light|iluminaci[oó]n|luz)\b/i.test(hay)) scopes.add('lighting');
  if (/\b(fog|mist|dust|atmosphere|mood|atm[oó]sfera|niebla)\b/i.test(hay)) scopes.add('atmosphere');
  if (/\b(pose|stance|posture|gesture|postura)\b/i.test(hay)) scopes.add('pose');
  if (/\b(composition|framing|layout|angle|encuadre|composici[oó]n)\b/i.test(hay)) scopes.add('composition');
  if (/\b(continuity|previous\s+scene|approved|continuidad|escena\s+previa)\b/i.test(hay)) scopes.add('continuity');

  if (scopes.size === 0) scopes.add('design_language');
  return Array.from(scopes);
}

export function analyzeReferenceRelationships(
  scene: Scene,
  orderedRefs: VisualReference[]
): ReferenceScopeRelationship[] {
  const relationships: ReferenceScopeRelationship[] = [];
  if (orderedRefs.length < 2) return relationships;

  for (let i = 0; i < orderedRefs.length; i++) {
    const refA = orderedRefs[i];
    const ctrlA = resolveSceneReferenceControl(scene, refA);
    const scopesA = detectReferenceScopes(refA, ctrlA);

    for (let j = i + 1; j < orderedRefs.length; j++) {
      const refB = orderedRefs[j];
      const ctrlB = resolveSceneReferenceControl(scene, refB);
      const scopesB = detectReferenceScopes(refB, ctrlB);

      const sharedScopes = scopesA.filter((s) => scopesB.includes(s));
      const sameRole = ctrlA.role === ctrlB.role;
      const roleMetaA = getSceneReferenceRoleMeta(ctrlA.role);
      const roleMetaB = getSceneReferenceRoleMeta(ctrlB.role);

      let classification: ReferenceRelationshipClass = 'complementary';
      let explanationEs = `Roles complementarios (${roleMetaA.label} + ${roleMetaB.label}).`;

      if (sameRole) {
        if (ctrlA.role === 'visual_continuity' || ctrlA.role === 'architectural' || ctrlA.role === 'materials_textures') {
          classification = 'overlapping_compatible';
          explanationEs = `Ambas referencias aportan consistencia complementaria en "${roleMetaA.label}".`;
        } else if (
          (ctrlA.role === 'character_identity' ||
            ctrlA.role === 'mask_object_design' ||
            ctrlA.role === 'composition' ||
            ctrlA.role === 'composition_framing') &&
          ctrlA.priority === 'high' &&
          ctrlB.priority === 'high'
        ) {
          classification = 'potentially_conflicting';
          explanationEs = `Dos referencias de prioridad Alta comparten el mismo rol ("${roleMetaA.label}"). Define prioridades distintas o instrucciones de aislamiento.`;
        } else {
          classification = 'overlapping_compatible';
          explanationEs = `Comparten el rol "${roleMetaA.label}" con jerarquía de prioridad (${ctrlA.priority} / ${ctrlB.priority}).`;
        }
      } else if (
        (ctrlA.role === 'character_identity' && ctrlB.role === 'character_design_language') ||
        (ctrlB.role === 'character_identity' && ctrlA.role === 'character_design_language')
      ) {
        classification = 'overlapping_compatible';
        explanationEs =
          'Una referencia fija identidad exacta y la otra aporta lenguaje de diseño; la identidad individual prevalece.';
      } else if (sharedScopes.length > 0) {
        classification = 'overlapping_compatible';
        explanationEs = `Roles distintos (${roleMetaA.label} vs ${roleMetaB.label}) con soporte compartido en ${sharedScopes.join(', ')}.`;
      }

      relationships.push({
        id: `rel_${refA.id}_${refB.id}`,
        refAId: refA.id,
        refAName: refA.name || refA.fileName,
        refBId: refB.id,
        refBName: refB.name || refB.fileName,
        sharedRoleEs: sameRole ? roleMetaA.label : `${roleMetaA.label} / ${roleMetaB.label}`,
        classification,
        classificationLabelEs: CLASSIFICATION_LABELS_ES[classification],
        scopesA,
        scopesB,
        explanationEs,
      });
    }
  }

  return relationships;
}

import { ResolvedFramingDefinition } from '../../data/catalogs';
import { AdaptivePromptMode, Project, Scene, VisualReference } from '../../types/project';
import { normalizeToEnglish } from './languageNormalizer';
import { parseCoordinatedConstraintClauses } from './semanticSafety';
import {
  ConstraintCoverageItem,
  ConstraintCoverageReport,
  MandatoryConstraint,
  SelectiveDnaResult,
} from './types';

function tokenizeMeaningful(text: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'onto', 'over',
    'under', 'only', 'very', 'strictly', 'avoid', 'never', 'without', 'zero',
    'keep', 'maintain', 'preserve', 'retain', 'respect', 'exact', 'same',
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
}

function extractNumericTokens(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?\s*(?:mm|%|px|fps|s|k)\b/gi) ?? [];
  return Array.from(new Set(matches.map((m) => m.replace(/\s+/g, '').toLowerCase())));
}

export function collectMandatoryConstraints(
  project: Project,
  scene: Scene,
  framingSpec: ResolvedFramingDefinition,
  orderedRefs: VisualReference[],
  selectiveDna: SelectiveDnaResult
): MandatoryConstraint[] {
  const constraints: MandatoryConstraint[] = [];
  let idx = 0;

  // 1. Reference association tags
  orderedRefs.forEach((ref, i) => {
    const orderNum = String(i + 1).padStart(2, '0');
    constraints.push({
      id: `mc_ref_${orderNum}`,
      category: 'reference_association',
      sourceKey: 'references',
      sourceLabelEs: `Referencia #${orderNum} (${ref.name})`,
      textEn: `Reference ${orderNum}`,
      matchTokens: [`reference ${orderNum}`, `ref ${orderNum}`],
      referenceOrderTag: `Reference ${orderNum}`,
      locked: true,
      restorable: false,
    });
  });

  // 2. Explicit framing lock shot code
  if (framingSpec.enabled) {
    constraints.push({
      id: 'mc_framing_shot',
      category: 'explicit_composition',
      sourceKey: 'framing',
      sourceLabelEs: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      textEn: `${framingSpec.shotLabelEn}`,
      matchTokens: tokenizeMeaningful(framingSpec.shotLabelEn),
      numericValues: extractNumericTokens(framingSpec.customInstructions ?? ''),
      locked: true,
      restorable: true,
    });
  }

  // 3. Locked / included DNA fields
  for (const item of selectiveDna.included) {
    if (!item.locked && item.tier !== 'mandatory_identity') continue;
    if (!item.value.trim()) continue;
    idx += 1;
    const category: MandatoryConstraint['category'] =
      item.key === 'visualRestrictions'
        ? 'negative_restriction'
        : item.key === 'characterDesign' || item.key === 'artisticStyle'
          ? 'mandatory_identity'
          : item.key === 'colorGrading' || item.key === 'photographicTreatment'
            ? 'applicable_treatment'
            : 'cinematic_intent';

    if (category === 'negative_restriction') {
      const parsed = parseCoordinatedConstraintClauses(item.value);
      for (const clause of parsed) {
        idx += 1;
        constraints.push({
          id: `mc_dna_neg_${idx}`,
          category: clause.polarity === 'negative' ? 'negative_restriction' : 'positive_preservation',
          sourceKey: item.key,
          sourceLabelEs: item.labelEs,
          textEn: clause.text,
          matchTokens: tokenizeMeaningful(clause.prohibitedCore || clause.text),
          polarity: clause.polarity,
          prohibitedCore: clause.prohibitedCore,
          locked: item.locked,
          restorable: true,
        });
      }
    } else {
      constraints.push({
        id: `mc_dna_${item.key}_${idx}`,
        category,
        sourceKey: item.key,
        sourceLabelEs: item.labelEs,
        textEn: item.value,
        matchTokens: tokenizeMeaningful(item.value).slice(0, 6),
        numericValues: extractNumericTokens(item.value),
        locked: item.locked,
        restorable: true,
      });
    }
  }

  // 4. Scene negative restrictions
  const sceneNegRaw = (scene.negativeInstructions ?? '').trim();
  if (sceneNegRaw) {
    const normNeg = normalizeToEnglish(sceneNegRaw, 'Restricciones de escena').normalizedText;
    const parsed = parseCoordinatedConstraintClauses(normNeg);
    for (const clause of parsed) {
      idx += 1;
      constraints.push({
        id: `mc_scene_neg_${idx}`,
        category: clause.polarity === 'negative' ? 'negative_restriction' : 'positive_preservation',
        sourceKey: 'scene',
        sourceLabelEs: 'Restricciones de escena',
        textEn: clause.text,
        matchTokens: tokenizeMeaningful(clause.prohibitedCore || clause.text),
        polarity: clause.polarity,
        prohibitedCore: clause.prohibitedCore,
        locked: true,
        restorable: true,
      });
    }
  }

  return constraints;
}

export function validateConstraintCoverage(
  constraints: MandatoryConstraint[],
  finalPrompt: string,
  restoredIds: Set<string>,
  options?: { promptMode?: AdaptivePromptMode }
): {
  report: ConstraintCoverageReport;
  missingRestorable: MandatoryConstraint[];
  invertedConstraints: MandatoryConstraint[];
} {
  const promptLower = finalPrompt.toLowerCase();
  const isReferenceFirst = options?.promptMode === 'reference_first';
  const items: ConstraintCoverageItem[] = [];
  const missingRestorable: MandatoryConstraint[] = [];
  const invertedConstraints: MandatoryConstraint[] = [];

  for (const constraint of constraints) {
    if (restoredIds.has(constraint.id)) {
      items.push({ constraint, status: 'restored' });
      continue;
    }

    if (constraint.category === 'reference_association' && constraint.referenceOrderTag) {
      const orderNum = constraint.referenceOrderTag.replace(/[^\d]/g, '');
      const rx = new RegExp(`\\b(?:reference|ref)\\s*0?${parseInt(orderNum, 10)}\\b`, 'i');
      const covered = rx.test(finalPrompt);
      items.push({ constraint, status: covered ? 'covered' : 'missing' });
      continue;
    }

    if (constraint.category === 'negative_restriction' && constraint.prohibitedCore) {
      const coreLower = constraint.prohibitedCore.toLowerCase().trim();
      const coreTokens = tokenizeMeaningful(coreLower);
      const hasCore =
        coreLower.length >= 3 &&
        (promptLower.includes(coreLower) ||
          (coreTokens.length > 0 && coreTokens.every((t) => promptLower.includes(t))));

      if (hasCore) {
        // Confirm negation context exists nearby
        const escaped = coreLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const negNearRx = new RegExp(
          `(?:no|never|avoid|without|zero|do\\s+not|don't|exclude|strictly\\s+no|free\\s+of|not)[^.\\n;]{0,60}${escaped}`,
          'i'
        );
        const insideRestrictionsBlock =
          /(?:avoid|restrictions|strictly\s+exclude|negative)[^]*$/i.test(finalPrompt) &&
          negNearRx.test(finalPrompt);

        if (negNearRx.test(finalPrompt) || insideRestrictionsBlock) {
          items.push({ constraint, status: 'covered' });
        } else if (coreTokens.length >= 2) {
          items.push({ constraint, status: 'polarity_inverted' });
          invertedConstraints.push(constraint);
        } else {
          items.push({ constraint, status: 'covered' });
        }
      } else {
        items.push({ constraint, status: 'missing' });
        if (constraint.restorable && !isReferenceFirst) {
          missingRestorable.push(constraint);
        }
      }
      continue;
    }

    const tokens = constraint.matchTokens;
    if (tokens.length === 0) {
      items.push({ constraint, status: 'covered' });
      continue;
    }

    const matched = tokens.filter((t) => promptLower.includes(t.toLowerCase())).length;
    const threshold = tokens.length <= 2 ? 1 : Math.ceil(tokens.length * 0.45);
    const covered = matched >= threshold;

    if (covered) {
      items.push({ constraint, status: 'covered' });
    } else {
      items.push({ constraint, status: 'missing' });
      if (constraint.restorable && !isReferenceFirst) {
        missingRestorable.push(constraint);
      }
    }
  }

  const coveredCount = items.filter((i) => i.status === 'covered').length;
  const restoredCount = items.filter((i) => i.status === 'restored').length;
  const missingCount = items.filter((i) => i.status === 'missing').length;
  const invertedCount = items.filter((i) => i.status === 'polarity_inverted').length;

  return {
    report: {
      total: items.length,
      coveredCount,
      restoredCount,
      missingCount,
      invertedCount,
      items,
    },
    missingRestorable,
    invertedConstraints,
  };
}

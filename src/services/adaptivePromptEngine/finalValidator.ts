import { ResolvedFramingDefinition } from '../../data/catalogs';
import { AdaptivePromptMode, Scene } from '../../types/project';
import { analyzeFramingMetrics } from './compositionConsolidator';
import { validateConstraintCoverage } from './mandatoryConstraintRegistry';
import {
  ConstraintCoverageReport,
  FinalValidationFinding,
  LanguageNormalizationMapping,
  LanguageNormalizationWarning,
  MandatoryConstraint,
  PromptBlock,
  ReferenceScopeRelationship,
  SceneConsistencyWarning,
} from './types';

function ensureTrailingPeriod(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/**
 * Restores any restorable mandatory attributes that were inadvertently omitted during
 * compression/filtering into the appropriate prompt block before final formatting
 * (APE 1.2 Sections 3, 9, 13). Never mutates stored Visual DNA or scene data.
 */
export function restoreMissingMandatoryAttributes(
  blocks: PromptBlock[],
  missingRestorable: MandatoryConstraint[]
): { blocks: PromptBlock[]; restoredIds: Set<string> } {
  if (missingRestorable.length === 0) {
    return { blocks, restoredIds: new Set() };
  }

  const nextBlocks = blocks.map((b) => ({ ...b, lines: [...b.lines] }));
  const restoredIds = new Set<string>();

  const findOrCreateBlock = (
    id: string,
    heading: string,
    insertBeforeId?: string
  ): PromptBlock => {
    const existing = nextBlocks.find((b) => b.id === id);
    if (existing) return existing;
    const created: PromptBlock = { id, heading, lines: [] };
    if (insertBeforeId) {
      const idx = nextBlocks.findIndex((b) => b.id === insertBeforeId);
      if (idx >= 0) {
        nextBlocks.splice(idx, 0, created);
        return created;
      }
    }
    nextBlocks.push(created);
    return created;
  };

  const identityMissing = missingRestorable.filter(
    (c) => c.category === 'mandatory_identity'
  );
  const compMissing = missingRestorable.filter(
    (c) => c.category === 'explicit_composition'
  );
  const treatmentMissing = missingRestorable.filter(
    (c) => c.category === 'applicable_treatment'
  );
  const intentMissing = missingRestorable.filter(
    (c) => c.category === 'cinematic_intent'
  );
  const negMissing = missingRestorable.filter(
    (c) => c.category === 'negative_restriction'
  );
  const presMissing = missingRestorable.filter(
    (c) => c.category === 'positive_preservation'
  );

  if (identityMissing.length > 0) {
    const block = findOrCreateBlock('subject_identity', 'Subject Identity', 'visual_dna');
    const restoredText = identityMissing
      .map((c) => c.textEn.replace(/\.+$/, ''))
      .join(', ');
    block.lines.push(`- Mandatory Identity Details: ${ensureTrailingPeriod(restoredText)}`);
    identityMissing.forEach((c) => restoredIds.add(c.id));
  }

  if (compMissing.length > 0) {
    const block =
      nextBlocks.find((b) => b.id === 'spatial_composition') ??
      nextBlocks.find((b) => b.id === 'shot_framing') ??
      findOrCreateBlock('shot_framing', 'Framing & Camera');
    const restoredText = compMissing
      .map((c) => ensureTrailingPeriod(c.textEn))
      .join(' ');
    block.lines.push(`- Framing Precision: ${restoredText}`);
    compMissing.forEach((c) => restoredIds.add(c.id));
  }

  if (treatmentMissing.length > 0) {
    const block = findOrCreateBlock('visual_dna', 'Visual DNA', 'lighting_atmosphere');
    const restoredText = treatmentMissing
      .map((c) => c.textEn.replace(/\.+$/, ''))
      .join(', ');
    block.lines.push(`- Visual Treatment: ${ensureTrailingPeriod(restoredText)}`);
    treatmentMissing.forEach((c) => restoredIds.add(c.id));
  }

  if (intentMissing.length > 0) {
    const block = findOrCreateBlock('visual_dna', 'Visual DNA', 'lighting_atmosphere');
    const restoredText = intentMissing
      .map((c) => c.textEn.replace(/\.+$/, ''))
      .join(', ');
    block.lines.push(`- Visual Direction: ${ensureTrailingPeriod(restoredText)}`);
    intentMissing.forEach((c) => restoredIds.add(c.id));
  }

  // Restore positive preservation directives STRICTLY into continuity_preservation (NEVER into restrictions!)
  if (presMissing.length > 0) {
    const block = findOrCreateBlock(
      'continuity_preservation',
      'Continuity & Preservation',
      'references'
    );
    const restoredText = presMissing
      .map((c) => ensureTrailingPeriod(c.textEn))
      .join(' ');
    block.lines.push(`- Preservation Directives: ${restoredText}`);
    presMissing.forEach((c) => restoredIds.add(c.id));
  }

  // Restore missing or polarity-inverted negative restrictions WITH explicit negation intact
  if (negMissing.length > 0) {
    const block = findOrCreateBlock('restrictions', 'Restrictions');
    // Remove any bare un-negated fragment of the same prohibitedCore inside restrictions before restoring
    for (const neg of negMissing) {
      if (neg.prohibitedCore) {
        const escaped = neg.prohibitedCore.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const bareRx = new RegExp(`(?:,\\s*|^)\\s*${escaped}\\s*(?=,|\\.|$)`, 'gi');
        block.lines = block.lines
          .map((line) => line.replace(bareRx, '').replace(/,\s*,+/g, ', ').trim())
          .filter(Boolean);
      }
    }
    const restoredText = negMissing
      .map((c) => c.textEn.replace(/\.+$/, ''))
      .join(', ');
    block.lines.push(`- Restored Restrictions: ${ensureTrailingPeriod(restoredText)}`);
    negMissing.forEach((c) => restoredIds.add(c.id));
  }

  return { blocks: nextBlocks, restoredIds };
}

/**
 * Generic conservative detector for residual repeated negative clauses anywhere
 * in the final formatted prompt (APE 1.2.3).
 * Preserves full modifier + noun specificity so distinct prohibitions such as
 * "No glowing eyes" and "No glowing objects" are NEVER treated as duplicates.
 */
function detectResidualNegativeDuplicates(finalPrompt: string): string[] {
  const counts = new Map<string, { label: string; count: number }>();

  // Scan explicit negative phrases across lines without assuming any project-specific concepts
  const negPattern =
    /\b(?:no|never|avoid|without|zero)\s+([a-z0-9][a-z0-9\s-]{1,42}?)(?=[,;.\n]|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = negPattern.exec(finalPrompt)) !== null) {
    const coreRaw = match[1].trim().replace(/\s+/g, ' ');
    const coreWords = coreRaw.split(/\s+/).filter(Boolean);
    // Ignore overly generic 1-word fragments or long full sentences
    if (coreWords.length === 0 || coreWords.length > 5) continue;
    if (/^(more|less|other|longer|such|further|unrequested|unintended)$/i.test(coreRaw)) continue;

    // Normalize simple plural suffix only on the final noun while preserving all modifiers
    const normalizedKey = coreRaw
      .toLowerCase()
      .replace(/^(?:any|the|a|an)\s+/i, '')
      .replace(/([a-z]{4,})s\b/, '$1')
      .trim();
    if (!normalizedKey || normalizedKey.length < 3) continue;

    const existing = counts.get(normalizedKey);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(normalizedKey, { label: `No ${coreRaw.toLowerCase()}`, count: 1 });
    }
  }

  const duplicates: string[] = [];
  for (const entry of counts.values()) {
    if (entry.count > 1) {
      duplicates.push(`${entry.label} (${entry.count}×)`);
    }
  }
  return duplicates;
}

export interface FinalValidationInput {
  scene: Scene;
  framingSpec: ResolvedFramingDefinition;
  finalPrompt: string;
  mandatoryConstraints: MandatoryConstraint[];
  restoredIds: Set<string>;
  referenceRelationships: ReferenceScopeRelationship[];
  normalizationMappings: LanguageNormalizationMapping[];
  normalizationWarnings: LanguageNormalizationWarning[];
  sceneConsistencyWarnings: SceneConsistencyWarning[];
  promptMode?: AdaptivePromptMode;
}

export interface FinalValidationOutput {
  coverageReport: ConstraintCoverageReport;
  findings: FinalValidationFinding[];
  technicalDeliveryNoteEs: string;
}

/**
 * APE 1.2 Section 13: Final Automated Prompt Validation Stage.
 * Runs 9 verification checks before presenting the prompt to the user and categorizes
 * every finding clearly as error, warning, or info without modifying stored data.
 */
export function runFinalValidation(
  input: FinalValidationInput
): FinalValidationOutput {
  const findings: FinalValidationFinding[] = [];
  const {
    scene,
    framingSpec,
    finalPrompt,
    mandatoryConstraints,
    restoredIds,
    referenceRelationships,
    normalizationMappings,
    normalizationWarnings,
    sceneConsistencyWarnings,
    promptMode,
  } = input;

  const isReferenceFirst = promptMode === 'reference_first';

  // 1. Mandatory Attribute Coverage & Semantic Polarity Integrity Verification (APE 1.2.1)
  const { report: coverageReport, invertedConstraints } = validateConstraintCoverage(
    mandatoryConstraints,
    finalPrompt,
    restoredIds,
    { promptMode }
  );

  // Critical Check 1A: Semantic Polarity Inversion (MUST NEVER be silently presented as valid!)
  for (const inv of invertedConstraints) {
    findings.push({
      id: `val_polarity_inverted_${inv.id}`,
      severity: 'error',
      checkDomain: 'semantic_integrity',
      domainLabelEs: 'Integridad semántica',
      titleEs: `Error crítico de polaridad: restricción negativa invertida ("${inv.textEn}")`,
      detailEs: `El término prohibido "${inv.prohibitedCore ?? inv.textEn}" apareció sin su negación en el prompt final. No utilices este prompt sin corregir la restricción.`,
      sourceAttributeEs: inv.sourceLabelEs,
    });
  }

  // Critical Check 1B: Positive Preservation Directives must NEVER leak inside negative Restrictions
  const restrictionSectionMatch = finalPrompt.match(
    /(?:^|\n)(?:Restrictions|Avoid|Strictly exclude|ESSENTIAL RESTRICTIONS|AVOID \/ ESSENTIAL RESTRICTIONS):[^\n]*(?:\n-\s+[^\n]*)*/i
  );
  if (restrictionSectionMatch) {
    const restrSectionText = restrictionSectionMatch[0];
    const leakedPreservation = restrSectionText.match(
      /\b(preserve|maintain|keep|retain|respect)\s+(?:the\s+)?(?:established|original|locked)?\s*[a-z]+(?:\s+[a-z]+){0,4}/gi
    );
    if (leakedPreservation && leakedPreservation.length > 0) {
      findings.push({
        id: 'val_positive_inside_restrictions',
        severity: 'error',
        checkDomain: 'semantic_integrity',
        domainLabelEs: 'Integridad semántica',
        titleEs: 'Directiva positiva de preservación detectada dentro de la lista de restricciones negativas',
        detailEs: `Se detectaron directivas positivas dentro del bloque negativo: ${leakedPreservation.join('; ')}. Deben permanecer separadas de las prohibiciones.`,
      });
    }
  }

  // Check 1C: Missing mandatory attributes, negative restrictions, preservation rules, or reference associations
  const missingItems = coverageReport.items.filter((i) => i.status === 'missing');
  const restoredItems = coverageReport.items.filter((i) => i.status === 'restored');

  for (const item of missingItems) {
    // In Reference First mode, visual appearance/DNA prose (genre, character DNA dump,
    // optical treatment, preservation boilerplate) is intentionally delegated to the attached
    // references. Only truly dropped negative restrictions, reference tags, or explicit
    // composition rules are critical errors.
    if (
      isReferenceFirst &&
      (item.constraint.category === 'cinematic_intent' ||
        item.constraint.category === 'applicable_treatment' ||
        item.constraint.category === 'positive_preservation' ||
        (item.constraint.category === 'mandatory_identity' &&
          item.constraint.sourceKey !== 'scene'))
    ) {
      continue;
    }

    const isCritical =
      item.constraint.category === 'mandatory_identity' ||
      item.constraint.category === 'explicit_composition' ||
      item.constraint.category === 'negative_restriction' ||
      item.constraint.category === 'positive_preservation' ||
      item.constraint.category === 'reference_association' ||
      item.constraint.locked;
    findings.push({
      id: `val_missing_${item.constraint.id}`,
      severity: isCritical ? 'error' : 'warning',
      checkDomain:
        item.constraint.category === 'negative_restriction' ||
        item.constraint.category === 'positive_preservation' ||
        item.constraint.category === 'reference_association'
          ? 'semantic_integrity'
          : 'mandatory_coverage',
      domainLabelEs:
        item.constraint.category === 'negative_restriction' ||
        item.constraint.category === 'positive_preservation' ||
        item.constraint.category === 'reference_association'
          ? 'Integridad semántica'
          : 'Cobertura obligatoria',
      titleEs: `Atributo no detectado en el prompt final: ${item.constraint.sourceLabelEs}`,
      detailEs: `No se confirmó la presencia íntegra de "${item.constraint.textEn}" en el texto final. Revisa el modo o regenera si es indispensable.`,
      sourceAttributeEs: item.constraint.sourceLabelEs,
    });
  }

  // Check 1D: Numerical value preservation across optical/technical specs (e.g. 85mm, 35mm, 70%)
  const expectedNumbers = new Set<string>();
  const focalNumMatch = (scene.focalLength ?? '').match(/\b\d{2,3}\s*mm\b/i);
  if (focalNumMatch) expectedNumbers.add(focalNumMatch[0].replace(/\s+/g, '').toLowerCase());
  for (const c of mandatoryConstraints) {
    c.numericValues?.forEach((n) => expectedNumbers.add(n.replace(/\s+/g, '').toLowerCase()));
  }
  const normalizedPromptNums = finalPrompt.toLowerCase().replace(/\s+mm\b/g, 'mm');
  for (const numVal of expectedNumbers) {
    if (!normalizedPromptNums.includes(numVal)) {
      findings.push({
        id: `val_num_lost_${numVal.replace(/[^a-z0-9]/g, '')}`,
        severity: 'warning',
        checkDomain: 'semantic_integrity',
        domainLabelEs: 'Integridad semántica',
        titleEs: `Valor numérico técnico ausente en el prompt final (${numVal})`,
        detailEs: `El valor numérico "${numVal}" presente en la configuración/ADN no se detectó en la salida final.`,
      });
    }
  }

  if (restoredItems.length > 0) {
    findings.push({
      id: 'val_restored_constraints',
      severity: 'info',
      checkDomain: 'mandatory_coverage',
      domainLabelEs: 'Cobertura obligatoria',
      titleEs: `${restoredItems.length} atributo(s) obligatorio(s) restaurado(s) automáticamente`,
      detailEs: `Se protegieron y reincorporaron antes de la salida final: ${restoredItems
        .map((i) => i.constraint.textEn)
        .join('; ')}.`,
    });
  }

  // 2. Composition & Framing Lock Preservation
  if (framingSpec.enabled) {
    const promptLower = finalPrompt.toLowerCase();
    const promptNormalized = promptLower.replace(/[-–—]+/g, ' ').replace(/\s+/g, ' ');
    const shotLabelBase = framingSpec.shotLabelEn
      .split('(')[0]
      .trim()
      .toLowerCase()
      .replace(/[-–—]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s+shot$/, '');
    const shotSynonyms: string[] = [shotLabelBase];
    if (framingSpec.shotSize === 'medium_wide') {
      shotSynonyms.push('medium wide');
    }
    const hasShotAnchor =
      new RegExp(`\\b${framingSpec.shotCode.toLowerCase()}\\b`, 'i').test(promptLower) ||
      shotSynonyms.some((syn) => syn.length > 0 && promptNormalized.includes(syn));
    if (!hasShotAnchor) {
      findings.push({
        id: 'val_comp_shot_missing',
        severity: 'error',
        checkDomain: 'composition_preservation',
        domainLabelEs: 'Preservación de encuadre',
        titleEs: `Falta referencia explícita al plano bloqueado (${framingSpec.shotCode})`,
        detailEs:
          'El Bloqueo de encuadre está activo pero el tamaño de plano no aparece reflejado con claridad en el prompt final.',
        sourceAttributeEs: `Bloqueo de encuadre (${framingSpec.shotCode})`,
      });
    }
  }

  // 3. Framing Metrics Consistency Check
  const { userMetrics, warnings: metricWarnings } = analyzeFramingMetrics(
    scene,
    framingSpec
  );
  for (const um of userMetrics) {
    const expectedPct = um.minPct === um.maxPct ? `${um.minPct}%` : `${um.minPct}`;
    if (!finalPrompt.includes(expectedPct)) {
      findings.push({
        id: `val_metric_lost_${um.minPct}`,
        severity: 'error',
        checkDomain: 'framing_metrics',
        domainLabelEs: 'Métricas de encuadre',
        titleEs: `Métrica explícita de encuadre ausente (${um.rawMatch})`,
        detailEs: `El porcentaje "${um.rawMatch}" definido por el usuario no aparece en el prompt final.`,
        sourceAttributeEs: 'Composición / Framing Lock',
      });
    }
  }
  for (const mw of metricWarnings) {
    findings.push({
      id: `val_${mw.id}`,
      severity: 'warning',
      checkDomain: 'framing_metrics',
      domainLabelEs: 'Métricas de encuadre',
      titleEs: mw.titleEs,
      detailEs: mw.descriptionEs,
      sourceAttributeEs: mw.sourceA,
    });
  }

  // 4. Reference Scope & Conflict Validation
  const complementaryCount = referenceRelationships.filter(
    (r) =>
      r.classification === 'complementary' ||
      r.classification === 'overlapping_compatible'
  ).length;
  if (complementaryCount > 0) {
    findings.push({
      id: 'val_refs_complementary_ok',
      severity: 'info',
      checkDomain: 'reference_scope',
      domainLabelEs: 'Alcance de referencias',
      titleEs: `${complementaryCount} par(es) de referencias clasificado(s) como complementarios/compatibles`,
      detailEs:
        'Las referencias comparten familia o rol con alcances diferenciados (sin falsos positivos de conflicto).',
    });
  }
  for (const rel of referenceRelationships) {
    if (rel.classification === 'explicitly_contradictory') {
      findings.push({
        id: `val_ref_${rel.id}`,
        severity: 'error',
        checkDomain: 'reference_scope',
        domainLabelEs: 'Alcance de referencias',
        titleEs: `Contradicción entre referencias: ${rel.refAName} vs. ${rel.refBName}`,
        detailEs: rel.explanationEs,
      });
    } else if (
      rel.classification === 'ambiguous' ||
      rel.classification === 'potentially_conflicting'
    ) {
      findings.push({
        id: `val_ref_${rel.id}`,
        severity: 'warning',
        checkDomain: 'reference_scope',
        domainLabelEs: 'Alcance de referencias',
        titleEs: `${rel.classificationLabelEs}: ${rel.refAName} y ${rel.refBName}`,
        detailEs: rel.explanationEs,
      });
    }
  }

  // 5. Global Redundancy Verification
  const residualDups = detectResidualNegativeDuplicates(finalPrompt);
  if (residualDups.length > 0) {
    findings.push({
      id: 'val_residual_neg_dups',
      severity: 'warning',
      checkDomain: 'global_redundancy',
      domainLabelEs: 'Redundancia global',
      titleEs: 'Se detectaron posibles repeticiones residuales en restricciones',
      detailEs: `Cláusulas repetidas detectadas en el texto final: ${residualDups.join(', ')}.`,
    });
  }

  // 6. Language Consistency Verification
  if (normalizationWarnings.length > 0) {
    for (const lw of normalizationWarnings) {
      findings.push({
        id: `val_${lw.id}`,
        severity: 'warning',
        checkDomain: 'language_consistency',
        domainLabelEs: 'Consistencia de idioma',
        titleEs: `Términos en español sin traducción segura en ${lw.sourceLabelEs}`,
        detailEs: lw.messageEs,
        sourceAttributeEs: lw.sourceLabelEs,
      });
    }
  } else if (normalizationMappings.length > 0) {
    findings.push({
      id: 'val_lang_normalized_ok',
      severity: 'info',
      checkDomain: 'language_consistency',
      domainLabelEs: 'Consistencia de idioma',
      titleEs: `${normalizationMappings.length} término(s) normalizado(s) al inglés automáticamente`,
      detailEs: `Ejemplos: ${normalizationMappings
        .slice(0, 5)
        .map((m) => `"${m.original}" → "${m.normalized}"`)
        .join(', ')}${normalizationMappings.length > 5 ? '…' : ''}. El ADN guardado permanece intacto.`,
    });
  }

  // 7. Technical Delivery Verification (Aspect Ratio & Resolution)
  const hasAr = !scene.aspectRatio || finalPrompt.includes(scene.aspectRatio);
  const hasRes =
    !scene.resolution ||
    finalPrompt.toLowerCase().includes(scene.resolution.toLowerCase());
  if (!hasAr || !hasRes) {
    const missingSpec = [!hasAr ? `relación ${scene.aspectRatio}` : '', !hasRes ? `resolución ${scene.resolution}` : '']
      .filter(Boolean)
      .join(' y ');
    findings.push({
      id: 'val_tech_delivery_missing',
      severity: 'warning',
      checkDomain: 'technical_delivery',
      domainLabelEs: 'Entrega técnica',
      titleEs: `Metadato técnico omitido en el texto del prompt (${missingSpec})`,
      detailEs:
        'Asegúrate de configurar relación de aspecto y resolución manualmente en el generador externo.',
    });
  }

  const technicalDeliveryNoteEs = `Entrega técnica indicada en prompt (${scene.aspectRatio || 'N/D'}${scene.resolution ? `, ${scene.resolution}` : ''}): actúa como guía contextual; la relación de aspecto, resolución real y orden de carga de imágenes deben configurarse también en los parámetros del generador externo.`;

  // 8. Cinematic Intent Presence
  const intentItem = coverageReport.items.find(
    (i) => i.constraint.category === 'cinematic_intent'
  );
  if (intentItem && intentItem.status === 'missing') {
    findings.push({
      id: 'val_cinematic_intent_weak',
      severity: 'warning',
      checkDomain: 'cinematic_intent',
      domainLabelEs: 'Intención cinematográfica',
      titleEs: 'Intención de género / tono visual debilitada',
      detailEs: `El género visual ("${intentItem.constraint.textEn}") no se detectó con claridad en el prompt final.`,
      sourceAttributeEs: 'Género visual',
    });
  }

  // 9. Scene-Source Consistency Verification (with honest non-pixel scope disclosure)
  for (const sw of sceneConsistencyWarnings) {
    findings.push({
      id: `val_${sw.id}`,
      severity: sw.severity === 'warning' ? 'warning' : 'info',
      checkDomain: 'scene_source',
      domainLabelEs: 'Consistencia con escena guardada',
      titleEs: sw.titleEs,
      detailEs: `${sw.descriptionEs} (Verificación basada en metadatos y texto del prompt guardado; no se inspeccionan píxeles de imágenes aprobadas.)`,
      sourceAttributeEs: sw.fieldLabelEs,
    });
  }

  return {
    coverageReport,
    findings,
    technicalDeliveryNoteEs,
  };
}

import { GenerativeModelProfileId } from '../../types/project';
import { GenerativeModelProfile, ModelFormatContext, PromptBlock } from './types';

function cleanLineForProse(line: string): string {
  return line
    .replace(/^\s*[-*]\s+/, '')
    .replace(/\s*\[LOCKED(?:\s+DNA\s+INVARIANT)?\]\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingKeyForNaturalProse(line: string): string {
  const cleaned = cleanLineForProse(line);
  if (
    /^(Use Reference|Reference \d{2}|Ref \d{2}|\[Ref #|Apply references|Prompt-level reference|Prompt-Level Reference|Locked |Vertical |Widescreen |Square |Close-up|Extreme |Medium |Full |Wide |Background shows|Eye-level|Low-angle|High-angle|Overhead)/i.test(
      cleaned
    )
  ) {
    return cleaned;
  }
  // Only strip a structured "Field Label: " prefix that contains no digits/aspect-ratio colons
  return cleaned.replace(/^[A-Za-z &/,-]{3,48}:\s+/, '').trim();
}

function ensurePeriod(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function capitalizeStart(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/^#/.test(trimmed)) return trimmed;
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

/**
 * Joins block lines into natural English sentences separated by clean periods
 * instead of mechanical semicolon stacks (APE 1.2 Section 7).
 */
function joinLinesAsProse(lines: string[], stripKeys = true): string {
  return lines
    .map((l) => {
      const body = stripKeys ? stripLeadingKeyForNaturalProse(l) : cleanLineForProse(l);
      if (!body) return '';
      return ensurePeriod(capitalizeStart(body));
    })
    .filter(Boolean)
    .join(' ');
}

function formatTechnicalDeliverySentence(
  ctx: ModelFormatContext,
  options: { includeAspect: boolean; includeResolution: boolean }
): string {
  const bits: string[] = [];
  if (options.includeAspect && ctx.aspectRatio) {
    bits.push(`${ctx.aspectRatio} aspect ratio`);
  }
  if (options.includeResolution && ctx.resolution) {
    bits.push(
      options.includeAspect && ctx.aspectRatio
        ? `target resolution ${ctx.resolution}`
        : ctx.resolution
    );
  }
  if (bits.length === 0) return '';
  if (!options.includeAspect && options.includeResolution && ctx.resolution) {
    return `Target resolution: ${ctx.resolution}.`;
  }
  return `Target format: ${bits.join(', ')}.`;
}

function formatStructuredBlocks(
  headerLines: string[],
  blocks: PromptBlock[],
  footerLine?: string
): string {
  const sections: string[] = [];
  if (headerLines.length > 0) {
    sections.push(headerLines.join('\n'));
  }
  for (const block of blocks) {
    if (!block.lines.length) continue;
    sections.push([`${block.heading}:`, ...block.lines].join('\n'));
  }
  if (footerLine) {
    sections.push(footerLine);
  }
  return sections.join('\n\n');
}

/**
 * Formats Compact Mode as clean, natural cinematic English prose (APE 1.2 Sections 7, 11, 12).
 * Eliminates fragmented labels and semicolon chains while preserving framing precision,
 * identity, photographic treatment, reference control, restrictions, and technical delivery context.
 */
function formatCompactCinematicProse(
  blocks: PromptBlock[],
  ctx: ModelFormatContext,
  leadTag?: string
): string {
  const refBlock = blocks.find((b) => b.id === 'references');
  const restrictionBlock = blocks.find((b) => b.id === 'restrictions');

  const framingIds = new Set([
    'shot_framing',
    'camera_angle',
    'subject_posture',
    'spatial_composition',
    'scene_direction',
    'cinematography',
  ]);
  const visualIds = new Set([
    'subject_identity',
    'visual_dna',
    'lighting_atmosphere',
    'continuity_preservation',
  ]);

  const framingBlocks = blocks.filter((b) => framingIds.has(b.id));
  const visualBlocks = blocks.filter((b) => visualIds.has(b.id));

  const paragraphs: string[] = [];

  // Paragraph 1: Framing, Camera, Posture & Composition (Composition First)
  const framingProse = framingBlocks
    .map((b) => joinLinesAsProse(b.lines, true))
    .filter(Boolean)
    .join(' ');

  if (leadTag && framingProse) {
    paragraphs.push(`${ensurePeriod(leadTag)} ${framingProse}`);
  } else if (framingProse) {
    paragraphs.push(framingProse);
  } else if (leadTag) {
    paragraphs.push(ensurePeriod(leadTag));
  }

  // Paragraph 2: Subject Identity, Relevant Visual DNA, Materials, Visible Palette, Lighting & Positive Preservation Directives
  const visualProseParts = visualBlocks
    .map((b) => joinLinesAsProse(b.lines, true))
    .filter(Boolean);

  // Append concise technical delivery sentence ONLY for missing metadata (never repeat aspect ratio!)
  const combinedSoFar = `${paragraphs.join(' ')} ${visualProseParts.join(' ')}`.toLowerCase();
  const needsResolution =
    Boolean(ctx.resolution) && !combinedSoFar.includes(ctx.resolution.toLowerCase());
  const needsAspect =
    Boolean(ctx.aspectRatio) && !combinedSoFar.includes(ctx.aspectRatio.toLowerCase());

  if (needsResolution || needsAspect) {
    const deliveryLine = formatTechnicalDeliverySentence(ctx, {
      includeAspect: needsAspect,
      includeResolution: needsResolution,
    });
    if (deliveryLine) visualProseParts.push(deliveryLine);
  }

  const visualProse = visualProseParts.join(' ');
  if (visualProse) {
    paragraphs.push(visualProse);
  }

  // Paragraph 3: Concise Reference Control Section (only when references are active)
  if (refBlock && refBlock.lines.length > 0) {
    const cleanRefLines = refBlock.lines
      .map((l) => ensurePeriod(cleanLineForProse(l)))
      .filter(Boolean);
    if (cleanRefLines.length > 0) {
      paragraphs.push(['References:', ...cleanRefLines.map((l) => `- ${l}`)].join('\n'));
    }
  }

  // Paragraph 4: Deduplicated Essential Negative Restrictions ONLY (every item retains its negative operator)
  if (restrictionBlock && restrictionBlock.lines.length > 0) {
    const rawItems = restrictionBlock.lines
      .map((l) => stripLeadingKeyForNaturalProse(l).replace(/\.+$/, ''))
      .flatMap((chunk) =>
        chunk
          .split(/,\s*/)
          .map((c) => c.trim())
          .filter(Boolean)
      );
    if (rawItems.length > 0) {
      const normalizedItems = rawItems.map((item, idx) =>
        idx === 0
          ? capitalizeStart(item)
          : item.replace(
              /^(No|Zero|Never|Avoid|Without|Exclude|Eliminate|Prevent|Reject|Prohibit|Forbid|Do not|Don't)\b/,
              (m) => m.toLowerCase()
            )
      );
      paragraphs.push(`Restrictions: ${ensurePeriod(normalizedItems.join(', '))}`);
    }
  }

  return paragraphs.join('\n\n');
}

/**
 * Formats Balanced Mode with clean readable headings and moderate compression.
 */
function formatBalancedCleanStructure(
  leadLine: string,
  blocks: PromptBlock[]
): string {
  const sections: string[] = [];
  if (leadLine) sections.push(leadLine);
  for (const block of blocks) {
    if (!block.lines.length) continue;
    sections.push([`${block.heading}:`, ...block.lines].join('\n'));
  }
  return sections.join('\n\n');
}

const googleFlowNanoBananaProfile: GenerativeModelProfile = {
  id: 'google_flow_nano_banana',
  name: 'Google Flow / Nano Banana',
  category: 'image',
  summaryEs:
    'Optimizado para imagen fija cinematográfica con referencias numeradas en orden de carga y Bloqueo de encuadre.',
  lengthTargets: {
    reference_first: { min: 400, max: 1200 },
    compact: { min: 1000, max: 2500 },
    balanced: { min: 2500, max: 5000 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    const useCinematic = Boolean(ctx.requestsCinematicStyle && !ctx.isNonPhotographic);
    if (ctx.promptMode === 'compact') {
      return formatCompactCinematicProse(blocks, ctx);
    }
    if (ctx.promptMode === 'balanced') {
      const leadLabel = useCinematic ? 'Cinematic Frame' : 'Visual Frame';
      const lead = `${leadLabel} — ${ctx.projectName} | Scene ${String(ctx.sceneNumber).padStart(2, '0')}: ${ctx.sceneName} (${ctx.aspectRatio}, target resolution ${ctx.resolution})`;
      return formatBalancedCleanStructure(lead, blocks);
    }
    const headerTitle = useCinematic
      ? 'GOOGLE FLOW / NANO BANANA — CINEMATIC FRAME SPECIFICATION'
      : 'GOOGLE FLOW / NANO BANANA — VISUAL FRAME SPECIFICATION';
    const header = [
      headerTitle,
      `Project: ${ctx.projectName} | Scene ${String(ctx.sceneNumber).padStart(2, '0')}: ${ctx.sceneName}`,
      `Delivery Frame: Aspect Ratio ${ctx.aspectRatio}, Target Resolution ${ctx.resolution}.`,
    ];
    return formatStructuredBlocks(header, blocks);
  },
};

const googleFlowVeoProfile: GenerativeModelProfile = {
  id: 'google_flow_veo',
  name: 'Google Flow / Veo',
  category: 'video',
  summaryEs:
    'Adaptado a continuidad temporal, encuadre inicial estable, coherencia óptica y movimiento físico contenido.',
  lengthTargets: {
    reference_first: { min: 400, max: 1200 },
    compact: { min: 1000, max: 2500 },
    balanced: { min: 2500, max: 5000 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    const motionAnchor = ctx.cameraMovementEn
      ? `Veo ${ctx.durationSeconds}s (${ctx.aspectRatio}, ${ctx.resolution}) — Camera motion: ${ctx.cameraMovementEn}, preserving opening ${ctx.shotCode} framing.`
      : `Veo ${ctx.durationSeconds}s (${ctx.aspectRatio}, ${ctx.resolution}) — Maintain locked opening ${ctx.shotCode} framing, subject identity, and temporal stability.`;

    if (ctx.promptMode === 'compact') {
      return formatCompactCinematicProse(blocks, ctx, motionAnchor);
    }
    if (ctx.promptMode === 'balanced') {
      return formatBalancedCleanStructure(motionAnchor, blocks);
    }
    const header = [
      ctx.requestsCinematicStyle && !ctx.isNonPhotographic
        ? 'GOOGLE FLOW / VEO — TEMPORAL CINEMATIC FRAME & MOTION PROMPT'
        : 'GOOGLE FLOW / VEO — TEMPORAL FRAME & MOTION PROMPT',
      `Scene ${String(ctx.sceneNumber).padStart(2, '0')}: ${ctx.sceneName} | Aspect Ratio: ${ctx.aspectRatio} | Target Resolution: ${ctx.resolution} | Duration: ${ctx.durationSeconds}s`,
      ctx.cameraMovementEn
        ? `Camera Motion Anchor: ${ctx.cameraMovementEn} (preserve opening ${ctx.shotCode} composition unless an intentional camera transition is requested).`
        : `Temporal Continuity Anchor: Preserve locked opening ${ctx.shotCode} framing, subject identity, lighting direction, and surface texture without morphing or flickering.`,
    ];
    return formatStructuredBlocks(header, blocks);
  },
};

const adobeFireflyProfile: GenerativeModelProfile = {
  id: 'adobe_firefly',
  name: 'Adobe Firefly',
  category: 'image',
  summaryEs:
    'Lenguaje visual directo y natural, optimizado para claridad de materiales, luz, estilo del proyecto y composición limpia.',
  lengthTargets: {
    reference_first: { min: 350, max: 1050 },
    compact: { min: 700, max: 1800 },
    balanced: { min: 1800, max: 3500 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    if (ctx.promptMode === 'compact') {
      return formatCompactCinematicProse(blocks, ctx);
    }

    const restrictionBlock = blocks.find((b) => b.id === 'restrictions');
    const referenceBlock = blocks.find((b) => b.id === 'references');
    const positiveBlocks = blocks.filter(
      (b) => b.id !== 'restrictions' && b.id !== 'references'
    );

    const paragraphs: string[] = [];
    const frameLead =
      ctx.requestsCinematicStyle && !ctx.isNonPhotographic
        ? `Cinematic frame (${ctx.aspectRatio}, target resolution ${ctx.resolution}, ${ctx.shotLabelEn}).`
        : `Visual frame (${ctx.aspectRatio}, target resolution ${ctx.resolution}, ${ctx.shotLabelEn}).`;
    paragraphs.push(frameLead);

    for (const block of positiveBlocks) {
      const prose = joinLinesAsProse(block.lines, true);
      if (prose) {
        paragraphs.push(`${block.heading}: ${prose}`);
      }
    }

    if (referenceBlock && referenceBlock.lines.length > 0) {
      const refText = joinLinesAsProse(referenceBlock.lines, false);
      paragraphs.push(`Visual Reference Guidance: ${refText}`);
    }

    if (restrictionBlock && restrictionBlock.lines.length > 0) {
      const avoidItems = restrictionBlock.lines
        .map((l) => stripLeadingKeyForNaturalProse(l).replace(/\.+$/, ''))
        .filter(Boolean)
        .join(', ');
      if (avoidItems) {
        paragraphs.push(`Avoid: ${avoidItems}.`);
      }
    }

    return paragraphs.join('\n\n');
  },
};

const midjourneyProfile: GenerativeModelProfile = {
  id: 'midjourney',
  name: 'Midjourney',
  category: 'image',
  summaryEs:
    'Cláusulas visuales de alta señal en prosa concisa priorizando encuadre, sujeto, luz y estética sin flags no soportados.',
  lengthTargets: {
    reference_first: { min: 300, max: 950 },
    compact: { min: 500, max: 1500 },
    balanced: { min: 1500, max: 3000 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    const restrictionBlock = blocks.find((b) => b.id === 'restrictions');
    const referenceBlock = blocks.find((b) => b.id === 'references');
    const visualBlocks = blocks.filter(
      (b) => b.id !== 'restrictions' && b.id !== 'references'
    );

    const visualClauses: string[] = [];
    for (const block of visualBlocks) {
      for (const line of block.lines) {
        const phrase = stripLeadingKeyForNaturalProse(line).replace(/\.+$/, '').trim();
        if (phrase) visualClauses.push(phrase);
      }
    }

    const parts: string[] = [];
    const compDescriptor =
      ctx.requestsCinematicStyle && !ctx.isNonPhotographic
        ? 'cinematic composition'
        : 'composition';
    parts.push(
      `${ctx.shotLabelEn}, ${ctx.aspectRatio} ${compDescriptor} (${ctx.resolution}) — ${visualClauses.join('. ')}.`
    );

    if (referenceBlock && referenceBlock.lines.length > 0) {
      const refSummary = joinLinesAsProse(referenceBlock.lines, false);
      parts.push(`References: ${refSummary}`);
    }

    if (restrictionBlock && restrictionBlock.lines.length > 0) {
      const excludes = restrictionBlock.lines
        .map((l) => stripLeadingKeyForNaturalProse(l).replace(/\.+$/, ''))
        .filter(Boolean)
        .join(', ');
      if (excludes) {
        parts.push(`Strictly exclude: ${excludes}.`);
      }
    }

    return parts.join('\n\n');
  },
};

const klingAiProfile: GenerativeModelProfile = {
  id: 'kling_ai',
  name: 'Kling AI',
  category: 'video',
  summaryEs:
    'Estructura espacial y cinética para video: encuadre inicial, cámara, postura estable, física y consistencia material.',
  lengthTargets: {
    reference_first: { min: 400, max: 1150 },
    compact: { min: 900, max: 2200 },
    balanced: { min: 2200, max: 4200 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    const motionLead = ctx.cameraMovementEn
      ? `Kling AI ${ctx.durationSeconds}s (${ctx.aspectRatio}, ${ctx.resolution}) — Camera trajectory: ${ctx.cameraMovementEn}. Maintain locked ${ctx.shotCode} framing and grounded motion.`
      : `Kling AI ${ctx.durationSeconds}s (${ctx.aspectRatio}, ${ctx.resolution}) — Locked ${ctx.shotCode} framing with stable spatial perspective.`;

    if (ctx.promptMode === 'compact') {
      return formatCompactCinematicProse(blocks, ctx, motionLead);
    }
    if (ctx.promptMode === 'balanced') {
      return formatBalancedCleanStructure(motionLead, blocks);
    }
    const header = [
      ctx.requestsCinematicStyle && !ctx.isNonPhotographic
        ? `KLING AI — CINEMATIC SHOT & MOTION SPECIFICATION (${ctx.aspectRatio}, ${ctx.resolution}, ${ctx.durationSeconds}s)`
        : `KLING AI — SHOT & MOTION SPECIFICATION (${ctx.aspectRatio}, ${ctx.resolution}, ${ctx.durationSeconds}s)`,
      ctx.cameraMovementEn
        ? `Camera Trajectory: ${ctx.cameraMovementEn}. Preserve opening ${ctx.shotCode} framing boundaries and physically grounded motion.`
        : `Camera Stability: Maintain locked ${ctx.shotCode} framing and consistent spatial perspective throughout the shot.`,
    ];
    return formatStructuredBlocks(header, blocks);
  },
};

const universalProfile: GenerativeModelProfile = {
  id: 'universal',
  name: 'Universal',
  category: 'multimodal',
  summaryEs:
    'Formato visual portable y neutral, compatible con cualquier generador moderno de imagen o video y cualquier estilo artístico.',
  lengthTargets: {
    reference_first: { min: 400, max: 1200 },
    compact: { min: 1000, max: 2500 },
    balanced: { min: 2500, max: 5000 },
    full_dna: null,
  },
  formatPrompt: (blocks, ctx) => {
    const useCinematic = Boolean(ctx.requestsCinematicStyle && !ctx.isNonPhotographic);
    if (ctx.promptMode === 'compact') {
      return formatCompactCinematicProse(blocks, ctx);
    }
    if (ctx.promptMode === 'balanced') {
      const leadLabel = useCinematic ? 'Cinematic Prompt' : 'Visual Prompt';
      const lead = `${leadLabel} — ${ctx.projectName} | Scene ${String(ctx.sceneNumber).padStart(2, '0')}: ${ctx.sceneName} (${ctx.aspectRatio}, target resolution ${ctx.resolution})`;
      return formatBalancedCleanStructure(lead, blocks);
    }
    const headerPrefix = useCinematic
      ? 'UNIVERSAL CINEMATIC PROMPT'
      : 'UNIVERSAL VISUAL PROMPT';
    const header = [
      `${headerPrefix} — ${ctx.projectName} | Scene ${String(ctx.sceneNumber).padStart(2, '0')}: ${ctx.sceneName} (${ctx.aspectRatio}, ${ctx.resolution})`,
    ];
    return formatStructuredBlocks(header, blocks);
  },
};

export const GENERATIVE_MODEL_PROFILES: Record<
  GenerativeModelProfileId,
  GenerativeModelProfile
> = {
  google_flow_nano_banana: googleFlowNanoBananaProfile,
  google_flow_veo: googleFlowVeoProfile,
  adobe_firefly: adobeFireflyProfile,
  midjourney: midjourneyProfile,
  kling_ai: klingAiProfile,
  universal: universalProfile,
};

export function getGenerativeModelProfile(
  id: GenerativeModelProfileId
): GenerativeModelProfile {
  return (
    GENERATIVE_MODEL_PROFILES[id] ?? GENERATIVE_MODEL_PROFILES.google_flow_nano_banana
  );
}

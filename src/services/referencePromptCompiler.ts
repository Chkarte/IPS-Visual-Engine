import { AspectRatioId, Project, ReferenceCategoryId } from '../types/project';
import { ReferenceVariationMode } from './geminiClient';

export interface LocalReferencePromptInput {
  project: Project;
  category: ReferenceCategoryId;
  name: string;
  briefEs: string;
  notesEs?: string;
  aspectRatio: AspectRatioId;
  variationMode: ReferenceVariationMode;
}

export function compileLocalReferencePrompt(input: LocalReferencePromptInput): string {
  const { project, category, name, briefEs, notesEs, aspectRatio, variationMode } = input;
  const dna = project.visualDna;

  const categoryIntentMap: Record<ReferenceCategoryId, string> = {
    master: 'Master visual world keyframe establishing the signature aesthetic, lighting, and atmosphere',
    architecture: 'Clean architectural reference study showing structural language, proportions, and materials',
    characters: 'Clean subject/character design reference sheet with clear silhouette and surface detail',
    interiors: 'Atmospheric interior environment reference highlighting spatial depth and materials',
    atmosphere: 'Lighting, atmosphere, and volumetric mood reference study',
    color_palette: 'Tonal color grading and surface palette reference frame',
    materials: 'Macro material, surface grain, and tactile texture reference study',
    tech_props: 'Industrial product and hardware engineering reference study',
    cinematography: 'Cinematography framing, lens optics, and lighting contrast reference',
    approved_scenes: 'Approved continuity keyframe reference',
    custom: 'Custom visual production reference',
  };

  const variationLine =
    variationMode === 'strict_fidelity'
      ? 'Maintain strict fidelity to the project Visual DNA and any attached source reference.'
      : variationMode === 'creative_variation'
        ? 'Explore a fresh creative variation while staying cohesive with the project Visual DNA.'
        : 'Balance faithful adherence to the project Visual DNA with natural photographic realism.';

  const parts: string[] = [
    `${categoryIntentMap[category] ?? 'Visual production reference'}: ${name.trim() || project.name}.`,
    briefEs.trim() ? `Subject & visual focus: ${briefEs.trim()}.` : '',
    notesEs?.trim() ? `Additional notes: ${notesEs.trim()}.` : '',
    dna.artisticStyle ? `Artistic style: ${dna.artisticStyle}.` : '',
    dna.materialsAndTextures ? `Materials & textures: ${dna.materialsAndTextures}.` : '',
    dna.lightingDirectionIntensity ? `Lighting: ${dna.lightingDirectionIntensity}.` : '',
    dna.atmosphericDensity ? `Atmosphere: ${dna.atmosphericDensity}.` : '',
    dna.colorPalette.length > 0
      ? `Color palette: ${dna.colorPalette.map((c) => `${c.name} (${c.hex})`).join(', ')}.`
      : '',
    variationLine,
    `Aspect ratio: ${aspectRatio}. Ultra-clean high-resolution photographic finish, no watermarks, no overlaid UI text.`,
  ];

  return parts.filter(Boolean).join('\n\n');
}

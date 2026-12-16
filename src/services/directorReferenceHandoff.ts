import { REFERENCE_CATEGORIES } from '../data/catalogs';
import { ReferenceCategoryId } from '../types/project';
import { DirectorReferenceDirective, ReferenceVariationMode } from './geminiClient';

export interface DirectorReferenceHandoffQueue {
  directives: DirectorReferenceDirective[];
  activeIndex: number;
  autoGenerate: boolean;
  chatAttachments?: Array<{ name: string; dataUrl: string }>;
  createdAt: number;
}

export function createReferenceHandoffQueue(
  directives: DirectorReferenceDirective[],
  activeIndex = 0,
  autoGenerate = false,
  chatAttachments?: Array<{ name: string; dataUrl: string }>
): DirectorReferenceHandoffQueue {
  return {
    directives,
    activeIndex: Math.max(0, Math.min(activeIndex, Math.max(0, directives.length - 1))),
    autoGenerate,
    chatAttachments,
    createdAt: Date.now(),
  };
}

export function getReferenceCategoryMetaEs(category: ReferenceCategoryId): {
  id: ReferenceCategoryId;
  label: string;
  description: string;
} {
  const found = REFERENCE_CATEGORIES.find((c) => c.id === category);
  if (found) {
    return {
      id: found.id,
      label: found.label,
      description: found.description,
    };
  }
  return {
    id: category,
    label: 'Referencia visual',
    description: 'Referencia personalizada del proyecto.',
  };
}

export function getVariationModeLabelEs(mode: ReferenceVariationMode): string {
  switch (mode) {
    case 'strict_fidelity':
      return 'Fidelidad estricta';
    case 'controlled_exploration':
      return 'Exploración controlada';
    case 'creative_variation':
      return 'Variación creativa';
    case 'balanced_adaptation':
    default:
      return 'Adaptación equilibrada';
  }
}

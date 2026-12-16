import { ResolvedFramingDefinition } from '../../data/catalogs';
import { Scene } from '../../types/project';
import { PromptConflictEntry } from './types';

export interface ParsedFramingMetric {
  rawMatch: string;
  minPct: number;
  maxPct: number;
  sourceLabelEs: string;
}

export interface FramingMetricsAnalysis {
  userMetrics: ParsedFramingMetric[];
  warnings: PromptConflictEntry[];
}

const PCT_RANGE_RX = /\b(\d{1,3})\s*(?:[-–—to]+\s*(\d{1,3}))?\s*%/gi;

function extractMetricsFromText(text: string, sourceLabelEs: string): ParsedFramingMetric[] {
  const results: ParsedFramingMetric[] = [];
  if (!text) return results;
  let match: RegExpExecArray | null;
  const rx = new RegExp(PCT_RANGE_RX.source, 'gi');
  while ((match = rx.exec(text)) !== null) {
    const a = parseInt(match[1], 10);
    const b = match[2] ? parseInt(match[2], 10) : a;
    if (Number.isNaN(a) || a <= 0 || a > 100) continue;
    const minPct = Math.min(a, Number.isNaN(b) ? a : Math.min(100, b));
    const maxPct = Math.max(a, Number.isNaN(b) ? a : Math.min(100, b));
    results.push({
      rawMatch: match[0].trim(),
      minPct,
      maxPct,
      sourceLabelEs,
    });
  }
  return results;
}

export function analyzeFramingMetrics(
  scene: Scene,
  framingSpec: ResolvedFramingDefinition
): FramingMetricsAnalysis {
  const userMetrics: ParsedFramingMetric[] = [
    ...extractMetricsFromText(scene.composition ?? '', 'Composición de escena'),
    ...extractMetricsFromText(framingSpec.customInstructions ?? '', 'Bloqueo de encuadre'),
  ];

  const warnings: PromptConflictEntry[] = [];

  if (userMetrics.length >= 2) {
    const first = userMetrics[0];
    const last = userMetrics[userMetrics.length - 1];
    if (Math.abs(first.minPct - last.minPct) >= 35) {
      warnings.push({
        id: 'conflict_framing_metrics_spread',
        severity: 'mandatory_warning',
        domain: 'framing_metrics',
        domainLabelEs: 'Métricas de encuadre',
        titleEs: `Porcentajes de encuadre divergentes (${first.rawMatch} vs ${last.rawMatch})`,
        descriptionEs: `Se especificaron dos métricas porcentuales con amplia diferencia entre "${first.sourceLabelEs}" y "${last.sourceLabelEs}".`,
        sourceA: `${first.sourceLabelEs}: ${first.rawMatch}`,
        sourceB: `${last.sourceLabelEs}: ${last.rawMatch}`,
        resolutionEs: 'Se conservan ambas métricas explícitas; ajusta una si se refieren al mismo elemento.',
        appliedRuleEs: 'Preservación estricta de métricas numéricas definidas por el usuario.',
        resolvable: false,
      });
    }
  }

  return { userMetrics, warnings };
}

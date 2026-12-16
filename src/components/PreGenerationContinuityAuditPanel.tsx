import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import {
  applyAllContinuityQuickFixes,
  applyContinuityQuickFix,
  evaluateSceneVisualContinuity,
} from '../services/continuityChecker';
import { Project, Scene } from '../types/project';

interface PreGenerationContinuityAuditPanelProps {
  project: Project;
  activeScene: Scene;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onSelectScene?: (sceneId: string) => void;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
  compactDefault?: boolean;
}

export const PreGenerationContinuityAuditPanel: React.FC<
  PreGenerationContinuityAuditPanelProps
> = ({ project, activeScene, onUpdateScene, onNotify, compactDefault = false }) => {
  const [expanded, setExpanded] = useState(!compactDefault);

  const report = useMemo(
    () => evaluateSceneVisualContinuity(project, activeScene),
    [project, activeScene]
  );

  const fixableIssues = report.issues.filter((i) => i.canQuickFix);

  const handleFixOne = (code: string, titleEs: string) => {
    onUpdateScene(activeScene.id, (prev) => applyContinuityQuickFix(project, prev, code));
    onNotify?.('success', `Ajuste aplicado: ${titleEs}`);
  };

  const handleFixAll = () => {
    onUpdateScene(activeScene.id, (prev) => applyAllContinuityQuickFixes(project, prev));
    onNotify?.('success', 'Se aplicaron todas las correcciones automáticas de continuidad.');
  };

  const tone =
    report.status === 'blocked'
      ? {
          border: 'border-red-500/35',
          bg: 'bg-red-500/[0.06]',
          badge: 'text-red-300',
          icon: <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />,
        }
      : report.status === 'review'
        ? {
            border: 'border-[#E5A93C]/35',
            bg: 'bg-[#E5A93C]/[0.06]',
            badge: 'text-[#F6C86E]',
            icon: <AlertTriangle className="w-4 h-4 text-[#E5A93C] shrink-0" />,
          }
        : {
            border: 'border-[#34D399]/30',
            bg: 'bg-[#34D399]/[0.05]',
            badge: 'text-[#34D399]',
            icon: <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />,
          };

  return (
    <div className={`rounded-xl border ${tone.border} ${tone.bg} overflow-hidden`}>
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
        >
          {tone.icon}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] font-semibold text-[#F4F5F7]">
                Auditoría de fidelidad previa
              </span>
              <span className={`font-mono text-[11.5px] font-semibold tabular-nums ${tone.badge}`}>
                {report.score}%
              </span>
            </div>
            <p className="text-[11.5px] text-[#9AA2AE] truncate">{report.summaryEs}</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {fixableIssues.length > 0 && (
            <button
              type="button"
              onClick={handleFixAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/35 text-[11.5px] font-medium text-[#F6C86E] transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Corregir ({fixableIssues.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label="Alternar detalle de auditoría"
            className="p-1 rounded-lg text-[#9AA2AE] hover:text-[#F4F5F7] hover:bg-white/[0.06]"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-3.5 pt-2 border-t border-white/[0.06] space-y-2">
          {report.issues.length === 0 ? (
            <div className="flex items-center gap-2 text-[12px] text-[#86EFAC]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Todas las verificaciones de continuidad y formato pasaron correctamente.</span>
            </div>
          ) : (
            report.issues.map((issue) => (
              <div
                key={issue.id}
                className="flex items-start justify-between gap-3 rounded-lg bg-[#0D0F13]/80 border border-white/[0.07] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#ECEEF2]">{issue.titleEs}</p>
                  <p className="text-[11px] text-[#9AA2AE] mt-0.5">{issue.detailEs}</p>
                </div>
                {issue.canQuickFix && (
                  <button
                    type="button"
                    onClick={() => handleFixOne(issue.code, issue.titleEs)}
                    className="shrink-0 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11px] font-medium text-[#ECEEF2] transition-colors"
                  >
                    {issue.fixLabelEs || 'Corregir'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

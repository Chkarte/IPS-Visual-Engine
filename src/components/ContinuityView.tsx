import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import {
  applyAllContinuityQuickFixes,
  applyContinuityQuickFix,
  evaluateProjectVisualContinuity,
} from '../services/continuityChecker';
import { Project, Scene, WorkspaceSection } from '../types/project';

interface ContinuityViewProps {
  project: Project;
  onUpdateScene: (sceneId: string, updater: (scene: Scene) => Scene) => void;
  onSelectScene: (sceneId: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const ContinuityView: React.FC<ContinuityViewProps> = ({
  project,
  onUpdateScene,
  onSelectScene,
  onNavigate,
  onNotify,
}) => {
  const summary = useMemo(() => evaluateProjectVisualContinuity(project), [project]);

  const handleFixAllProject = () => {
    let fixedScenes = 0;
    for (const report of summary.reports) {
      if (report.issues.some((i) => i.canQuickFix)) {
        onUpdateScene(report.sceneId, (prev) => applyAllContinuityQuickFixes(project, prev));
        fixedScenes += 1;
      }
    }
    if (fixedScenes > 0) {
      onNotify('success', `Continuidad optimizada automáticamente en ${fixedScenes} escena(s).`);
    } else {
      onNotify('info', 'No hay correcciones automáticas pendientes.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-7">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Summary Header */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111317] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#34D399]/10 border border-[#34D399]/25 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#34D399]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-[16px] font-semibold text-[#F4F5F7]">
                  Auditoría de continuidad global
                </h2>
                <span className="font-mono text-[13px] font-semibold text-[#34D399] tabular-nums">
                  {summary.averageScore}%
                </span>
              </div>
              <p className="text-[12px] text-[#9AA2AE] mt-0.5">
                {summary.readyCount} listas · {summary.reviewCount} con sugerencias ·{' '}
                {summary.blockedCount} con alertas críticas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFixAllProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12.5px] font-semibold transition-colors"
          >
            <Wand2 className="w-4 h-4" />
            <span>Auto-corregir todo</span>
          </button>
        </div>

        {/* Per-scene cards */}
        <div className="space-y-3">
          {summary.reports.map((report) => {
            const scene = project.scenes.find((s) => s.id === report.sceneId);
            if (!scene) return null;

            return (
              <div
                key={report.sceneId}
                className="rounded-xl border border-white/[0.08] bg-[#111317] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.06] font-mono text-[11.5px] font-semibold text-[#ECEEF2] tabular-nums">
                      {String(scene.number).padStart(2, '0')}
                    </span>
                    <h3 className="text-[13.5px] font-semibold text-[#F4F5F7] truncate">
                      {scene.name}
                    </h3>
                    <span
                      className={`font-mono text-[11.5px] font-semibold tabular-nums ${
                        report.status === 'blocked'
                          ? 'text-red-400'
                          : report.status === 'review'
                            ? 'text-[#E5A93C]'
                            : 'text-[#34D399]'
                      }`}
                    >
                      {report.score}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectScene(scene.id);
                        onNavigate(
                          project.productionType === 'tech_vehicle'
                            ? 'tech_vehicle_studio'
                            : project.productionType === 'ambiance'
                              ? 'ambiance_studio'
                              : 'prompt_builder'
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[11.5px] text-[#D1D5DB] transition-colors"
                    >
                      Abrir escena
                    </button>
                  </div>
                </div>

                {report.issues.length === 0 ? (
                  <div className="flex items-center gap-2 text-[12px] text-[#86EFAC]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Continuidad visual y parámetros técnicos alineados.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className="flex items-start justify-between gap-3 rounded-lg bg-[#0C0E11] border border-white/[0.06] px-3 py-2"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <AlertTriangle
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              issue.severity === 'critical'
                                ? 'text-red-400'
                                : issue.severity === 'warning'
                                  ? 'text-[#E5A93C]'
                                  : 'text-[#7DD3FC]'
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-[12px] font-medium text-[#ECEEF2]">{issue.titleEs}</p>
                            <p className="text-[11px] text-[#9AA2AE]">{issue.detailEs}</p>
                          </div>
                        </div>

                        {issue.canQuickFix && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateScene(scene.id, (prev) =>
                                applyContinuityQuickFix(project, prev, issue.code)
                              );
                              onNotify('success', `Corregido en Esc. ${String(scene.number).padStart(2, '0')}.`);
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11px] font-medium text-[#ECEEF2]"
                          >
                            {issue.fixLabelEs || 'Corregir'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

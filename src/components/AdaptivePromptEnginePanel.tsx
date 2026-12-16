import React from 'react';
import {
  AlertTriangle,
  Info,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { GENERATIVE_MODEL_PROFILE_OPTIONS } from '../data/catalogs';
import { AdaptivePromptResult } from '../services/adaptivePromptEngine';
import {
  AdaptivePromptConfig,
  ConflictResolutionChoice,
  GenerativeModelProfileId,
} from '../types/project';

interface AdaptivePromptEnginePanelProps {
  result: AdaptivePromptResult;
  isApprovedScenePreserved: boolean;
  onUpdateConfig: (patch: Partial<AdaptivePromptConfig>) => void;
  onResolveConflict: (conflictId: string, choice: ConflictResolutionChoice) => void;
}

export const AdaptivePromptEnginePanel: React.FC<AdaptivePromptEnginePanelProps> = ({
  result,
  isApprovedScenePreserved,
  onUpdateConfig,
  onResolveConflict,
}) => {
  const { config, diagnostics } = result;
  const referenceFirstHints = (diagnostics.referenceIntelligence?.diagnostics ?? []).filter(
    (d) => d.id.startsWith('reference_first_hint_')
  );
  const mandatoryWarnings = diagnostics.detectedConflicts.filter(
    (c) => c.severity === 'mandatory_warning'
  );
  const criticalValidationErrors = diagnostics.validationFindings.filter(
    (f) => f.severity === 'error'
  );
  const consistencyWarnings = diagnostics.sceneConsistencyWarnings;

  return (
    <section className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 space-y-3.5">
      {/* Compact Single-Engine Header + Target Model Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#E5A93C] shrink-0" />
            <span className="font-display text-[13.5px] font-semibold text-[#F4F5F7]">
              Motor Reference First
            </span>
          </div>
          <p className="text-[11.5px] text-[#9AA2AE] leading-snug">
            Ordena personajes primero (<span className="font-mono text-[#E5A93C]">#01</span>) y la referencia visual maestra después (<span className="font-mono text-[#E5A93C]">#02+</span>), generando un prompt breve y natural sin competir con tus imágenes.
          </p>
        </div>

        <div>
          <label
            htmlFor="ape-model-profile"
            className="block text-[11.5px] text-[#9AA2AE] mb-1"
          >
            Modelo generativo
          </label>
          <select
            id="ape-model-profile"
            title="Selecciona el generador de imágenes donde vas a usar este prompt"
            value={config.modelProfile}
            onChange={(e) =>
              onUpdateConfig({
                modelProfile: e.target.value as GenerativeModelProfileId,
                promptMode: 'reference_first',
              })
            }
            className="w-full rounded-lg bg-[#14171D] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
          >
            {GENERATIVE_MODEL_PROFILE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {config.modelProfile === 'midjourney' && (
            <p className="text-[10.5px] text-[#6D7580] mt-1 leading-snug">
              Añade automáticamente el parámetro <span className="font-mono text-[#C8CDD5]">--ar</span> al final del prompt.
            </p>
          )}
        </div>
      </div>

      {/* Actionable Practical Hints (only when >3 refs or uncropped wide ref in tight shot) */}
      {referenceFirstHints.length > 0 && (
        <div className="rounded-lg bg-[#1A1510] border border-[#E5A93C]/35 px-3 py-2 space-y-1">
          {referenceFirstHints.map((hint) => (
            <div
              key={hint.id}
              className="flex items-start gap-2 text-[11.5px] text-[#F3D08E] leading-snug"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#E5A93C] shrink-0 mt-0.5" />
              <span>{hint.detailEs}</span>
            </div>
          ))}
        </div>
      )}

      {/* Approved Scene Protection Notice */}
      {isApprovedScenePreserved && (
        <div className="rounded-lg bg-[#121916] border border-[#22C55E]/30 px-3 py-2 text-[11.5px] text-[#A7F3D0] leading-snug">
          Esta escena está aprobada y conserva su prompt guardado. Pulsa{' '}
          <strong className="font-semibold text-white">Generar prompt</strong> solo si deseas reemplazarlo.
        </div>
      )}

      {/* Scene vs Stored Prompt Differences (only if non-empty) */}
      {consistencyWarnings.length > 0 && (
        <div className="rounded-lg bg-[#141720] border border-[#60A5FA]/35 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#93C5FD]">
            <Info className="w-4 h-4 shrink-0 text-[#60A5FA]" />
            <span>
              Cambios en la escena pendientes de reflejar en el prompt guardado ({consistencyWarnings.length})
            </span>
          </div>
          {consistencyWarnings.map((w) => (
            <p key={w.id} className="text-[11px] text-[#9AA2AE] leading-snug">
              <span className="text-[#ECEEF2] font-medium">[{w.fieldLabelEs}]</span> {w.descriptionEs}
            </p>
          ))}
        </div>
      )}

      {/* Mandatory Conflicts (only if an actual contradiction needs user choice) */}
      {mandatoryWarnings.length > 0 && (
        <div className="rounded-lg bg-[#1A1410] border border-[#E5A93C]/45 p-3 space-y-2">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F4C874]">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#E5A93C]" />
            <span>
              {mandatoryWarnings.length} conflicto{mandatoryWarnings.length === 1 ? '' : 's'} por resolver
            </span>
          </div>
          <div className="space-y-2">
            {mandatoryWarnings.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-md bg-[#12100E] border border-white/[0.07] p-2.5 space-y-1.5"
              >
                <div className="text-[12px] font-medium text-[#ECEEF2]">
                  {conflict.titleEs}
                </div>
                <p className="text-[11px] text-[#9AA2AE] leading-snug">
                  {conflict.descriptionEs}
                </p>
                {conflict.resolvable && conflict.options && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {conflict.options.map((opt) => {
                      const selected = conflict.selectedChoice === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          title={opt.labelEs}
                          onClick={() => onResolveConflict(conflict.id, opt.value)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            selected
                              ? 'bg-[#E5A93C]/20 border-[#E5A93C] text-[#F4C874]'
                              : 'bg-[#181B22] border-white/[0.1] text-[#C8CDD5] hover:text-white'
                          }`}
                        >
                          {opt.labelEs}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Critical Semantic Integrity Errors (only if any negation was ever lost) */}
      {criticalValidationErrors.length > 0 && (
        <div className="rounded-lg bg-[#1D1214] border border-[#F87171]/45 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#FCA5A5]">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#F87171]" />
            <span>
              {criticalValidationErrors.length} error
              {criticalValidationErrors.length === 1 ? '' : 'es'} de integridad semántica
            </span>
          </div>
          {criticalValidationErrors.map((err) => (
            <p key={err.id} className="text-[11px] text-[#FCA5A5]/90 leading-snug">
              <strong className="text-[#FEE2E2]">{err.titleEs}:</strong> {err.detailEs}
            </p>
          ))}
        </div>
      )}
    </section>
  );
};

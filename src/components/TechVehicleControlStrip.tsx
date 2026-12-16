import React, { useState } from 'react';
import { Bike, Car, Layers, Link2, RotateCcw, RotateCw } from 'lucide-react';
import { Project, TechVehicleSubtype } from '../types/project';

interface TechVehicleControlStripProps {
  project: Project;
  onChangeSubtype: (subtype: TechVehicleSubtype) => void;
  onApplyMasterTemplate: (subtype: TechVehicleSubtype) => void;
  onSyncStoryboardContinuity: () => void;
  onResetFromScratch?: (subtype: TechVehicleSubtype) => void;
}

export const TechVehicleControlStrip: React.FC<TechVehicleControlStripProps> = ({
  project,
  onChangeSubtype,
  onApplyMasterTemplate,
  onSyncStoryboardContinuity,
  onResetFromScratch,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  if (project.productionType !== 'tech_vehicle') return null;

  const activeSubtype: TechVehicleSubtype = project.vehicleSubtype ?? 'motorcycle';
  const loadedSceneNumbers = project.scenes
    .filter((s) => s.versions && s.versions.length > 0)
    .map((s) => s.number)
    .sort((a, b) => a - b);

  return (
    <div className="rounded-xl border border-[#22D3EE]/25 bg-[#11151B] p-3.5 lg:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Dedicated Vehicle Type Switcher: Motocicleta vs Automóvil */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#67E8F9]">
            Tipo de vehículo
          </span>
          <div
            role="group"
            aria-label="Selector de tipo de vehículo"
            className="inline-flex rounded-lg bg-[#0B0C0E] p-1 border border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => onChangeSubtype('motorcycle')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                activeSubtype === 'motorcycle'
                  ? 'bg-[#22D3EE] text-[#081014]'
                  : 'text-[#A0A8B6] hover:text-[#F4F5F7]'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              <span>Motocicleta</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSubtype('car')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                activeSubtype === 'car'
                  ? 'bg-[#22D3EE] text-[#081014]'
                  : 'text-[#A0A8B6] hover:text-[#F4F5F7]'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>Automóvil</span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#9AA2AE] px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.06]">
            <RotateCw className="w-3 h-3 text-[#22D3EE]" />
            <span>Cámara speed-ramp + Órbita · Vehículo inmóvil · 9:16 · Sin audio</span>
          </span>
        </div>

        {/* 1-click Template, Storyboard Continuity & Clean Reset Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onApplyMasterTemplate(activeSubtype)}
            title="Aplica la estructura oficial de 8 escenas (01 Órbita héroe -> 08 Órbita elevada) en hangar blanco R&D vacío con coreografía energética speed-ramp y vehículo 100% inmóvil sin borrar tus imágenes cargadas"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#19222C] hover:bg-[#22303F] border border-[#22D3EE]/35 text-[#CFFAFE] text-[12px] font-medium transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#22D3EE]" />
            <span>
              Aplicar plantilla 8 esc. ({activeSubtype === 'car' ? 'Auto' : 'Moto'})
            </span>
          </button>

          <button
            type="button"
            onClick={onSyncStoryboardContinuity}
            disabled={loadedSceneNumbers.length === 0}
            title="Encadena automáticamente todas las imágenes cargadas en el Storyboard (Hero Esc. 01, Consola Esc. 04/05/06, Frente 02->07 y Trasera 03->08) para mantener continuidad exacta"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#34D399]/15 hover:bg-[#34D399]/25 border border-[#34D399]/40 text-[#A7F3D0] text-[12px] font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Link2 className="w-3.5 h-3.5 text-[#34D399]" />
            <span>
              Sincronizar continuidad Storyboard ({loadedSceneNumbers.length}/{project.scenes.length})
            </span>
          </button>

          {onResetFromScratch &&
            (confirmingReset ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2A1417] border border-[#F87171]/45">
                <span className="text-[11.5px] text-[#FECACA] font-medium">
                  ¿Borrar todas las refs e imágenes?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingReset(false);
                    onResetFromScratch(activeSubtype);
                  }}
                  className="px-2 py-0.5 rounded bg-[#EF4444] hover:bg-[#DC2626] text-white text-[11px] font-semibold transition-colors"
                >
                  Sí, reiniciar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[#E5E7EB] text-[11px] font-medium transition-colors"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                title="Elimina todas las referencias y versiones del Storyboard y reinicia las 8 escenas limpias desde la Escena 01 en hangar blanco vacío"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F1518] hover:bg-[#2E191E] border border-[#F87171]/35 text-[#FCA5A5] text-[12px] font-medium transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#F87171]" />
                <span>Empezar de cero</span>
              </button>
            ))}
        </div>
      </div>

      <p className="text-[11.5px] text-[#8E96A4] leading-relaxed">
        {loadedSceneNumbers.length > 0 ? (
          <>
            <span className="text-[#34D399] font-medium">Continuidad activa:</span>{' '}
            {loadedSceneNumbers.map((n) => `Esc. ${String(n).padStart(2, '0')}`).join(', ')}{' '}
            cargadas en el Storyboard se enlazan automáticamente entre escenas hermanas (Hero 01 → 02–08 · Interior 04 ↔ Consola 05 ↔{' '}
            {activeSubtype === 'car' ? 'Volante 06' : 'Manubrio 06'} · Adelante 02 → Llanta 07 · Atrás 03 → Arriba atrás 08).
          </>
        ) : (
          <>
            Hangar blanco R&D completamente vacío (sin otros vehículos al fondo). Sube tus referencias o la primera imagen en <span className="text-[#ECEEF2]">Escena 01</span> y el Storyboard encadenará automáticamente la continuidad para las demás escenas.
          </>
        )}
      </p>
    </div>
  );
};

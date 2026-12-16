import React, { useEffect, useState } from 'react';
import { Cpu, Film, Loader2, Lock, Plus, Sparkles, Trash2, Unlock, Waves } from 'lucide-react';
import { AMBIANCE_DIRECTOR_TEMPLATE } from '../data/ambianceTemplate';
import { getStudioAppMeta } from '../data/studioApps';
import { TECH_VEHICLE_DIRECTOR_TEMPLATE } from '../data/techVehicleTemplate';
import {
  createDefaultLockedDna,
  DNA_STYLE_PRESETS,
  VISUAL_DNA_FIELDS,
} from '../data/catalogs';
import {
  AspectRatioId,
  ColorSwatch,
  Project,
  ProjectProductionType,
  TechVehicleSubtype,
  VisualDnaFieldKey,
} from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { VoiceDictationButton } from './VoiceDictationButton';

interface VisualDnaViewProps {
  project: Project;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onUpdateProject: (updater: (prev: Project) => Project) => void;
  onGenerateScenesFromDna: (options: {
    sceneCount: number;
    aspectRatio: AspectRatioId;
    mode: 'replace' | 'append';
    productionType: ProjectProductionType;
    vehicleSubtype?: TechVehicleSubtype;
    extraDirection: string;
  }) => Promise<boolean>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const GROUPS: {
  id: 'identity' | 'world' | 'color_light' | 'camera_rules';
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'identity',
    title: 'Identidad artística y época',
    subtitle: 'Estilo fundamental, género visual y periodo histórico o ficticio.',
  },
  {
    id: 'world',
    title: 'Construcción de mundo y diseño',
    subtitle: 'Arquitectura, personajes, entornos y materialidad táctil.',
  },
  {
    id: 'color_light',
    title: 'Color, iluminación y atmósfera',
    subtitle: 'Paleta HEX maestra, etalonaje, contraste, dirección lumínica y densidad atmosférica.',
  },
  {
    id: 'camera_rules',
    title: 'Tratamiento visual y restricciones',
    subtitle: 'Textura del soporte, carácter óptico o pictórico y reglas negativas globales.',
  },
];

function normalizeHex(input: string): string {
  const cleaned = input.trim().replace(/[^0-9a-fA-F#]/g, '');
  if (!cleaned.startsWith('#')) return `#${cleaned.slice(0, 6)}`;
  return cleaned.slice(0, 7);
}

export const VisualDnaView: React.FC<VisualDnaViewProps> = ({
  project,
  inspectorOpen,
  onCloseInspector,
  onUpdateProject,
  onGenerateScenesFromDna,
  onNotify,
}) => {
  const dna = project.visualDna;
  const locked = project.lockedDna;
  const genProductionType: ProjectProductionType = project.productionType ?? 'narrative';
  const appMeta = getStudioAppMeta(genProductionType);
  const activeVehicleSubtype: TechVehicleSubtype = project.vehicleSubtype ?? 'motorcycle';
  const filteredPresets = DNA_STYLE_PRESETS.filter((preset) =>
    genProductionType === 'tech_vehicle'
      ? preset.id === 'tech_vehicle_sony_hyperreal' || preset.id === 'blank_custom'
      : preset.id !== 'tech_vehicle_sony_hyperreal'
  );

  const [genPanelOpen, setGenPanelOpen] = useState(false);
  const [genCount, setGenCount] = useState(8);
  const [genAspect, setGenAspect] = useState<AspectRatioId>(
    genProductionType === 'tech_vehicle' ? '9:16' : project.scenes[0]?.aspectRatio ?? '9:16'
  );
  const [genDirection, setGenDirection] = useState('');
  const [genBusy, setGenBusy] = useState(false);

  useEffect(() => {
    setGenAspect(
      genProductionType === 'tech_vehicle' ? '9:16' : project.scenes[0]?.aspectRatio ?? '9:16'
    );
  }, [project.id, genProductionType]);

  const lockedCount = Object.values(locked).filter(Boolean).length;
  const hasExistingContent =
    project.scenes.length > 1 ||
    Boolean(project.scenes[0]?.narrativeDescription?.trim()) ||
    Boolean(project.scenes[0]?.versions?.length);

  const handleTriggerGenerateScenes = async (mode: 'replace' | 'append') => {
    if (genBusy) return;
    setGenBusy(true);
    try {
      const ok = await onGenerateScenesFromDna({
        sceneCount: genCount,
        aspectRatio: genProductionType === 'tech_vehicle' ? '9:16' : genAspect,
        mode,
        productionType: genProductionType,
        ...(genProductionType === 'tech_vehicle'
          ? { vehicleSubtype: activeVehicleSubtype }
          : {}),
        extraDirection: genDirection.trim(),
      });
      if (ok) {
        setGenPanelOpen(false);
        setGenDirection('');
      }
    } finally {
      setGenBusy(false);
    }
  };

  const toggleLock = (key: VisualDnaFieldKey) => {
    onUpdateProject((prev) => ({
      ...prev,
      lockedDna: {
        ...prev.lockedDna,
        [key]: !prev.lockedDna[key],
      },
      updatedAt: Date.now(),
    }));
  };

  const setAllLocks = (value: boolean) => {
    onUpdateProject((prev) => ({
      ...prev,
      lockedDna: createDefaultLockedDna(value),
      updatedAt: Date.now(),
    }));
    onNotify(
      'info',
      value
        ? 'Todos los atributos de ADN visual han sido bloqueados.'
        : 'Todos los atributos de ADN visual han sido desbloqueados.'
    );
  };

  const updateTextField = (key: Exclude<VisualDnaFieldKey, 'colorPalette'>, value: string) => {
    if (locked[key]) return;
    onUpdateProject((prev) => ({
      ...prev,
      visualDna: {
        ...prev.visualDna,
        [key]: value,
      },
      updatedAt: Date.now(),
    }));
  };

  const updateSwatch = (swatchId: string, patch: Partial<ColorSwatch>) => {
    if (locked.colorPalette) return;
    onUpdateProject((prev) => ({
      ...prev,
      visualDna: {
        ...prev.visualDna,
        colorPalette: prev.visualDna.colorPalette.map((s) =>
          s.id === swatchId ? { ...s, ...patch } : s
        ),
      },
      updatedAt: Date.now(),
    }));
  };

  const addSwatch = () => {
    if (locked.colorPalette) return;
    const nextSwatch: ColorSwatch = {
      id: `sw_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: 'Nuevo tono',
      hex: '#6B7280',
      usage: 'Acento o superficie',
    };
    onUpdateProject((prev) => ({
      ...prev,
      visualDna: {
        ...prev.visualDna,
        colorPalette: [...prev.visualDna.colorPalette, nextSwatch],
      },
      updatedAt: Date.now(),
    }));
  };

  const removeSwatch = (swatchId: string) => {
    if (locked.colorPalette) return;
    onUpdateProject((prev) => ({
      ...prev,
      visualDna: {
        ...prev.visualDna,
        colorPalette: prev.visualDna.colorPalette.filter((s) => s.id !== swatchId),
      },
      updatedAt: Date.now(),
    }));
  };

  const applyPresetToUnlocked = (presetId: string) => {
    const preset = DNA_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    let skippedLocked = 0;

    onUpdateProject((prev) => {
      const nextDna = { ...prev.visualDna };
      (Object.keys(preset.dna) as VisualDnaFieldKey[]).forEach((key) => {
        if (prev.lockedDna[key]) {
          skippedLocked += 1;
          return;
        }
        if (key === 'colorPalette') {
          nextDna.colorPalette = preset.dna.colorPalette.map((s, idx) => ({
            ...s,
            id: `sw_${Date.now()}_${idx}`,
          }));
        } else {
          nextDna[key] = preset.dna[key];
        }
      });
      return {
        ...prev,
        visualDna: nextDna,
        updatedAt: Date.now(),
      };
    });

    onNotify(
      'success',
      skippedLocked > 0
        ? `Plantilla "${preset.name}" aplicada. Se respetaron ${skippedLocked} atributos bloqueados.`
        : `Plantilla "${preset.name}" aplicada al ADN visual.`
    );
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Main Form Workspace */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="pb-5 border-b border-white/[0.08] flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-[22px] font-semibold text-[#F4F5F7]">
                Identidad visual maestra
              </h2>
              <p className="text-[13px] text-[#9AA2AE] mt-1 max-w-2xl">
                Configura cualquier estilo artístico, época o universo visual. Los atributos bloqueados permanecen inalterables entre escenas hasta que los desbloquees manualmente.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-[12px] font-mono tabular-nums text-[#E5A93C]">
                {lockedCount} de 15 bloqueados
              </div>
              <button
                type="button"
                onClick={() => setGenPanelOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Autocompletar 8 escenas</span>
              </button>
            </div>
          </div>

          {/* Generate 8 Scenes Directly From Established Visual DNA */}
          {genPanelOpen && (
            <section className="rounded-xl bg-[#13161C] border border-[#E5A93C]/35 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-[15px] font-semibold text-[#F4F5F7] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#E5A93C]" />
                    <span>Generar secuencia completa desde este ADN visual</span>
                  </h3>
                  <p className="text-[12px] text-[#9AA2AE] mt-1">
                    {genProductionType === 'ambiance'
                      ? 'Plantilla Maestra Ambiance (Escenas 00–08): conserva Escena 00 como clon en loop fijo y estructura 01–08 (detalles de referencia, POV sendero inédito, contrapicado ADN, paisaje ADN, horizonte estático y gran plano general) adaptable a cualquier temática.'
                      : genProductionType === 'tech_vehicle'
                        ? 'Modo Vehículos Hi-Tech × Sony (9:16 · Hiperrealista · Sin audio): fusiona automáticamente tus referencias de Vehículo (auto/moto) y Producto Sony en 8 planos de exhibición y macro mecánico en hangar industrial.'
                        : 'Modo Narración continua: leerá tu ADN visual, paleta HEX y concepto para crear un arco dramático continuo con encuadre, luz y dirección de animación Veo.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={genBusy}
                  onClick={() => setGenPanelOpen(false)}
                  className="text-[12px] text-[#9AA2AE] hover:text-white"
                >
                  Cerrar
                </button>
              </div>

              <div className="rounded-lg bg-[#0D0F12] border border-white/[0.08] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F4F5F7]">
                  {genProductionType === 'ambiance' ? (
                    <Waves className="w-3.5 h-3.5 text-[#38BDF8]" />
                  ) : genProductionType === 'tech_vehicle' ? (
                    <Cpu className="w-3.5 h-3.5 text-[#34D399]" />
                  ) : (
                    <Film className="w-3.5 h-3.5 text-[#E5A93C]" />
                  )}
                  <span>App activa: {appMeta.name}</span>
                </div>
                <span className="text-[11px] font-mono text-[#7D8590]">
                  {appMeta.badge}
                </span>
              </div>

              {genProductionType === 'tech_vehicle' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={genBusy}
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        vehicleSubtype: 'motorcycle',
                        updatedAt: Date.now(),
                      }))
                    }
                    className={`text-left rounded-lg border p-2.5 transition-colors disabled:opacity-50 ${
                      activeVehicleSubtype === 'motorcycle'
                        ? 'bg-[#34D399]/12 border-[#34D399]/65 text-[#F4F5F7]'
                        : 'bg-[#0D0F12] border-white/[0.08] text-[#B8BFC9] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="text-[12px] font-semibold">
                      Moto Hi-Tech (Toda cerrada)
                    </div>
                    <p className="text-[11px] text-[#8D96A3] mt-0.5 leading-snug">
                      Carenado monocasco 100% sellado de punta a cola · Cero prompts de auto.
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={genBusy}
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        vehicleSubtype: 'car',
                        updatedAt: Date.now(),
                      }))
                    }
                    className={`text-left rounded-lg border p-2.5 transition-colors disabled:opacity-50 ${
                      activeVehicleSubtype === 'car'
                        ? 'bg-[#34D399]/12 border-[#34D399]/65 text-[#F4F5F7]'
                        : 'bg-[#0D0F12] border-white/[0.08] text-[#B8BFC9] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="text-[12px] font-semibold">
                      Auto Hi-Tech (Todo cerrado)
                    </div>
                    <p className="text-[11px] text-[#8D96A3] mt-0.5 leading-snug">
                      Carrocería monolítica cerrada con cabina oscura al ras · Cero prompts de moto.
                    </p>
                  </button>
                </div>
              )}

              {genProductionType === 'ambiance' && (
                <div className="rounded-lg bg-[#0D131A] border border-[#38BDF8]/20 px-3 py-2.5 space-y-1.5">
                  <div className="text-[11px] font-medium text-[#7DD3FC]">
                    Estructura Maestra Ambiance (Escena 00 + 8 escenas)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-1 text-[11px] text-[#9AA2AE]">
                    {AMBIANCE_DIRECTOR_TEMPLATE.map((slot) => (
                      <div key={slot.id} className="truncate">
                        <span className="font-mono text-[#38BDF8] mr-1">
                          {String(slot.number).padStart(2, '0')}
                        </span>
                        <span>{slot.shortLabelEs}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {genProductionType === 'tech_vehicle' && (
                <div className="rounded-lg bg-[#0D1714] border border-[#34D399]/25 px-3 py-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#6EE7B7]">
                    <span>Plantilla Maestra Vehículos Hi-Tech × Sony (Escenas 01 → 08)</span>
                    <span className="font-mono text-[10px] text-[#34D399]">9:16 · HIPERREALISTA · SIN AUDIO</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-1 text-[11px] text-[#9AA2AE]">
                    {TECH_VEHICLE_DIRECTOR_TEMPLATE.map((slot) => (
                      <div key={slot.id} className="truncate">
                        <span className="font-mono text-[#34D399] mr-1">
                          {String(slot.number).padStart(2, '0')}
                        </span>
                        <span>{slot.shortLabelEs}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9AA2AE] mb-1">
                    Número de escenas
                  </label>
                  <select
                    value={genCount}
                    disabled={genBusy}
                    onChange={(e) => setGenCount(Number(e.target.value))}
                    className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                  >
                    <option value={4}>4 escenas</option>
                    <option value={6}>6 escenas</option>
                    <option value={8}>8 escenas (recomendado)</option>
                    <option value={10}>10 escenas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA2AE] mb-1">
                    Relación de aspecto
                  </label>
                  {genProductionType === 'tech_vehicle' ? (
                    <div className="w-full rounded-lg bg-[#0D0F12] border border-[#34D399]/35 px-3 py-2 text-[12px] text-[#6EE7B7] font-medium">
                      9:16 Vertical · Sin audio
                    </div>
                  ) : (
                    <select
                      value={genAspect}
                      disabled={genBusy}
                      onChange={(e) => setGenAspect(e.target.value as AspectRatioId)}
                      className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                    >
                      <option value="9:16">9:16 Vertical (Shorts)</option>
                      <option value="16:9">16:9 Panorámico</option>
                      <option value="4:5">4:5 Editorial</option>
                      <option value="1:1">1:1 Cuadrado</option>
                      <option value="2.39:1">2.39:1 Cinemascope</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[12px] text-[#9AA2AE]">
                    {genProductionType === 'ambiance'
                      ? 'Paisajes o sensaciones deseadas (opcional — puedes dictarlo)'
                      : genProductionType === 'tech_vehicle'
                        ? 'Enfoque de fusión Vehículo × Sony (opcional — puedes dictarlo)'
                        : 'Guía narrativa adicional (opcional — puedes dictarla)'}
                  </label>
                  <VoiceDictationButton
                    compact
                    disabled={genBusy}
                    onTranscript={(text) =>
                      setGenDirection((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
                    }
                    onNotify={onNotify}
                  />
                </div>
                <textarea
                  rows={2}
                  disabled={genBusy}
                  value={genDirection}
                  onChange={(e) => setGenDirection(e.target.value)}
                  placeholder={
                    genProductionType === 'ambiance'
                      ? 'Ej. Enfatiza lluvia de neón y reflejos en asfalto, o luz dorada entre columnas de piedra, o brisa nocturna en la costa (opcional)...'
                      : genProductionType === 'tech_vehicle'
                        ? 'Ej. Integra los diales y rejillas mate de audífonos Sony WH-1000XM en el carenado y tablero, con escapes de titanio y hangar de concreto...'
                        : 'Ej. Empieza con un plano general silencioso, incluye 2 inserts macro de materiales y termina con un giro visual...'
                  }
                  className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {hasExistingContent ? (
                  <>
                    <button
                      type="button"
                      disabled={genBusy}
                      onClick={() => void handleTriggerGenerateScenes('replace')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A1D24] hover:bg-[#281A1D] border border-white/[0.1] hover:border-[#F87171]/40 text-[12px] text-[#C8CDD5] hover:text-[#FCA5A5] transition-colors disabled:opacity-50"
                    >
                      <span>Reemplazar las {project.scenes.length} actuales</span>
                    </button>
                    <button
                      type="button"
                      disabled={genBusy}
                      onClick={() => void handleTriggerGenerateScenes('append')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors disabled:opacity-60"
                    >
                      {genBusy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Generando {genCount} escenas…</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Añadir {genCount} escenas al final</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={genBusy}
                    onClick={() => void handleTriggerGenerateScenes('replace')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors disabled:opacity-60"
                  >
                    {genBusy ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Generando {genCount} escenas…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generar {genCount} escenas ahora</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </section>
          )}

          {GROUPS.map((group) => {
            const fields = VISUAL_DNA_FIELDS.filter((f) => f.group === group.id);
            return (
              <section key={group.id} className="space-y-4">
                <div>
                  <h3 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
                    {group.title}
                  </h3>
                  <p className="text-[12px] text-[#7D8590] mt-0.5">{group.subtitle}</p>
                </div>

                <div className="space-y-3.5">
                  {fields.map((field) => {
                    const isLocked = locked[field.key];

                    if (field.key === 'colorPalette') {
                      return (
                        <div
                          key={field.key}
                          className={`rounded-xl p-4 border transition-colors ${
                            isLocked
                              ? 'bg-[#111317] border-[#E5A93C]/35'
                              : 'bg-[#12151A] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div>
                              <div className="text-[13px] font-medium text-[#ECEEF2]">
                                {field.label}
                              </div>
                              <p className="text-[12px] text-[#7D8590] mt-0.5">{field.helper}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleLock('colorPalette')}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                                isLocked
                                  ? 'bg-[#E5A93C]/15 border-[#E5A93C]/45 text-[#F4C874]'
                                  : 'bg-[#171A20] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                              }`}
                            >
                              {isLocked ? (
                                <>
                                  <Lock className="w-3 h-3" />
                                  <span>Bloqueado</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3 h-3" />
                                  <span>Editable</span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* Swatches List */}
                          <div className="space-y-2.5">
                            {dna.colorPalette.map((swatch) => (
                              <div
                                key={swatch.id}
                                className="grid grid-cols-1 sm:grid-cols-[auto_110px_1fr_1fr_auto] items-center gap-2.5 p-2 rounded-lg bg-[#0D0F12] border border-white/[0.06]"
                              >
                                <input
                                  type="color"
                                  disabled={isLocked}
                                  value={/^#[0-9A-Fa-f]{6}$/.test(swatch.hex) ? swatch.hex : '#666666'}
                                  onChange={(e) =>
                                    updateSwatch(swatch.id, {
                                      hex: e.target.value.toUpperCase(),
                                    })
                                  }
                                  aria-label={`Selector de color ${swatch.name}`}
                                  className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/[0.15] disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  value={swatch.hex}
                                  onChange={(e) =>
                                    updateSwatch(swatch.id, {
                                      hex: normalizeHex(e.target.value).toUpperCase(),
                                    })
                                  }
                                  placeholder="#000000"
                                  className="font-mono text-[12px] uppercase rounded-md bg-[#15181D] border border-white/[0.08] px-2.5 py-1.5 text-[#ECEEF2] disabled:opacity-60 focus:outline-none focus:border-[#E5A93C]"
                                />
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  value={swatch.name}
                                  onChange={(e) =>
                                    updateSwatch(swatch.id, { name: e.target.value })
                                  }
                                  placeholder="Nombre del color"
                                  className="text-[12px] rounded-md bg-[#15181D] border border-white/[0.08] px-2.5 py-1.5 text-[#ECEEF2] disabled:opacity-60 focus:outline-none focus:border-[#E5A93C]"
                                />
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  value={swatch.usage}
                                  onChange={(e) =>
                                    updateSwatch(swatch.id, { usage: e.target.value })
                                  }
                                  placeholder="Uso (ej. sombras, piel, luz)"
                                  className="text-[12px] rounded-md bg-[#15181D] border border-white/[0.08] px-2.5 py-1.5 text-[#C8CDD5] disabled:opacity-60 focus:outline-none focus:border-[#E5A93C]"
                                />
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  onClick={() => removeSwatch(swatch.id)}
                                  title="Quitar color"
                                  className="p-1.5 rounded-md text-[#7D8590] hover:text-[#F87171] hover:bg-white/[0.05] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {!isLocked && (
                            <button
                              type="button"
                              onClick={addSwatch}
                              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181B21] hover:bg-[#21252E] border border-white/[0.09] text-[12px] text-[#ECEEF2] transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5 text-[#E5A93C]" />
                              <span>Añadir color HEX</span>
                            </button>
                          )}
                        </div>
                      );
                    }

                    const fieldValue = dna[field.key];
                    return (
                      <div
                        key={field.key}
                        className={`rounded-xl p-4 border transition-colors ${
                          isLocked
                            ? 'bg-[#111317] border-[#E5A93C]/35'
                            : 'bg-[#12151A] border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <label
                              htmlFor={`dna-${field.key}`}
                              className="text-[13px] font-medium text-[#ECEEF2]"
                            >
                              {field.label}
                            </label>
                            <p className="text-[11px] text-[#7D8590] mt-0.5">{field.helper}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleLock(field.key)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                              isLocked
                                ? 'bg-[#E5A93C]/15 border-[#E5A93C]/45 text-[#F4C874]'
                                : 'bg-[#171A20] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                            }`}
                          >
                            {isLocked ? (
                              <>
                                <Lock className="w-3 h-3" />
                                <span>Bloqueado</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3 h-3" />
                                <span>Editable</span>
                              </>
                            )}
                          </button>
                        </div>

                        {field.multiline ? (
                          <textarea
                            id={`dna-${field.key}`}
                            rows={2}
                            readOnly={isLocked}
                            value={fieldValue}
                            onChange={(e) =>
                              updateTextField(
                                field.key as Exclude<VisualDnaFieldKey, 'colorPalette'>,
                                e.target.value
                              )
                            }
                            placeholder={field.placeholder}
                            className={`w-full rounded-lg border px-3 py-2 text-[13px] leading-relaxed resize-y focus:outline-none transition-colors ${
                              isLocked
                                ? 'bg-[#0C0E11] border-white/[0.05] text-[#B8BFC9] cursor-not-allowed'
                                : 'bg-[#0D0F12] border-white/[0.1] text-[#ECEEF2] placeholder:text-[#555D68] focus:border-[#E5A93C]'
                            }`}
                          />
                        ) : (
                          <input
                            id={`dna-${field.key}`}
                            type="text"
                            readOnly={isLocked}
                            value={fieldValue}
                            onChange={(e) =>
                              updateTextField(
                                field.key as Exclude<VisualDnaFieldKey, 'colorPalette'>,
                                e.target.value
                              )
                            }
                            placeholder={field.placeholder}
                            className={`w-full rounded-lg border px-3 py-2 text-[13px] focus:outline-none transition-colors ${
                              isLocked
                                ? 'bg-[#0C0E11] border-white/[0.05] text-[#B8BFC9] cursor-not-allowed'
                                : 'bg-[#0D0F12] border-white/[0.1] text-[#ECEEF2] placeholder:text-[#555D68] focus:border-[#E5A93C]'
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Contextual Right Inspector */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Control de bloqueos"
      >
          <div>
            <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
              Control de bloqueos
            </h3>
            <p className="text-[12px] text-[#7D8590] mt-1 leading-relaxed">
              Los parámetros bloqueados se inyectan como invariantes obligatorios en todos los prompts de escena y animación.
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                type="button"
                onClick={() => setAllLocks(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#181B21] hover:bg-[#20242C] border border-white/[0.09] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>Bloquear todo</span>
              </button>
              <button
                type="button"
                onClick={() => setAllLocks(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#181B21] hover:bg-[#20242C] border border-white/[0.09] text-[12px] text-[#C8CDD5] transition-colors"
              >
                <Unlock className="w-3.5 h-3.5 text-[#9AA2AE]" />
                <span>Desbloquear</span>
              </button>
            </div>
          </div>

          {/* Live Color Swatch Strip */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="text-[12px] font-medium text-[#C8CDD5]">
              Resumen de paleta activa
            </div>
            {dna.colorPalette.length > 0 ? (
              <div className="flex h-8 rounded-lg overflow-hidden border border-white/[0.1]">
                {dna.colorPalette.map((s) => (
                  <div
                    key={s.id}
                    title={`${s.name} (${s.hex})`}
                    style={{ backgroundColor: s.hex }}
                    className="flex-1"
                  />
                ))}
              </div>
            ) : (
              <div className="text-[12px] text-[#7D8590]">Sin colores configurados.</div>
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-[#9AA2AE]">
              {dna.colorPalette.map((s) => (
                <span key={s.id}>{s.hex.toUpperCase()}</span>
              ))}
            </div>
          </div>

          {/* Multi-genre Optional Starting Templates */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div>
              <div className="text-[12px] font-medium text-[#C8CDD5]">
                Plantillas de partida (multigénero)
              </div>
              <p className="text-[11px] text-[#7D8590] mt-0.5 leading-snug">
                Solo reemplazan campos desbloqueados. Puedes combinar o editar libremente cualquier estética.
              </p>
            </div>
            <div className="space-y-2">
              {filteredPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPresetToUnlocked(preset.id)}
                  className="w-full text-left p-3 rounded-lg bg-[#14171C] hover:bg-[#1B1F26] border border-white/[0.07] hover:border-white/[0.15] transition-colors"
                >
                  <div className="text-[12px] font-medium text-[#ECEEF2]">{preset.name}</div>
                  <div className="text-[11px] text-[#7D8590] mt-0.5 leading-snug">
                    {preset.summary}
                  </div>
                </button>
              ))}
            </div>
          </div>
      </InspectorPanel>
    </div>
  );
};

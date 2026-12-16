import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  FileJson,
  Film,
  FolderArchive,
  FolderOpen,
  Grid2x2,
  ImagePlus,
  Images,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import { AMBIANCE_DIRECTOR_TEMPLATE } from '../data/ambianceTemplate';
import { DNA_STYLE_PRESETS } from '../data/catalogs';
import {
  getStudioAppMeta,
  STUDIO_APPS,
  StudioAppId,
} from '../data/studioApps';
import {
  applySonyProductNameToTechVehicleVisualDna,
  resolveTechVehicleSonyProductName,
  TECH_VEHICLE_DIRECTOR_TEMPLATE,
} from '../data/techVehicleTemplate';
import { prepareVisionDataUrl } from '../services/geminiClient';
import { readFileAsDataUrl } from '../services/storage';
import {
  AspectRatioId,
  Project,
  ProjectProductionType,
  TechVehicleSubtype,
} from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { ResilientImage } from './ResilientImage';
import { formatDuration } from './Sidebar';
import { VoiceDictationButton } from './VoiceDictationButton';

export interface CreateProjectWithAiInput {
  name: string;
  description: string;
  creativeConcept: string;
  presetId: string;
  productionType: ProjectProductionType;
  vehicleSubtype?: TechVehicleSubtype;
  aspectRatio: AspectRatioId;
  sceneCount: number;
  styleImages: Array<{
    name: string;
    dataUrl: string;
    slotRole?: 'vehicle' | 'sony_product';
  }>;
}

interface ProjectsViewProps {
  activeAppId: StudioAppId;
  totalProjectCount: number;
  projects: Project[];
  activeProject: Project | null;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onOpenAppHub: () => void;
  onSelectProject: (projectId: string) => void;
  onMoveProjectToApp: (projectId: string, targetApp: StudioAppId) => void;
  onCreateProject: (data: {
    name: string;
    description: string;
    creativeConcept: string;
    presetId: string;
    productionType: ProjectProductionType;
    vehicleSubtype?: TechVehicleSubtype;
  }) => void;
  onCreateProjectWithAi: (data: CreateProjectWithAiInput) => Promise<boolean>;
  onUpdateProject: (updater: (prev: Project) => Project) => void;
  onRenameProject?: (newName: string, projectId?: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onExportProject: (project: Project) => void;
  onImportProjectFile: (file: File) => void;
  backupBusy: boolean;
  onExportFullBackup: () => void;
  onExportFullBackupJson: () => void;
  onTriggerImportFullBackup: () => void;
  onManualSave: () => void;
  onOpenSection: (section: 'references' | 'dna' | 'scene_director') => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  activeAppId,
  totalProjectCount,
  projects,
  activeProject,
  inspectorOpen,
  onCloseInspector,
  onOpenAppHub,
  onSelectProject,
  onMoveProjectToApp,
  onCreateProject,
  onCreateProjectWithAi,
  onUpdateProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportProject,
  onImportProjectFile,
  backupBusy,
  onExportFullBackup,
  onExportFullBackupJson,
  onTriggerImportFullBackup,
  onManualSave,
  onOpenSection,
  onNotify,
}) => {
  const appMeta = getStudioAppMeta(activeAppId);
  const newProductionType: ProjectProductionType = activeAppId;

  const availablePresets = DNA_STYLE_PRESETS.filter((preset) =>
    activeAppId === 'tech_vehicle'
      ? preset.id === 'tech_vehicle_sony_hyperreal' || preset.id === 'blank_custom'
      : preset.id !== 'tech_vehicle_sony_hyperreal'
  );

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newConcept, setNewConcept] = useState('');
  const [newPresetId, setNewPresetId] = useState(
    activeAppId === 'tech_vehicle' ? 'tech_vehicle_sony_hyperreal' : 'blank_custom'
  );
  const [newVehicleSubtype, setNewVehicleSubtype] =
    useState<TechVehicleSubtype>('motorcycle');
  const [newAspectRatio, setNewAspectRatio] = useState<AspectRatioId>(
    appMeta.defaultAspectRatio
  );
  const [newSceneCount, setNewSceneCount] = useState<number>(appMeta.defaultSceneCount);
  const [styleImages, setStyleImages] = useState<Array<{ id: string; name: string; dataUrl: string }>>([]);
  const [vehicleRefImage, setVehicleRefImage] = useState<{
    id: string;
    name: string;
    dataUrl: string;
  } | null>(null);
  const [sonyRefImage, setSonyRefImage] = useState<{
    id: string;
    name: string;
    dataUrl: string;
  } | null>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [pickingCoverFromLibrary, setPickingCoverFromLibrary] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const styleImageInputRef = useRef<HTMLInputElement | null>(null);
  const vehicleRefInputRef = useRef<HTMLInputElement | null>(null);
  const sonyRefInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const meta = getStudioAppMeta(activeAppId);
    setNewPresetId(
      activeAppId === 'tech_vehicle' ? 'tech_vehicle_sony_hyperreal' : 'blank_custom'
    );
    setNewAspectRatio(meta.defaultAspectRatio);
    setNewSceneCount(meta.defaultSceneCount);
    setCreating(false);
    setConfirmDeleteId(null);
    setPickingCoverFromLibrary(false);
  }, [activeAppId]);

  const resetCreateForm = () => {
    setNewName('');
    setNewDesc('');
    setNewConcept('');
    setNewPresetId(
      activeAppId === 'tech_vehicle' ? 'tech_vehicle_sony_hyperreal' : 'blank_custom'
    );
    setNewVehicleSubtype('motorcycle');
    setNewAspectRatio(appMeta.defaultAspectRatio);
    setNewSceneCount(appMeta.defaultSceneCount);
    setStyleImages([]);
    setVehicleRefImage(null);
    setSonyRefImage(null);
    setCreating(false);
  };

  const handleDualSlotUpload = async (
    slot: 'vehicle' | 'sony_product',
    files: FileList | null
  ) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const dataUrl = await prepareVisionDataUrl(file);
    const payload = {
      id: `${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      dataUrl,
    };
    if (slot === 'vehicle') {
      setVehicleRefImage(payload);
    } else {
      setSonyRefImage(payload);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || aiGenerating) return;
    onCreateProject({
      name: newName.trim(),
      description: newDesc.trim(),
      creativeConcept: newConcept.trim(),
      presetId: newPresetId,
      productionType: newProductionType,
      ...(newProductionType === 'tech_vehicle'
        ? { vehicleSubtype: newVehicleSubtype }
        : {}),
    });
    resetCreateForm();
  };

  const handleCreateWithAi = async () => {
    if (aiGenerating) return;
    const resolvedStyleImages: CreateProjectWithAiInput['styleImages'] =
      newProductionType === 'tech_vehicle'
        ? [
            ...(vehicleRefImage
              ? [
                  {
                    name: vehicleRefImage.name,
                    dataUrl: vehicleRefImage.dataUrl,
                    slotRole: 'vehicle' as const,
                  },
                ]
              : []),
            ...(sonyRefImage
              ? [
                  {
                    name: sonyRefImage.name,
                    dataUrl: sonyRefImage.dataUrl,
                    slotRole: 'sony_product' as const,
                  },
                ]
              : []),
          ]
        : styleImages.map(({ name, dataUrl }) => ({ name, dataUrl }));

    if (
      !newName.trim() &&
      !newConcept.trim() &&
      !newDesc.trim() &&
      resolvedStyleImages.length === 0
    ) {
      onNotify(
        'warning',
        newProductionType === 'tech_vehicle'
          ? 'Sube tus referencias (Vehículo + Producto Sony) o escribe un concepto antes de generar.'
          : 'Escribe un nombre o dicta el concepto creativo antes de generar con Gemini.'
      );
      return;
    }
    setAiGenerating(true);
    try {
      const defaultName =
        newProductionType === 'ambiance'
          ? 'Proyecto Ambiance IA'
          : newProductionType === 'tech_vehicle'
            ? newVehicleSubtype === 'car'
              ? 'Auto Hi-Tech × Sony'
              : 'Moto Hi-Tech × Sony'
            : 'Proyecto cinematográfico IA';
      const ok = await onCreateProjectWithAi({
        name: newName.trim() || defaultName,
        description: newDesc.trim(),
        creativeConcept: newConcept.trim(),
        presetId: newPresetId,
        productionType: newProductionType,
        ...(newProductionType === 'tech_vehicle'
          ? { vehicleSubtype: newVehicleSubtype }
          : {}),
        aspectRatio: newProductionType === 'tech_vehicle' ? '9:16' : newAspectRatio,
        sceneCount: newSceneCount,
        styleImages: resolvedStyleImages,
      });
      if (ok) {
        resetCreateForm();
      }
    } finally {
      setAiGenerating(false);
    }
  };

  const handleStyleImagesUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 2 - styleImages.length);
    if (remaining === 0) {
      onNotify('info', 'Puedes adjuntar hasta 2 imágenes de estilo para guiar el ADN visual.');
      return;
    }
    const next: Array<{ id: string; name: string; dataUrl: string }> = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await prepareVisionDataUrl(file);
      next.push({
        id: `sty_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        dataUrl,
      });
    }
    if (next.length > 0) {
      setStyleImages((prev) => [...prev, ...next].slice(0, 2));
    }
  };

  const handleCoverUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const { dataUrl } = await readFileAsDataUrl(file);
    onUpdateProject((prev) => ({
      ...prev,
      coverImageUrl: dataUrl,
      updatedAt: Date.now(),
    }));
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Main Central Workspace */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header Action Row — Scoped to Active Studio App */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${appMeta.accentSoftBg} ${appMeta.accentBorder} ${appMeta.accentText}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: appMeta.accentHex }}
                  />
                  <span>{appMeta.name}</span>
                </span>
                <span className="text-[11px] text-[#7D8590] font-mono">
                  {appMeta.badge}
                </span>
              </div>
              <h2 className="font-display text-[22px] font-semibold text-[#F4F5F7] tracking-tight">
                Proyectos de {appMeta.shortName}
              </h2>
              <p className="text-[13px] text-[#9AA2AE] mt-1 max-w-xl">
                {appMeta.description}
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={onOpenAppHub}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#16191E] hover:bg-[#1D2128] border border-white/[0.1] text-[12.5px] text-[#C8CDD5] hover:text-white transition-colors whitespace-nowrap"
              >
                <Grid2x2 className="w-3.5 h-3.5 text-[#9AA2AE]" />
                <span>Cambiar App</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.ips.json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportProjectFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#16191E] hover:bg-[#1D2128] border border-white/[0.1] text-[13px] text-[#ECEEF2] transition-colors whitespace-nowrap"
              >
                <Upload className="w-4 h-4 text-[#9AA2AE]" />
                <span>Importar proyecto</span>
              </button>
              <button
                type="button"
                onClick={() => setCreating((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo en {appMeta.shortName}</span>
              </button>
            </div>
          </div>

          {/* Full Studio Backup & Restore Strip */}
          <section className="rounded-xl bg-[#12151A] border border-white/[0.08] p-4 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <FolderArchive className="w-4 h-4 text-[#E5A93C] shrink-0" />
                <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
                  Respaldo y restauración integral de las 3 Apps (.zip / .json)
                </h3>
              </div>
              <p className="text-[12px] text-[#9AA2AE] leading-relaxed max-w-3xl">
                Empaqueta los{' '}
                <span className="font-mono tabular-nums text-[#ECEEF2]">{totalProjectCount}</span>{' '}
                proyectos locales de todas tus Apps (Narración, Ambiance y Hi-Tech Sony) con todas sus imágenes originales, ADN visual, paletas HEX, escenas, prompts, storyboard, videos e historial de versiones.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={onExportFullBackup}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A1E26] hover:bg-[#232934] border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {backupBusy ? 'Generando…' : 'Exportar respaldo (.zip)'}
                </span>
              </button>
              <button
                type="button"
                disabled={backupBusy}
                onClick={onExportFullBackupJson}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[12px] font-medium text-[#ECEEF2] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <FileJson className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                <span>Exportar JSON móvil</span>
              </button>
              <button
                type="button"
                disabled={backupBusy}
                onClick={onTriggerImportFullBackup}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#16191E] hover:bg-[#1E222A] border border-white/[0.1] text-[12px] font-medium text-[#ECEEF2] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#9AA2AE] shrink-0" />
                <span>Importar respaldo completo</span>
              </button>
            </div>
          </section>

          {/* New Project Form */}
          {creating && (
            <form
              onSubmit={handleCreateSubmit}
              className="rounded-xl bg-[#13161B] border border-white/[0.1] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[15px] font-semibold text-[#F4F5F7]">
                  Crear nuevo proyecto
                </h3>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="text-[12px] text-[#9AA2AE] hover:text-white transition-colors"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                    Nombre del proyecto
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ej. Crónicas de Terracota, Nocturno 1924..."
                    className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                    Base inicial de ADN visual (opcional)
                  </label>
                  <select
                    value={newPresetId}
                    onChange={(e) => setNewPresetId(e.target.value)}
                    className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                  >
                    {availablePresets.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                    Descripción breve
                  </label>
                  <textarea
                    rows={3}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Resumen de la pieza, formato o intención narrativa."
                    className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-[12px] text-[#9AA2AE]">
                      Concepto creativo (o dicta tu idea)
                    </label>
                    <VoiceDictationButton
                      compact
                      disabled={aiGenerating}
                      onTranscript={(text) =>
                        setNewConcept((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
                      }
                      onNotify={onNotify}
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={newConcept}
                    onChange={(e) => setNewConcept(e.target.value)}
                    placeholder={
                      newProductionType === 'ambiance'
                        ? 'Sensación, clima y universo a explorar (ej. callejón cyberpunk bajo lluvia, santuario sagrado, playa tropical, noche lunar, bosque, arquitectura)...'
                        : newProductionType === 'tech_vehicle'
                          ? 'Detalles extra de fusión (opcional): ej. moto deportiva café-racer con carenado mate negro y rejillas acústicas Sony WH-1000XM, o coupé retro-futurista con consola CD Sony integrada...'
                          : 'Dirección artística, tono emocional, personajes, locación y arco del corto...'
                    }
                    className="w-full rounded-lg bg-[#0D0F12] border border-white/[0.1] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
                  />
                </div>
              </div>

              {/* Active App Mode Banner + Vehicle Subtype Selector (Zero Cross-Style Overlap) */}
              <div className="rounded-lg bg-[#0D0F12] border border-white/[0.07] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#ECEEF2]">
                    {activeAppId === 'ambiance' ? (
                      <Waves className="w-3.5 h-3.5 text-[#38BDF8]" />
                    ) : activeAppId === 'tech_vehicle' ? (
                      <Cpu className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Film className="w-3.5 h-3.5 text-[#E5A93C]" />
                    )}
                    <span>Estructura bloqueada a {appMeta.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#7D8590]">
                    {appMeta.badge}
                  </span>
                </div>

                {newProductionType === 'tech_vehicle' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={aiGenerating}
                        onClick={() => setNewVehicleSubtype('motorcycle')}
                        className={`text-left rounded-lg border p-3 transition-colors disabled:opacity-50 ${
                          newVehicleSubtype === 'motorcycle'
                            ? 'bg-[#34D399]/12 border-[#34D399]/65 text-[#F4F5F7]'
                            : 'bg-[#14171C] border-white/[0.08] text-[#B8BFC9] hover:border-white/[0.18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                          <span>Moto Hi-Tech (Toda cerrada)</span>
                          <span className="font-mono text-[10px] text-[#34D399]">MOTO</span>
                        </div>
                        <p className="text-[11px] text-[#8D96A3] mt-1 leading-snug">
                          Carenado monocasco 100% sellado de punta a cola, ruedas carenadas y cero motor/chasis expuesto. Sin prompts de auto.
                        </p>
                      </button>
                      <button
                        type="button"
                        disabled={aiGenerating}
                        onClick={() => setNewVehicleSubtype('car')}
                        className={`text-left rounded-lg border p-3 transition-colors disabled:opacity-50 ${
                          newVehicleSubtype === 'car'
                            ? 'bg-[#34D399]/12 border-[#34D399]/65 text-[#F4F5F7]'
                            : 'bg-[#14171C] border-white/[0.08] text-[#B8BFC9] hover:border-white/[0.18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                          <span>Auto Hi-Tech (Todo cerrado)</span>
                          <span className="font-mono text-[10px] text-[#34D399]">AUTO</span>
                        </div>
                        <p className="text-[11px] text-[#8D96A3] mt-1 leading-snug">
                          Carrocería monolítica ultra-cerrada en cuña, cabina de vidrio oscuro al ras y rines aero sellados. Cero prompts de moto.
                        </p>
                      </button>
                    </div>

                    <div className="rounded-lg bg-[#0D1714] border border-[#34D399]/25 px-3 py-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#6EE7B7]">
                        <span>
                          Plantilla Hiperrealista {newVehicleSubtype === 'car' ? 'Auto' : 'Moto'} Hi-Tech × Sony (Escenas 01 → 08)
                        </span>
                        <span className="font-mono text-[10px] text-[#34D399]">
                          9:16 VERTICAL · 100% CERRADO · SIN AUDIO
                        </span>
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
                  </div>
                )}

                {newProductionType === 'ambiance' && (
                  <div className="rounded-lg bg-[#10151C] border border-[#38BDF8]/20 px-3 py-2.5 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#7DD3FC]">
                      Plantilla Maestra de Dirección Ambiance (Escenas 00 → 08)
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
              </div>

              {/* AI Auto-Fill Options: Aspect Ratio, Scene Count, Style/Dual References */}
              <div className="rounded-lg bg-[#0D0F12] border border-white/[0.07] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#ECEEF2]">
                    <Sparkles className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>
                      {newProductionType === 'tech_vehicle'
                        ? 'Fusión dual con Gemini: suma Vehículo + Producto Sony para generar todas las escenas'
                        : 'Autocompletado inicial con Gemini (ADN visual + escenas)'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#7D8590]">
                    {newProductionType === 'ambiance'
                      ? 'Escena 00 clona tu imagen en loop fijo; 01–08 siguen la plantilla maestra'
                      : newProductionType === 'tech_vehicle'
                        ? 'Formato fijo 9:16 · Hiperrealista · Videos sin audio'
                        : 'Opcional: sube 1–2 imágenes de estilo/paleta'}
                  </span>
                </div>

                {newProductionType === 'tech_vehicle' ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Dual Slot 1: Vehicle (Car / Motorcycle) */}
                      <div className="rounded-lg bg-[#13171D] border border-white/[0.09] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold text-[#ECEEF2]">
                            1. Referencia Vehículo (Auto o Moto)
                          </span>
                          <span className="font-mono text-[10px] text-[#34D399]">
                            {vehicleRefImage ? 'LISTA' : 'REF 01'}
                          </span>
                        </div>
                        <input
                          ref={vehicleRefInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleDualSlotUpload('vehicle', e.target.files);
                            e.target.value = '';
                          }}
                        />
                        {vehicleRefImage ? (
                          <div className="flex items-center gap-2.5 rounded-lg bg-[#0D0F12] border border-[#34D399]/35 p-1.5">
                            <img
                              src={vehicleRefImage.dataUrl}
                              alt={vehicleRefImage.name}
                              className="w-12 h-12 rounded object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11.5px] text-[#ECEEF2] truncate">
                                {vehicleRefImage.name}
                              </p>
                              <p className="text-[10.5px] text-[#8D96A3]">
                                Chasis, silueta y mecánica base
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setVehicleRefImage(null)}
                              aria-label="Quitar referencia de vehículo"
                              className="p-1 text-[#7D8590] hover:text-[#F87171]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={aiGenerating}
                            onClick={() => vehicleRefInputRef.current?.click()}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded-lg bg-[#0D0F12] hover:bg-[#191E26] border border-dashed border-white/[0.15] hover:border-[#34D399]/60 text-[12px] text-[#C8CDD5] hover:text-white transition-colors disabled:opacity-50"
                          >
                            <ImagePlus className="w-4 h-4 text-[#34D399]" />
                            <span>Subir foto del auto o moto</span>
                          </button>
                        )}
                      </div>

                      {/* Dual Slot 2: Sony Product */}
                      <div className="rounded-lg bg-[#13171D] border border-white/[0.09] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold text-[#ECEEF2]">
                            2. Referencia Producto Sony
                          </span>
                          <span className="font-mono text-[10px] text-[#34D399]">
                            {sonyRefImage ? 'LISTA' : 'REF 02'}
                          </span>
                        </div>
                        <input
                          ref={sonyRefInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleDualSlotUpload('sony_product', e.target.files);
                            e.target.value = '';
                          }}
                        />
                        {sonyRefImage ? (
                          <div className="flex items-center gap-2.5 rounded-lg bg-[#0D0F12] border border-[#34D399]/35 p-1.5">
                            <img
                              src={sonyRefImage.dataUrl}
                              alt={sonyRefImage.name}
                              className="w-12 h-12 rounded object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11.5px] text-[#ECEEF2] truncate">
                                {sonyRefImage.name}
                              </p>
                              <p className="text-[10.5px] text-[#8D96A3]">
                                Diseño industrial, materiales y hardware Sony
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSonyRefImage(null)}
                              aria-label="Quitar referencia de producto Sony"
                              className="p-1 text-[#7D8590] hover:text-[#F87171]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={aiGenerating}
                            onClick={() => sonyRefInputRef.current?.click()}
                            className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 rounded-lg bg-[#0D0F12] hover:bg-[#191E26] border border-dashed border-white/[0.15] hover:border-[#34D399]/60 text-[12px] text-[#C8CDD5] hover:text-white transition-colors disabled:opacity-50"
                          >
                            <ImagePlus className="w-4 h-4 text-[#34D399]" />
                            <span>Subir foto del producto Sony</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#7D8590] mb-1">
                          Formato objetivo
                        </label>
                        <div className="w-full rounded-lg bg-[#14171C] border border-[#34D399]/35 px-2.5 py-1.5 text-[12px] text-[#6EE7B7] font-medium">
                          9:16 Vertical (Reels / Shorts / TikTok) · Sin audio
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#7D8590] mb-1">
                          Escenas de detalle a autogenerar
                        </label>
                        <select
                          value={newSceneCount}
                          onChange={(e) => setNewSceneCount(Number(e.target.value))}
                          disabled={aiGenerating}
                          className="w-full rounded-lg bg-[#14171C] border border-white/[0.09] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#34D399]"
                        >
                          <option value={4}>4 escenas (teaser rápido)</option>
                          <option value={6}>6 escenas (showcase compacto)</option>
                          <option value={8}>8 escenas (plantilla completa recomendada)</option>
                          <option value={10}>10 escenas (detalle extendido)</option>
                        </select>
                      </div>
                    </div>

                    {vehicleRefImage && sonyRefImage && (
                      <div className="rounded-lg bg-[#0D1A15] border border-[#34D399]/35 px-3 py-2 text-[11.5px] text-[#A7F3D0]">
                        2/2 referencias listas (Vehículo + Producto Sony). Pulsa{' '}
                        <span className="font-semibold text-[#6EE7B7]">
                          «Crear Hi-Tech × Sony + {newSceneCount} escenas»
                        </span>{' '}
                        para fusionar ambas referencias y generar automáticamente todos los ángulos hiperrealistas en 9:16 sin audio.
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#7D8590] mb-1">
                          Formato objetivo
                        </label>
                        <select
                          value={newAspectRatio}
                          onChange={(e) => setNewAspectRatio(e.target.value as AspectRatioId)}
                          disabled={aiGenerating}
                          className="w-full rounded-lg bg-[#14171C] border border-white/[0.09] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                        >
                          <option value="9:16">9:16 Vertical (Shorts / Reels)</option>
                          <option value="16:9">16:9 Panorámico</option>
                          <option value="4:5">4:5 Editorial</option>
                          <option value="1:1">1:1 Cuadrado</option>
                          <option value="2.39:1">2.39:1 Cinemascope</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#7D8590] mb-1">
                          Escenas a autogenerar
                        </label>
                        <select
                          value={newSceneCount}
                          onChange={(e) => setNewSceneCount(Number(e.target.value))}
                          disabled={aiGenerating}
                          className="w-full rounded-lg bg-[#14171C] border border-white/[0.09] px-2.5 py-1.5 text-[12px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
                        >
                          <option value={4}>4 escenas (micro-pieza)</option>
                          <option value={6}>6 escenas (ritmo pausado)</option>
                          <option value={8}>8 escenas (Short estándar)</option>
                          <option value={10}>10 escenas (corte dinámico)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#7D8590] mb-1">
                          Referencia visual de estilo
                        </label>
                        <input
                          ref={styleImageInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            void handleStyleImagesUpload(e.target.files);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={aiGenerating || styleImages.length >= 2}
                          onClick={() => styleImageInputRef.current?.click()}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1B1F27] border border-white/[0.09] text-[12px] text-[#C8CDD5] hover:text-white disabled:opacity-45 transition-colors"
                        >
                          <ImagePlus className="w-3.5 h-3.5 text-[#E5A93C]" />
                          <span>
                            {styleImages.length > 0
                              ? `${styleImages.length}/2 imágenes`
                              : 'Subir moodboard'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {styleImages.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {styleImages.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center gap-2 pr-2 rounded-lg bg-[#15181E] border border-white/[0.08] overflow-hidden"
                          >
                            <img
                              src={img.dataUrl}
                              alt={img.name}
                              className="w-9 h-9 object-cover shrink-0"
                            />
                            <span className="text-[11px] text-[#C8CDD5] max-w-[130px] truncate">
                              {img.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setStyleImages((prev) => prev.filter((item) => item.id !== img.id))
                              }
                              aria-label="Quitar imagen de estilo"
                              className="p-0.5 text-[#7D8590] hover:text-[#F87171]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => setCreating(false)}
                  className="px-3.5 py-2 rounded-lg text-[13px] text-[#9AA2AE] hover:text-white hover:bg-white/[0.05] transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={aiGenerating || !newName.trim()}
                  className="px-3.5 py-2 rounded-lg bg-[#181B21] hover:bg-[#222730] border border-white/[0.1] text-[#ECEEF2] text-[13px] font-medium transition-colors disabled:opacity-45"
                >
                  Crear vacío
                </button>
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={handleCreateWithAi}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors disabled:opacity-60"
                >
                  {aiGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        Generando{' '}
                        {newProductionType === 'ambiance'
                          ? 'Ambiance'
                          : newProductionType === 'tech_vehicle'
                            ? 'Hi-Tech × Sony'
                            : 'ADN'}{' '}
                        y {newSceneCount} escenas…
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {newProductionType === 'ambiance'
                          ? `Crear Ambiance + ${newSceneCount} escenas`
                          : newProductionType === 'tech_vehicle'
                            ? `Crear Hi-Tech × Sony + ${newSceneCount} escenas`
                            : `Crear con ADN + ${newSceneCount} escenas`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Projects Grid or Empty State for Active App */}
          {projects.length === 0 ? (
            <div className="rounded-xl bg-[#121418] border border-white/[0.08] p-8 text-center space-y-3">
              <div
                className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center border"
                style={{
                  backgroundColor: `${appMeta.accentHex}18`,
                  borderColor: `${appMeta.accentHex}55`,
                  color: appMeta.accentHex,
                }}
              >
                {activeAppId === 'ambiance' ? (
                  <Waves className="w-5 h-5" />
                ) : activeAppId === 'tech_vehicle' ? (
                  <Cpu className="w-5 h-5" />
                ) : (
                  <Film className="w-5 h-5" />
                )}
              </div>
              <h3 className="font-display text-[17px] font-semibold text-[#F4F5F7]">
                {appMeta.emptyStateTitle}
              </h3>
              <p className="text-[13px] text-[#9AA2AE] max-w-md mx-auto leading-relaxed">
                {appMeta.emptyStateDescription}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[13px] font-semibold transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear primer proyecto en {appMeta.shortName}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAppHub}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#16191E] hover:bg-[#1D2128] border border-white/[0.1] text-[13px] text-[#C8CDD5] transition-colors"
                >
                  <Grid2x2 className="w-4 h-4" />
                  <span>Ver todas las Apps</span>
                </button>
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projects.map((proj) => {
              const isActive = proj.id === activeProject?.id;
              const duration = proj.scenes.reduce((a, s) => a + (s.durationSeconds || 0), 0);
              const approved = proj.scenes.filter((s) => s.status === 'approved').length;

              return (
                <article
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className={`group rounded-xl overflow-hidden bg-[#121418] border transition-colors cursor-pointer flex flex-col ${
                    isActive
                      ? 'border-[#E5A93C]/70'
                      : 'border-white/[0.08] hover:border-white/[0.18]'
                  }`}
                >
                  {/* Cover */}
                  <div className="relative aspect-[16/10] bg-[#0D0F12] overflow-hidden border-b border-white/[0.06]">
                    <ResilientImage
                      src={proj.coverImageUrl}
                      alt={proj.name}
                      fallbackLabel="Sin portada asignada"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[11px] text-[#D8DCE3]">
                      <span className="font-mono tabular-nums">
                        {proj.scenes.length} escenas · {formatDuration(duration)}
                        {proj.productionType === 'ambiance'
                          ? ' · Ambiance'
                          : proj.productionType === 'tech_vehicle'
                            ? proj.vehicleSubtype === 'car'
                              ? ' · Auto Hi-Tech'
                              : ' · Moto Hi-Tech'
                            : ''}
                      </span>
                      {isActive && (
                        <span className="font-medium text-[#E5A93C]">Proyecto activo</span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col">
                    {renamingProjectId === proj.id ? (
                      <form
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = renameDraft.replace(/\s+/g, ' ').trim();
                          if (trimmed && onRenameProject) {
                            onRenameProject(trimmed, proj.id);
                          }
                          setRenamingProjectId(null);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              setRenamingProjectId(null);
                            }
                          }}
                          autoFocus
                          placeholder={
                            proj.productionType === 'tech_vehicle'
                              ? 'Ej. WH-1000XM4'
                              : 'Nombre del proyecto'
                          }
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-md bg-[#0E1014] border border-[#E5A93C]/50 text-[13px] font-medium text-[#F4F5F7] placeholder:text-[#66707D] focus:outline-none focus:border-[#E5A93C]"
                        />
                        <button
                          type="submit"
                          title="Guardar nombre"
                          className="p-1.5 rounded-md bg-[#E5A93C] text-[#111317] hover:bg-[#F0B84C] transition-colors shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Cancelar"
                          onClick={() => setRenamingProjectId(null)}
                          className="p-1.5 rounded-md border border-white/[0.1] text-[#9AA2AE] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <h3 className="font-display text-[15px] font-semibold text-[#F4F5F7] truncate">
                        {proj.name}
                      </h3>
                    )}
                    <p className="text-[12px] text-[#9AA2AE] mt-1 line-clamp-2 leading-relaxed min-h-[36px]">
                      {proj.description || 'Sin descripción registrada.'}
                    </p>

                    <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#7D8590] tabular-nums">
                      <span>
                        {proj.references.length} refs · {approved}/{proj.scenes.length} aprobadas
                      </span>
                      <span>{formatDate(proj.updatedAt)}</span>
                    </div>

                    {/* Card Actions */}
                    <div
                      className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          onOpenSection('scene_director');
                        }}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#ECEEF2] hover:text-[#E5A93C] transition-colors whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Abrir espacio</span>
                      </button>

                      <div className="flex items-center gap-1">
                        {onRenameProject && (
                          <button
                            type="button"
                            title="Renombrar proyecto"
                            onClick={() => {
                              setRenamingProjectId(proj.id);
                              setRenameDraft(proj.name);
                              setConfirmDeleteId(null);
                            }}
                            className="p-1.5 rounded-md text-[#8D96A3] hover:text-[#E5A93C] hover:bg-white/[0.06] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Duplicar proyecto"
                          onClick={() => onDuplicateProject(proj.id)}
                          className="p-1.5 rounded-md text-[#8D96A3] hover:text-white hover:bg-white/[0.06] transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Exportar proyecto completo (.ips.json)"
                          onClick={() => onExportProject(proj)}
                          className="p-1.5 rounded-md text-[#8D96A3] hover:text-white hover:bg-white/[0.06] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {totalProjectCount > 1 && (
                          confirmDeleteId === proj.id ? (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProject(proj.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 rounded text-[11px] font-medium bg-[#DC2626] text-white hover:bg-[#EF4444] transition-colors"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 rounded text-[11px] text-[#9AA2AE] hover:text-white"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              title="Eliminar proyecto"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="p-1.5 rounded-md text-[#8D96A3] hover:text-[#F87171] hover:bg-white/[0.06] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      </div>

      {/* Contextual Right Settings Panel */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Ficha del proyecto"
      >
        {!activeProject ? (
          <div className="space-y-2 py-4 text-[12.5px] text-[#8D96A3]">
            <p className="font-medium text-[#ECEEF2]">Sin proyecto seleccionado</p>
            <p className="leading-relaxed">
              Crea un nuevo proyecto en {appMeta.name} o cambia de App para editar una producción existente.
            </p>
          </div>
        ) : (
        <>
          <div>
            <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
              Ficha del proyecto activo
            </h3>
            <p className="text-[12px] text-[#7D8590] mt-0.5">
              Edita portada, título y concepto creativo sin salir del gestor.
            </p>
          </div>

          {/* Cover Image Uploader */}
          <div className="space-y-2">
            <label className="block text-[12px] text-[#9AA2AE]">Imagen de portada</label>
            <div className="relative aspect-[16/10] rounded-lg overflow-hidden bg-[#16191E] border border-white/[0.08]">
              <ResilientImage
                src={activeProject.coverImageUrl}
                alt={activeProject.name}
                fallbackLabel="Sube una imagen de portada"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCoverUpload(file);
                e.target.value = '';
              }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181B21] hover:bg-[#20242C] border border-white/[0.09] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>Subir portada</span>
              </button>
              {activeProject.coverImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      coverImageUrl: '',
                      updatedAt: Date.now(),
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#181B21] hover:bg-[#251A1C] border border-white/[0.09] text-[12px] text-[#9AA2AE] hover:text-[#F87171] transition-colors"
                >
                  Quitar
                </button>
              )}
            </div>
            {activeProject.references.some((ref) => !ref.archived && Boolean(ref.dataUrl)) && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setPickingCoverFromLibrary((v) => !v)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1C2028] border border-white/[0.08] text-[12px] text-[#C8CDD5] hover:text-white transition-colors"
                >
                  <Images className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span>
                    {pickingCoverFromLibrary
                      ? 'Cerrar biblioteca visual'
                      : 'Elegir desde Biblioteca visual'}
                  </span>
                </button>
                {pickingCoverFromLibrary && (
                  <div className="rounded-lg bg-[#0D0F12] border border-white/[0.08] p-2 max-h-56 overflow-y-auto grid grid-cols-3 gap-1.5">
                    {activeProject.references
                      .filter((ref) => !ref.archived && Boolean(ref.dataUrl))
                      .map((ref) => {
                        const isSelected = activeProject.coverImageUrl === ref.dataUrl;
                        return (
                          <button
                            key={ref.id}
                            type="button"
                            title={ref.name}
                            onClick={() => {
                              onUpdateProject((prev) => ({
                                ...prev,
                                coverImageUrl: ref.dataUrl,
                                updatedAt: Date.now(),
                              }));
                              setPickingCoverFromLibrary(false);
                              onNotify('success', `Portada actualizada con «${ref.name}».`);
                            }}
                            className={`group relative aspect-square rounded-md overflow-hidden border transition-colors ${
                              isSelected
                                ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]/60'
                                : 'border-white/[0.08] hover:border-white/30'
                            }`}
                          >
                            <img
                              src={ref.dataUrl}
                              alt={ref.name}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1 py-0.5">
                              <span className="block text-[9px] leading-tight text-[#ECEEF2] truncate">
                                {ref.name}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Project Metadata Fields */}
          <div className="space-y-3.5 pt-2 border-t border-white/[0.08]">
            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                Nombre del proyecto
              </label>
              <input
                type="text"
                value={activeProject.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  onUpdateProject((prev) => {
                    if (prev.productionType !== 'tech_vehicle') {
                      return {
                        ...prev,
                        name: nextName,
                        updatedAt: Date.now(),
                      };
                    }
                    const canonicalSonyName = resolveTechVehicleSonyProductName(nextName);
                    return {
                      ...prev,
                      name: nextName,
                      visualDna: applySonyProductNameToTechVehicleVisualDna(
                        prev.visualDna,
                        nextName
                      ),
                      techVehicleFusionProfile: prev.techVehicleFusionProfile
                        ? {
                            ...prev.techVehicleFusionProfile,
                            productNameEs: canonicalSonyName,
                          }
                        : prev.techVehicleFusionProfile,
                      scenes: prev.scenes.map((s) => ({
                        ...s,
                        generatedPrompt: s.isPromptManuallyEdited ? s.generatedPrompt : '',
                        animation: {
                          ...s.animation,
                          generatedPrompt: s.animation.isPromptManuallyEdited
                            ? s.animation.generatedPrompt
                            : '',
                        },
                      })),
                      updatedAt: Date.now(),
                    };
                  });
                }}
                className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-2 text-[13px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
              />
              {activeProject.productionType === 'tech_vehicle' && (
                <p className="text-[11px] text-[#7D8590] mt-1 leading-snug">
                  Regla de plantilla y ADN: este nombre define automáticamente el producto Sony en la placa bajo el faro delantero y en el ADN visual.
                </p>
              )}
            </div>

            {activeProject.productionType === 'tech_vehicle' && (
              <div>
                <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                  Tipo de vehículo (aislado sin mezcla)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        vehicleSubtype: 'motorcycle',
                        updatedAt: Date.now(),
                      }))
                    }
                    className={`px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors ${
                      (activeProject.vehicleSubtype ?? 'motorcycle') === 'motorcycle'
                        ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                        : 'bg-[#16191E] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                    }`}
                  >
                    Moto (Toda cerrada)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        vehicleSubtype: 'car',
                        updatedAt: Date.now(),
                      }))
                    }
                    className={`px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors ${
                      activeProject.vehicleSubtype === 'car'
                        ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                        : 'bg-[#16191E] border-white/[0.08] text-[#9AA2AE] hover:text-white'
                    }`}
                  >
                    Auto (Todo cerrado)
                  </button>
                </div>
                <p className="text-[11px] text-[#7D8590] mt-1 leading-snug">
                  {activeProject.vehicleSubtype === 'car'
                    ? 'Prompts 100% exclusivos de Auto cerrado monolítico (cero términos de moto).'
                    : 'Prompts 100% exclusivos de Moto carenada cerrada de punta a cola (cero términos de auto).'}
                </p>
              </div>
            )}

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                App asignada (mover proyecto)
              </label>
              <select
                value={activeProject.productionType ?? 'narrative'}
                onChange={(e) =>
                  onMoveProjectToApp(activeProject.id, e.target.value as StudioAppId)
                }
                className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-2 text-[12.5px] text-[#ECEEF2] focus:outline-none focus:border-[#E5A93C]"
              >
                {STUDIO_APPS.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#7D8590] mt-1 leading-snug">
                Cada App mantiene sus proyectos y reglas de estilo completamente aislados.
              </p>
            </div>

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">Descripción</label>
              <textarea
                rows={3}
                value={activeProject.description}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    description: e.target.value,
                    updatedAt: Date.now(),
                  }))
                }
                placeholder="Sinopsis y objetivos de producción..."
                className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#9AA2AE] mb-1.5">
                Concepto creativo
              </label>
              <textarea
                rows={4}
                value={activeProject.creativeConcept}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    creativeConcept: e.target.value,
                    updatedAt: Date.now(),
                  }))
                }
                placeholder="Visión estética, ritmo, narrativa y dirección visual..."
                className="w-full rounded-lg bg-[#16191E] border border-white/[0.09] px-3 py-2 text-[13px] text-[#ECEEF2] placeholder:text-[#5B636E] focus:outline-none focus:border-[#E5A93C] resize-none"
              />
            </div>
          </div>

          {/* Persistence & Package Actions */}
          <div className="space-y-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onManualSave}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar en IndexedDB</span>
            </button>
            <button
              type="button"
              onClick={() => onExportProject(activeProject)}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#181B21] hover:bg-[#20242C] border border-white/[0.09] text-[12px] text-[#ECEEF2] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#9AA2AE]" />
              <span>Exportar paquete completo (.ips.json)</span>
            </button>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenSection('references')}
                className="px-2.5 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1B1F26] border border-white/[0.07] text-[12px] text-[#C8CDD5] transition-colors"
              >
                Ir a biblioteca
              </button>
              <button
                type="button"
                onClick={() => onOpenSection('dna')}
                className="px-2.5 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#1B1F26] border border-white/[0.07] text-[12px] text-[#C8CDD5] transition-colors"
              >
                Ir a ADN visual
              </button>
            </div>
          </div>
        </>
        )}
      </InspectorPanel>
    </div>
  );
};

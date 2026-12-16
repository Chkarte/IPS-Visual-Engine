import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clapperboard,
  ImagePlus,
  Images,
  Layers,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CAMERA_MOVEMENT_OPTIONS, SHOT_SIZE_OPTIONS } from '../data/catalogs';
import {
  DNA_FIELD_LABELS_ES,
  getDnaPatchFieldKeys,
  getScenePatchSummaryLabelsEs,
  type ApplyBatchEditOptions,
} from '../services/directorBatchEdit';
import {
  getReferenceCategoryMetaEs,
  getVariationModeLabelEs,
} from '../services/directorReferenceHandoff';
import {
  ChatImageAttachment,
  DirectorChatMessage,
  DirectorProjectBatchEdit,
  DirectorReferenceDirective,
  DirectorSceneProposal,
  DirectorTargetReferenceContext,
  MAX_VISION_IMAGES,
  prepareVisionDataUrl,
  sendDirectorChat,
} from '../services/geminiClient';
import { Project, Scene, WorkspaceSection } from '../types/project';
import { InspectorPanel } from './InspectorPanel';
import { ResilientImage } from './ResilientImage';
import { formatDuration } from './Sidebar';
import type { DirectorTargetSelection } from './TopBar';
import { VoiceDictationButton } from './VoiceDictationButton';

interface DirectorChatViewProps {
  project: Project;
  activeScene: Scene | null;
  directorTarget: DirectorTargetSelection;
  onChangeDirectorTarget: (target: DirectorTargetSelection) => void;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  onApplyProposal: (
    proposal: DirectorSceneProposal,
    mode: 'update_active' | 'create_new'
  ) => void;
  onApplyBatchEdit: (
    batchEdit: DirectorProjectBatchEdit,
    options?: ApplyBatchEditOptions
  ) => void;
  onSendReferenceToStudio: (
    directives: DirectorReferenceDirective[],
    activeIndex: number,
    autoGenerate: boolean,
    chatAttachments?: Array<{ name: string; dataUrl: string }>
  ) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const SCENE_STARTER_PROMPTS = [
  'Prepara indicaciones para el Generador de referencias con las referencias visuales clave que le faltan a este proyecto.',
  'Quita las personas de todas las escenas y del ADN visual para enfocarnos solo en arquitectura, atmósfera y entorno.',
  'Diseña la siguiente escena continuando el arco narrativo actual del proyecto.',
  'Optimiza el encuadre y el movimiento de cámara de todas las escenas para Veo manteniendo coherencia visual.',
];

const REFERENCE_STARTER_PROMPTS = [
  'Diseña una referencia principal 16:9 que concentre toda la estética y ADN visual para derivar después las demás referencias.',
  'Propón 3 referencias derivadas clave (arquitectura, personajes y materiales) listas para el Generador de referencias.',
  'Analiza las imágenes que adjunte y prepara una variación creativa (sin copiarlas exactamente) adaptada al ADN del proyecto.',
  'Prepara indicaciones para una referencia de atmósfera, iluminación y paleta de color coherente con el universo.',
];

function getStorageKey(projectId: string) {
  return `ips_director_chat_v1_${projectId}`;
}

function isRenderableMessage(m: DirectorChatMessage | null | undefined): m is DirectorChatMessage {
  if (!m || typeof m !== 'object') return false;
  if (m.role === 'user') {
    return Boolean(m.content?.trim() || (m.attachments && m.attachments.length > 0));
  }
  return Boolean(
    m.content?.trim() ||
      m.sceneProposal ||
      m.batchEdit ||
      (m.referenceDirectives && m.referenceDirectives.length > 0)
  );
}

export const DirectorChatView: React.FC<DirectorChatViewProps> = ({
  project,
  activeScene,
  directorTarget,
  onChangeDirectorTarget,
  inspectorOpen,
  onCloseInspector,
  onApplyProposal,
  onApplyBatchEdit,
  onSendReferenceToStudio,
  onNavigate,
  onNotify,
}) => {
  const [messages, setMessages] = useState<DirectorChatMessage[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(getStorageKey(project.id));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as DirectorChatMessage[]).filter(isRenderableMessage)
        : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<ChatImageAttachment[]>([]);
  const [libraryPickerOpen, setLibraryPickerOpen] = useState(false);
  const [isDraggingChatFile, setIsDraggingChatFile] = useState(false);
  const [sending, setSending] = useState(false);
  const [appliedIds, setAppliedIds] = useState<Record<string, 'update_active' | 'create_new'>>({});
  const [appliedBatchIds, setAppliedBatchIds] = useState<Record<string, boolean>>({});
  const [sentRefDirectiveKeys, setSentRefDirectiveKeys] = useState<Record<string, boolean>>({});
  const [batchExcludedDna, setBatchExcludedDna] = useState<Record<string, boolean>>({});
  const [batchExcludedScenes, setBatchExcludedScenes] = useState<Record<string, number[]>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      // Persist chat text + attachment names without bloating localStorage with large base64 strings
      const lightweight = messages.slice(-30).map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({ name: a.name })),
      }));
      window.localStorage.setItem(getStorageKey(project.id), JSON.stringify(lightweight));
    } catch {
      // Ignore quota issues for chat history
    }
  }, [project.id, messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const activeRefs = useMemo(
    () => project.references.filter((r) => !r.archived),
    [project.references]
  );

  const isRefStudioMode = directorTarget.mode === 'reference_studio';

  const selectedTargetRef = useMemo(
    () =>
      isRefStudioMode && directorTarget.referenceId
        ? activeRefs.find((r) => r.id === directorTarget.referenceId) ?? null
        : null,
    [isRefStudioMode, directorTarget.referenceId, activeRefs]
  );

  const totalDuration = useMemo(
    () => project.scenes.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0),
    [project.scenes]
  );

  const handleAttachFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      onNotify('warning', 'Selecciona imágenes válidas (JPG, PNG o WebP).');
      return;
    }

    const remaining = Math.max(0, MAX_VISION_IMAGES - pendingAttachments.length);
    if (remaining === 0) {
      onNotify(
        'warning',
        `Puedes adjuntar hasta ${MAX_VISION_IMAGES} imágenes de referencia por mensaje.`
      );
      return;
    }

    const added: ChatImageAttachment[] = [];
    for (let i = 0; i < Math.min(remaining, imageFiles.length); i++) {
      const file = imageFiles[i];
      const dataUrl = await prepareVisionDataUrl(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      added.push({
        id: `att_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName || `Referencia ${pendingAttachments.length + i + 1}`,
        dataUrl,
        source: 'upload',
      });
    }

    setPendingAttachments((prev) => [...prev, ...added]);
  };

  const handleAttachLibraryRef = (refId: string) => {
    if (pendingAttachments.length >= MAX_VISION_IMAGES) {
      onNotify('warning', `Máximo ${MAX_VISION_IMAGES} imágenes adjuntas por mensaje.`);
      return;
    }
    const found = activeRefs.find((r) => r.id === refId);
    if (!found) return;
    if (pendingAttachments.some((a) => a.name === found.name && a.source === 'library')) {
      setLibraryPickerOpen(false);
      return;
    }
    setPendingAttachments((prev) => [
      ...prev,
      {
        id: `att_lib_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: found.name,
        dataUrl: found.dataUrl,
        source: 'library',
      },
    ]);
    setLibraryPickerOpen(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      void handleAttachFiles(pastedImages);
    }
  };

  const handleAppendTranscript = (text: string) => {
    setDraft((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
  };

  const handleSend = async (
    overrideText?: string,
    overrideAttachments?: Array<{ name: string; dataUrl: string }>
  ) => {
    const rawContent = (overrideText ?? draft).trim();
    const attachmentsToSend: Array<{ name: string; dataUrl: string }> = overrideAttachments
      ? overrideAttachments
      : overrideText
        ? []
        : pendingAttachments.map((a) => ({ name: a.name, dataUrl: a.dataUrl }));

    if ((!rawContent && attachmentsToSend.length === 0) || sending) return;

    const content =
      rawContent ||
      (isRefStudioMode
        ? 'Analiza estas imágenes de referencia y prepara indicaciones listas para el Generador de referencias.'
        : 'Analiza esta referencia visual y sugiere cómo aprovecharla o adaptarla a una escena coherente con mi proyecto.');

    const userMsg: DirectorChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content,
      createdAt: Date.now(),
      attachments:
        attachmentsToSend.length > 0
          ? attachmentsToSend.map((a) => ({ name: a.name, dataUrl: a.dataUrl }))
          : undefined,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setPendingAttachments([]);
    setLibraryPickerOpen(false);
    setSending(true);

    try {
      const cleanHistoryForApi = nextHistory
        .filter((m) => !m.id.startsWith('msg_err_') && isRenderableMessage(m))
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.content,
          attachmentNames: m.attachments?.map((a) => a.name),
        }));

      const imagesForApi = [...attachmentsToSend];
      if (
        selectedTargetRef &&
        imagesForApi.length < MAX_VISION_IMAGES &&
        !imagesForApi.some((img) => img.dataUrl === selectedTargetRef.dataUrl)
      ) {
        imagesForApi.unshift({
          name: selectedTargetRef.name,
          dataUrl: selectedTargetRef.dataUrl,
        });
      }

      const targetReferenceContext: DirectorTargetReferenceContext | null = isRefStudioMode
        ? selectedTargetRef
          ? {
              mode: 'existing',
              referenceId: selectedTargetRef.id,
              referenceName: selectedTargetRef.name,
              category: selectedTargetRef.category,
              description: selectedTargetRef.description,
            }
          : { mode: 'new' }
        : null;

      const response = await sendDirectorChat(
        project,
        activeScene,
        cleanHistoryForApi,
        imagesForApi,
        {
          targetMode: isRefStudioMode ? 'reference_studio' : 'scene_dna',
          targetReferenceContext,
        }
      );

      const assistantMsg: DirectorChatMessage = {
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        content: response.replyEs,
        createdAt: Date.now(),
        sceneProposal: response.sceneProposal,
        batchEdit: response.batchEdit,
        referenceDirectives: response.referenceDirectives ?? null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : 'No se pudo conectar con Gemini.';
      onNotify('error', errText);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_err_${Date.now()}`,
          role: 'assistant',
          content: `No se pudo completar la consulta con Gemini: ${errText}`,
          createdAt: Date.now(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setAppliedIds({});
    setAppliedBatchIds({});
    setSentRefDirectiveKeys({});
    setBatchExcludedDna({});
    setBatchExcludedScenes({});
    setPendingAttachments([]);
    try {
      window.localStorage.removeItem(getStorageKey(project.id));
    } catch {
      // Ignore
    }
    onNotify('info', 'Conversación limpiada.');
  };

  const handleApply = (
    messageId: string,
    proposal: DirectorSceneProposal,
    mode: 'update_active' | 'create_new'
  ) => {
    onApplyProposal(proposal, mode);
    setAppliedIds((prev) => ({ ...prev, [messageId]: mode }));
  };

  const toggleBatchScene = (messageId: string, sceneNumber: number) => {
    setBatchExcludedScenes((prev) => {
      const current = prev[messageId] ?? [];
      const next = current.includes(sceneNumber)
        ? current.filter((n) => n !== sceneNumber)
        : [...current, sceneNumber];
      return { ...prev, [messageId]: next };
    });
  };

  const handleApplyBatch = (messageId: string, batchEdit: DirectorProjectBatchEdit) => {
    const excludeDna = Boolean(batchExcludedDna[messageId]);
    const excludedScenes = new Set(batchExcludedScenes[messageId] ?? []);
    const selectedSceneNumbers = (batchEdit.scenePatches ?? [])
      .map((p) => Math.round(Number(p.sceneNumber)))
      .filter((num) => Number.isFinite(num) && !excludedScenes.has(num));

    onApplyBatchEdit(batchEdit, {
      applyVisualDna: !excludeDna,
      selectedSceneNumbers,
    });
    setAppliedBatchIds((prev) => ({ ...prev, [messageId]: true }));
  };

  return (
    <div
      className="flex flex-1 min-h-0 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingChatFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingChatFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingChatFile(false);
        if (e.dataTransfer.files?.length) {
          void handleAttachFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
        {isDraggingChatFile && (
          <div className="pointer-events-none absolute inset-3 z-30 rounded-xl border-2 border-dashed border-[#E5A93C] bg-[#0B0C0E]/85 flex items-center justify-center">
            <div className="text-[14px] font-medium text-[#F4C874]">
              Suelta aquí tu imagen de referencia para enviarla a Gemini
            </div>
          </div>
        )}

        {/* Header Bar */}
        <div className="px-5 lg:px-7 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5 shrink-0 bg-[#0C0E11]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[17px] font-semibold text-[#F4F5F7]">
                Director creativo IA (Gemini)
              </h2>
              <button
                type="button"
                onClick={() =>
                  onChangeDirectorTarget(
                    isRefStudioMode
                      ? { mode: 'scene_dna', referenceId: null }
                      : { mode: 'reference_studio', referenceId: null }
                  )
                }
                title="Cambiar enfoque entre Escenas/ADN y Generador de referencias"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-medium transition-colors ${
                  isRefStudioMode
                    ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#F4C874]'
                    : 'bg-[#15181E] border-white/[0.1] text-[#9AA2AE] hover:text-white'
                }`}
              >
                <ImagePlus className="w-3 h-3 text-[#E5A93C]" />
                <span>
                  {isRefStudioMode
                    ? selectedTargetRef
                      ? `Modo referencias · ${selectedTargetRef.name}`
                      : 'Modo: Generador de referencias'
                    : 'Cambiar a Generador de referencias'}
                </span>
              </button>
            </div>
            <p className="text-[12px] text-[#8D96A3] mt-0.5">
              {isRefStudioMode
                ? 'Todas tus indicaciones prepararán tarjetas listas para el Generador de referencias (hasta 6 imágenes por mensaje).'
                : 'Dicta por voz, adjunta hasta 6 imágenes o selecciona arriba Escenas o Generador de referencias.'}
            </p>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15181E] hover:bg-[#1E222A] border border-white/[0.09] text-[12px] text-[#9AA2AE] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar chat</span>
            </button>
          )}
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 overflow-y-auto px-5 lg:px-7 py-5">
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#E5A93C]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isRefStudioMode
                        ? `Conectado al Generador de referencias · ${project.name}`
                        : `Conectado a ${project.name}`}
                    </span>
                  </div>
                  <h3 className="font-display text-[20px] font-semibold text-[#F4F5F7]">
                    {isRefStudioMode
                      ? '¿Qué referencia visual diseñamos o variamos hoy?'
                      : '¿Qué escena o ajuste cinematográfico trabajamos hoy?'}
                  </h3>
                  <p className="text-[13px] text-[#9AA2AE] max-w-xl leading-relaxed">
                    {isRefStudioMode
                      ? 'Describe la referencia maestra o derivada que necesitas, adjunta hasta 6 imágenes de inspiración o dicta por voz. Gemini preparará tarjetas listas para cargar al instante en el Generador de referencias.'
                      : 'Puedes escribir, dictar con el micrófono o subir hasta 6 imágenes de referencia para diseñar escenas, editar el ADN visual o enviar indicaciones al Generador de referencias.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(isRefStudioMode ? REFERENCE_STARTER_PROMPTS : SCENE_STARTER_PROMPTS).map(
                    (prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt)}
                        className="p-3.5 rounded-xl bg-[#12151A] hover:bg-[#171B22] border border-white/[0.08] hover:border-white/[0.16] text-left text-[12.5px] text-[#D7DCE4] leading-snug transition-colors"
                      >
                        {prompt}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const proposal = msg.sceneProposal ?? null;
                const appliedMode = appliedIds[msg.id];
                const shotLabel = proposal
                  ? SHOT_SIZE_OPTIONS.find((s) => s.id === proposal.shotSize)?.label ??
                    proposal.shotSize
                  : '';
                const moveLabel = proposal
                  ? CAMERA_MOVEMENT_OPTIONS.find(
                      (c) => c.id === proposal.animation?.cameraMovement
                    )?.label ?? proposal.animation?.cameraMovement
                  : '';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-2.5 ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap space-y-2.5 ${
                        isUser
                          ? 'bg-[#1D2129] border border-white/[0.1] text-[#F4F5F7]'
                          : 'bg-[#111419] border border-white/[0.08] text-[#DCE1E8]'
                      }`}
                    >
                      <div className="text-[11px] font-medium text-[#7D8590]">
                        {isUser ? 'Director' : 'Director IA · Gemini'}
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att, idx) => (
                            <div
                              key={`${msg.id}_att_${idx}`}
                              className="rounded-lg bg-[#12151B] border border-white/[0.1] overflow-hidden flex items-center gap-2 pr-2.5"
                            >
                              {att.dataUrl ? (
                                <div className="w-12 h-12 shrink-0 bg-[#0B0D11]">
                                  <ResilientImage
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="w-8 h-8 shrink-0 flex items-center justify-center bg-[#181B22] text-[#E5A93C]">
                                  <Images className="w-3.5 h-3.5" />
                                </div>
                              )}
                              <span className="text-[11.5px] text-[#D4D9E1] max-w-[140px] truncate">
                                {att.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div>{msg.content}</div>

                      {!isUser && msg.id.startsWith('msg_err_') && (() => {
                        const errIdx = messages.findIndex((m) => m.id === msg.id);
                        const prevUsers = [...messages]
                          .slice(0, errIdx)
                          .reverse()
                          .filter((m) => m.role === 'user');
                        const prevUserMsg = prevUsers[0];
                        if (!prevUserMsg) return null;
                        const retryAttachments = (prevUserMsg.attachments ?? []).filter(
                          (a): a is { name: string; dataUrl: string } =>
                            typeof a.dataUrl === 'string' && a.dataUrl.length > 0
                        );
                        const recentCombinedBrief = prevUsers
                          .slice(0, 2)
                          .reverse()
                          .map((m) => m.content.trim())
                          .filter(Boolean)
                          .join(' ');
                        const recentImages: Array<{ name: string; dataUrl: string }> = [];
                        const seenUrls = new Set<string>();
                        for (const uMsg of prevUsers.slice(0, 3)) {
                          for (const att of uMsg.attachments ?? []) {
                            if (
                              typeof att.dataUrl === 'string' &&
                              att.dataUrl.length > 0 &&
                              !seenUrls.has(att.dataUrl)
                            ) {
                              seenUrls.add(att.dataUrl);
                              recentImages.push({ name: att.name, dataUrl: att.dataUrl });
                            }
                            if (recentImages.length >= MAX_VISION_IMAGES) break;
                          }
                          if (recentImages.length >= MAX_VISION_IMAGES) break;
                        }
                        const wants16x9 = /16:9/i.test(recentCombinedBrief);

                        return (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void handleSend(
                                  prevUserMsg.content,
                                  retryAttachments.length > 0 ? retryAttachments : undefined
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1E26] hover:bg-[#242A35] border border-[#E5A93C]/40 text-[12px] font-medium text-[#F4C874] transition-colors disabled:opacity-45"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Reintentar</span>
                            </button>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                onSendReferenceToStudio(
                                  [
                                    {
                                      titleEs: wants16x9
                                        ? 'Imagen Madre 16:9 (desde tu brief)'
                                        : 'Referencia desde tu brief',
                                      category: 'master',
                                      aspectRatio: wants16x9 ? '16:9' : '9:16',
                                      angleOrFraming: wants16x9
                                        ? 'Composición maestra 16:9 (Imagen madre de universo completo)'
                                        : 'Estudio frontal neutro (referencia limpia)',
                                      subjectBrief: recentCombinedBrief,
                                      notes:
                                        'No copiar exactamente ninguna referencia individual; sintetizar un cuadro unificado limpio sin texto.',
                                      variationMode: 'controlled_exploration',
                                      influenceType: 'style',
                                    },
                                  ],
                                  0,
                                  false,
                                  recentImages
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors disabled:opacity-45"
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                              <span>Compilar directo en Estudio (sin Gemini)</span>
                            </button>
                          </div>
                        );
                      })()}
                    </div>

                    {proposal && (
                      <div className="w-full rounded-xl bg-[#12151B] border border-[#E5A93C]/35 p-4 space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-[#E5A93C]">
                              Propuesta lista para aplicar
                            </div>
                            <h4 className="font-display text-[15px] font-semibold text-[#F4F5F7] mt-0.5">
                              {proposal.name}
                            </h4>
                            <div className="text-[12px] text-[#9AA2AE] mt-1 font-mono tabular-nums">
                              {shotLabel} · {proposal.focalLength} · {proposal.durationSeconds}s · {moveLabel}
                            </div>
                          </div>
                          {appliedMode && (
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#34D399]">
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {appliedMode === 'create_new'
                                  ? 'Escena creada'
                                  : 'Aplicada a escena activa'}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px] pt-2 border-t border-white/[0.07]">
                          <div>
                            <div className="text-[#7D8590]">Acción y composición</div>
                            <p className="text-[#D4D9E1] mt-0.5 leading-snug">
                              {proposal.subjectAction} {proposal.composition}
                            </p>
                          </div>
                          <div>
                            <div className="text-[#7D8590]">Animación (Veo)</div>
                            <p className="text-[#D4D9E1] mt-0.5 leading-snug">
                              {proposal.animation.cameraNotes || moveLabel}
                              {proposal.animation.subjectMovement
                                ? ` · ${proposal.animation.subjectMovement}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {proposal.recommendedReferenceNames.length > 0 && (
                          <div className="text-[11.5px] text-[#9AA2AE]">
                            <span className="text-[#7D8590]">Referencias recomendadas: </span>
                            <span className="text-[#ECEEF2]">
                              {proposal.recommendedReferenceNames.join(' · ')}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.07]">
                          {activeScene && (
                            <button
                              type="button"
                              onClick={() => handleApply(msg.id, proposal, 'update_active')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1E26] hover:bg-[#232833] border border-white/[0.1] text-[12px] font-medium text-[#ECEEF2] transition-colors whitespace-nowrap"
                            >
                              <Clapperboard className="w-3.5 h-3.5 text-[#E5A93C]" />
                              <span>
                                Aplicar a Escena {String(activeScene.number).padStart(2, '0')}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleApply(msg.id, proposal, 'create_new')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Crear como nueva escena</span>
                          </button>
                          {appliedMode && (
                            <button
                              type="button"
                              onClick={() => onNavigate('prompt_builder')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent hover:bg-white/[0.05] text-[12px] text-[#E5A93C] transition-colors whitespace-nowrap ml-auto"
                            >
                              <span>Abrir en Constructor de prompts</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {msg.batchEdit && (() => {
                      const batchEdit = msg.batchEdit;
                      const dnaKeys = getDnaPatchFieldKeys(batchEdit.visualDnaPatch);
                      const matchedPatches = (batchEdit.scenePatches ?? []).filter((p) =>
                        project.scenes.some((s) => s.number === Math.round(Number(p.sceneNumber)))
                      );
                      if (dnaKeys.length === 0 && matchedPatches.length === 0) return null;

                      const isBatchApplied = Boolean(appliedBatchIds[msg.id]);
                      const dnaChecked = dnaKeys.length > 0 && !batchExcludedDna[msg.id];
                      const excludedSet = new Set(batchExcludedScenes[msg.id] ?? []);
                      const selectedScenesCount = matchedPatches.filter(
                        (p) => !excludedSet.has(Math.round(Number(p.sceneNumber)))
                      ).length;
                      const nothingSelected = !dnaChecked && selectedScenesCount === 0;

                      const scopeSummaryParts: string[] = [];
                      if (dnaChecked) scopeSummaryParts.push('ADN visual');
                      if (selectedScenesCount > 0) {
                        scopeSummaryParts.push(
                          `${selectedScenesCount} ${
                            selectedScenesCount === 1 ? 'escena' : 'escenas'
                          }`
                        );
                      }

                      return (
                        <div className="w-full rounded-xl bg-[#12151B] border border-[#E5A93C]/40 p-4 space-y-3.5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E5A93C]">
                                <Layers className="w-3.5 h-3.5" />
                                <span>Edición múltiple lista para aplicar</span>
                              </div>
                              <h4 className="font-display text-[15px] font-semibold text-[#F4F5F7] mt-0.5">
                                {batchEdit.summaryEs}
                              </h4>
                              <div className="text-[11.5px] text-[#9AA2AE] mt-1">
                                Marca o desmarca qué bloques quieres actualizar antes de aplicar.
                              </div>
                            </div>
                            {isBatchApplied && (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#34D399]">
                                <Check className="w-3.5 h-3.5" />
                                <span>Cambios aplicados</span>
                              </span>
                            )}
                          </div>

                          <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                            {dnaKeys.length > 0 && (
                              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0D0F13] border border-white/[0.08] cursor-pointer hover:border-white/[0.16] transition-colors">
                                <input
                                  type="checkbox"
                                  checked={dnaChecked}
                                  onChange={() =>
                                    setBatchExcludedDna((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }))
                                  }
                                  className="mt-0.5 accent-[#E5A93C]"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#F4F5F7]">
                                    <Palette className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                                    <span>ADN visual del proyecto</span>
                                    <span className="text-[11px] font-normal text-[#8D96A3]">
                                      ({dnaKeys.map((k) => DNA_FIELD_LABELS_ES[k]).join(', ')})
                                    </span>
                                  </div>
                                  <div className="space-y-0.5">
                                    {dnaKeys.slice(0, 3).map((k) => (
                                      <p
                                        key={k}
                                        className="text-[11.5px] text-[#AEB6C2] leading-snug line-clamp-2"
                                      >
                                        <span className="text-[#7D8590]">
                                          {DNA_FIELD_LABELS_ES[k]}:{' '}
                                        </span>
                                        {batchEdit.visualDnaPatch?.[k] || '(vacío)'}
                                      </p>
                                    ))}
                                  </div>
                                </div>
                              </label>
                            )}

                            {matchedPatches.length > 0 && (
                              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                                {matchedPatches.map((patch) => {
                                  const num = Math.round(Number(patch.sceneNumber));
                                  const targetScene = project.scenes.find((s) => s.number === num);
                                  const checked = !excludedSet.has(num);
                                  const changedLabels = getScenePatchSummaryLabelsEs(patch);
                                  const previewLine =
                                    patch.charactersInvolved ||
                                    patch.subjectAction ||
                                    patch.lighting ||
                                    patch.negativeInstructions ||
                                    patch.narrativeDescription ||
                                    '';

                                  return (
                                    <label
                                      key={`${msg.id}_patch_${num}`}
                                      className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0D0F13] border border-white/[0.07] cursor-pointer hover:border-white/[0.15] transition-colors"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleBatchScene(msg.id, num)}
                                        className="mt-0.5 accent-[#E5A93C]"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                          <span className="text-[12px] font-medium text-[#ECEEF2] truncate">
                                            Esc. {String(num).padStart(2, '0')} ·{' '}
                                            {patch.name?.trim() ||
                                              targetScene?.name ||
                                              'Sin título'}
                                          </span>
                                          {changedLabels.length > 0 && (
                                            <span className="text-[10.5px] font-mono text-[#E5A93C]">
                                              {changedLabels.join(' · ')}
                                            </span>
                                          )}
                                        </div>
                                        {previewLine && (
                                          <p className="text-[11.5px] text-[#9AA2AE] mt-0.5 line-clamp-2 leading-snug">
                                            {previewLine}
                                          </p>
                                        )}
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.07]">
                            <button
                              type="button"
                              disabled={nothingSelected}
                              onClick={() => handleApplyBatch(msg.id, batchEdit)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors disabled:opacity-45 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {nothingSelected
                                  ? 'Selecciona al menos un bloque'
                                  : `Aplicar cambios (${scopeSummaryParts.join(' + ')})`}
                              </span>
                            </button>
                            {isBatchApplied && (
                              <div className="flex items-center gap-2 ml-auto flex-wrap">
                                {dnaChecked && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigate('dna')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.05] text-[12px] text-[#C8CDD5] hover:text-white transition-colors whitespace-nowrap"
                                  >
                                    <span>Ver ADN visual</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onNavigate('prompt_builder')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.05] text-[12px] text-[#E5A93C] transition-colors whitespace-nowrap"
                                >
                                  <span>Ver prompts actualizados</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {msg.referenceDirectives && msg.referenceDirectives.length > 0 && (() => {
                      const directives = msg.referenceDirectives;
                      const msgIdx = messages.findIndex((m) => m.id === msg.id);
                      const recentUserMsgs =
                        msgIdx > 0
                          ? [...messages]
                              .slice(0, msgIdx)
                              .reverse()
                              .filter((m) => m.role === 'user')
                              .slice(0, 3)
                          : [];
                      const forwardableChatImages: Array<{ name: string; dataUrl: string }> = [];
                      const seenDataUrls = new Set<string>();
                      for (const uMsg of recentUserMsgs) {
                        for (const att of uMsg.attachments ?? []) {
                          if (
                            typeof att.dataUrl === 'string' &&
                            att.dataUrl.length > 0 &&
                            !seenDataUrls.has(att.dataUrl)
                          ) {
                            seenDataUrls.add(att.dataUrl);
                            forwardableChatImages.push({ name: att.name, dataUrl: att.dataUrl });
                          }
                          if (forwardableChatImages.length >= MAX_VISION_IMAGES) break;
                        }
                        if (forwardableChatImages.length >= MAX_VISION_IMAGES) break;
                      }
                      if (
                        selectedTargetRef &&
                        forwardableChatImages.length < MAX_VISION_IMAGES &&
                        !seenDataUrls.has(selectedTargetRef.dataUrl)
                      ) {
                        forwardableChatImages.unshift({
                          name: selectedTargetRef.name,
                          dataUrl: selectedTargetRef.dataUrl,
                        });
                      }

                      return (
                        <div className="w-full rounded-xl bg-[#12151B] border border-[#E5A93C]/40 p-4 space-y-3.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E5A93C]">
                                <ImagePlus className="w-3.5 h-3.5" />
                                <span>
                                  Indicaciones listas para el Generador de referencias (
                                  {directives.length})
                                </span>
                              </div>
                              <p className="text-[11.5px] text-[#9AA2AE] mt-0.5">
                                Envíalas directo al Estudio de referencias para editarlas o generar el prompt al instante.
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                            {directives.map((dir, dirIdx) => {
                              const catMeta = getReferenceCategoryMetaEs(dir.category);
                              const sentKey = `${msg.id}_ref_${dirIdx}`;
                              const wasSent = Boolean(sentRefDirectiveKeys[sentKey]);
                              const baseRefNames = (dir.baseLibraryReferenceNames ?? []).filter(
                                Boolean
                              );

                              return (
                                <div
                                  key={sentKey}
                                  className="rounded-lg bg-[#0D0F13] border border-white/[0.08] p-3 space-y-2.5"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <h4 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
                                        {directives.length > 1 ? `${dirIdx + 1}. ` : ''}
                                        {dir.titleEs}
                                      </h4>
                                      <div className="text-[11.5px] text-[#9AA2AE] mt-0.5 font-mono tabular-nums">
                                        {catMeta.label} · {dir.aspectRatio} ·{' '}
                                        {getVariationModeLabelEs(dir.variationMode)}
                                      </div>
                                    </div>
                                    {wasSent && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399]">
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Enviada</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="space-y-1.5 text-[12px]">
                                    <p className="text-[#D4D9E1] leading-snug">
                                      {dir.subjectBrief}
                                    </p>
                                    <div className="text-[11.5px] text-[#8D96A3]">
                                      <span className="text-[#7D8590]">Encuadre: </span>
                                      <span className="text-[#C8CDD5]">{dir.angleOrFraming}</span>
                                    </div>
                                    {dir.notes && (
                                      <div className="text-[11.5px] text-[#8D96A3]">
                                        <span className="text-[#7D8590]">Restricciones: </span>
                                        <span className="text-[#C8CDD5]">{dir.notes}</span>
                                      </div>
                                    )}
                                    {(baseRefNames.length > 0 ||
                                      forwardableChatImages.length > 0) && (
                                      <div className="text-[11.5px] text-[#9AA2AE]">
                                        <span className="text-[#7D8590]">
                                          Referencias base que se adjuntarán:{' '}
                                        </span>
                                        <span className="text-[#F4C874]">
                                          {[
                                            ...baseRefNames,
                                            ...forwardableChatImages.map((img) => img.name),
                                          ]
                                            .slice(0, MAX_VISION_IMAGES)
                                            .join(' · ')}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSentRefDirectiveKeys((prev) => ({
                                          ...prev,
                                          [sentKey]: true,
                                        }));
                                        onSendReferenceToStudio(
                                          directives,
                                          dirIdx,
                                          false,
                                          forwardableChatImages
                                        );
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1E26] hover:bg-[#232833] border border-white/[0.1] text-[12px] font-medium text-[#ECEEF2] transition-colors whitespace-nowrap"
                                    >
                                      <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
                                      <span>Cargar en Generador</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSentRefDirectiveKeys((prev) => ({
                                          ...prev,
                                          [sentKey]: true,
                                        }));
                                        onSendReferenceToStudio(
                                          directives,
                                          dirIdx,
                                          true,
                                          forwardableChatImages
                                        );
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12px] font-semibold transition-colors whitespace-nowrap"
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>Cargar y generar prompt</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-[#111419] border border-white/[0.08] px-4 py-3 text-[12.5px] text-[#9AA2AE]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A93C]" />
                <span>Gemini está analizando tu consulta…</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="px-5 lg:px-7 py-3.5 border-t border-white/[0.08] bg-[#0D0F13] shrink-0">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Attached Image Thumbnails */}
            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative flex items-center gap-2 rounded-lg bg-[#14171E] border border-[#E5A93C]/35 pr-7 overflow-hidden"
                  >
                    <div className="w-10 h-10 bg-[#0B0D11] shrink-0">
                      <ResilientImage
                        src={att.dataUrl}
                        alt={att.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[11.5px] text-[#ECEEF2] max-w-[140px] truncate">
                      {att.name}
                    </span>
                    <button
                      type="button"
                      title="Quitar imagen"
                      onClick={() =>
                        setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#9AA2AE] hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Library Picker Drawer */}
            {libraryPickerOpen && (
              <div className="rounded-xl bg-[#13161D] border border-white/[0.12] p-3 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#ECEEF2]">
                    Adjuntar referencia de tu Biblioteca visual
                  </span>
                  <button
                    type="button"
                    onClick={() => setLibraryPickerOpen(false)}
                    className="p-1 text-[#8D96A3] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {activeRefs.length === 0 ? (
                  <p className="text-[11.5px] text-[#7D8590]">
                    No hay referencias activas en tu Biblioteca visual.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                    {activeRefs.map((ref) => (
                      <button
                        key={ref.id}
                        type="button"
                        onClick={() => handleAttachLibraryRef(ref.id)}
                        className="flex items-center gap-2 p-1.5 rounded-lg bg-[#181C24] hover:bg-[#202631] border border-white/[0.08] text-left transition-colors"
                      >
                        <div className="w-9 h-9 rounded overflow-hidden bg-[#0B0D11] shrink-0">
                          <ResilientImage
                            src={ref.dataUrl}
                            alt={ref.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[11.5px] text-[#ECEEF2] truncate">{ref.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="space-y-2"
            >
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  isRefStudioMode
                    ? 'Describe la referencia que quieres crear o variar, dicta por voz o adjunta hasta 6 imágenes… (Enter para enviar)'
                    : 'Escribe, dicta con micrófono o pega/sube hasta 6 imágenes de referencia… (Enter para enviar)'
                }
                className="w-full rounded-xl bg-[#14171D] border border-white/[0.1] px-3.5 py-2.5 text-[13px] text-[#ECEEF2] placeholder:text-[#5C6470] focus:outline-none focus:border-[#E5A93C] resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={chatFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) void handleAttachFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={sending || pendingAttachments.length >= MAX_VISION_IMAGES}
                    onClick={() => chatFileInputRef.current?.click()}
                    title={`Subir imagen de referencia o fotograma (máx. ${MAX_VISION_IMAGES})`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161920] hover:bg-[#1E232D] border border-white/[0.1] text-[12px] text-[#C8CDD5] hover:text-white transition-colors disabled:opacity-45 whitespace-nowrap"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>
                      Subir imagen{pendingAttachments.length > 0 ? ` (${pendingAttachments.length}/${MAX_VISION_IMAGES})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={sending || pendingAttachments.length >= MAX_VISION_IMAGES}
                    onClick={() => setLibraryPickerOpen((v) => !v)}
                    title="Adjuntar una referencia existente de la Biblioteca visual"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] transition-colors disabled:opacity-45 whitespace-nowrap ${
                      libraryPickerOpen
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#F4C874]'
                        : 'bg-[#161920] hover:bg-[#1E232D] border-white/[0.1] text-[#C8CDD5] hover:text-white'
                    }`}
                  >
                    <Images className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>Biblioteca</span>
                  </button>

                  <VoiceDictationButton
                    compact
                    disabled={sending}
                    onTranscript={handleAppendTranscript}
                    onNotify={onNotify}
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12.5px] font-semibold transition-colors disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Contextual Right Inspector */}
      <InspectorPanel
        open={inspectorOpen}
        onClose={onCloseInspector}
        title="Contexto enviado a Gemini"
      >
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-[14px] font-semibold text-[#F4F5F7]">
              Contexto activo del proyecto
            </h3>
            <p className="text-[12px] text-[#7D8590] mt-0.5">
              Gemini recibe esta información junto a las imágenes que adjuntes en el chat.
            </p>
          </div>

          <dl className="space-y-2 text-[12px] pt-2 border-t border-white/[0.08]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Proyecto</dt>
              <dd className="text-[#ECEEF2] text-right truncate max-w-[165px]">
                {project.name}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Enfoque activo</dt>
              <dd className="text-[#F4C874] text-right truncate max-w-[165px]">
                {isRefStudioMode
                  ? selectedTargetRef
                    ? `Variar: ${selectedTargetRef.name}`
                    : 'Generador de referencias'
                  : activeScene
                    ? `Esc. ${String(activeScene.number).padStart(2, '0')} · ${activeScene.name || 'Sin título'}`
                    : 'Proyecto general'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Secuencia total</dt>
              <dd className="font-mono tabular-nums text-[#ECEEF2]">
                {project.scenes.length} escenas · {formatDuration(totalDuration)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#7D8590]">Referencias activas</dt>
              <dd className="font-mono tabular-nums text-[#ECEEF2]">
                {activeRefs.length}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <div className="text-[12px] font-medium text-[#C8CDD5]">Accesos directos</div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('scene_director')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#15181E] hover:bg-[#1C2028] border border-white/[0.08] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <span>Director de escenas</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('prompt_builder')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#15181E] hover:bg-[#1C2028] border border-white/[0.08] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <span>Constructor de prompts</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('animation_director')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#15181E] hover:bg-[#1C2028] border border-white/[0.08] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <span>Director de animación</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reference_studio')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#15181E] hover:bg-[#1C2028] border border-white/[0.08] text-[12px] text-[#ECEEF2] transition-colors"
              >
                <span>Estudio de referencias</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
              </button>
            </div>
          </div>
        </div>
      </InspectorPanel>
    </div>
  );
};

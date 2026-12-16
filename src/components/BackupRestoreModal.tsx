import React, { useRef, useState } from 'react';
import { Check, Download, FileJson, FolderUp, Upload, X } from 'lucide-react';
import {
  BackupImportSummary,
  downloadWorkspaceBackup,
  parseWorkspaceBackupJson,
} from '../services/backupService';
import { Project } from '../types/project';

interface BackupRestoreModalProps {
  open: boolean;
  projects: Project[];
  activeProject: Project;
  onClose: () => void;
  onRestoreProjects: (
    importedProjects: Project[],
    mode: 'merge' | 'replace',
    preferredActiveId?: string
  ) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  open,
  projects,
  activeProject,
  onClose,
  onRestoreProjects,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsed, setParsed] = useState<BackupImportSummary | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleExportAll = () => {
    const res = downloadWorkspaceBackup(projects, activeProject.id);
    onNotify('success', `Respaldo descargado: ${res.fileName}`);
  };

  const handleExportActive = () => {
    const safeSlug = activeProject.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);
    const res = downloadWorkspaceBackup([activeProject], activeProject.id, safeSlug || 'proyecto');
    onNotify('success', `Proyecto exportado: ${res.fileName}`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const summary = parseWorkspaceBackupJson(text);
      setParsed(summary);
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : 'Error al leer el respaldo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = () => {
    if (!parsed) return;
    onRestoreProjects(parsed.projects, mode, parsed.activeProjectId);
    setParsed(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#111317] border border-white/[0.1] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-[#14171D]">
          <div className="flex items-center gap-2.5">
            <FileJson className="w-4 h-4 text-[#E5A93C]" />
            <h2 className="text-[14px] font-semibold text-[#F4F5F7]">
              Respaldar y Restaurar Proyectos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#9AA2AE] hover:text-[#F4F5F7] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Export section */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
              Exportar respaldo local (.json)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportAll}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#E5A93C] hover:bg-[#EEB752] text-[#0B0C0E] text-[12.5px] font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Todo ({projects.length})</span>
              </button>
              <button
                type="button"
                onClick={handleExportActive}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-[#ECEEF2] text-[12.5px] font-medium transition-colors"
              >
                <Download className="w-4 h-4 text-[#E5A93C]" />
                <span className="truncate">Solo proyecto actual</span>
              </button>
            </div>
          </div>

          <div className="h-px bg-white/[0.07]" />

          {/* Import section */}
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9AA2AE]">
              Restaurar desde archivo .json
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-white/[0.18] hover:border-[#E5A93C]/60 bg-[#0D0F13] hover:bg-[#14171D] text-[12.5px] text-[#D1D5DB] transition-colors"
            >
              <FolderUp className="w-4 h-4 text-[#E5A93C]" />
              <span>Seleccionar archivo de respaldo (.json)</span>
            </button>

            {error && (
              <p className="text-[12px] text-red-300 bg-red-500/10 border border-red-400/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {parsed && (
              <div className="rounded-xl bg-[#151820] border border-white/[0.1] p-3.5 space-y-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#F4F5F7]">
                    {parsed.projects.length} proyecto(s) listo(s) para importar
                  </span>
                  <span className="font-mono text-[11px] text-[#9AA2AE]">
                    {parsed.totalScenes} esc. · {parsed.totalReferences} refs
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('merge')}
                    className={`px-3 py-2 rounded-lg border text-[12px] text-left transition-colors ${
                      mode === 'merge'
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#F4F5F7]'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA2AE]'
                    }`}
                  >
                    <div className="font-semibold">Combinar</div>
                    <div className="text-[10.5px] opacity-80">Conserva tus proyectos actuales</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`px-3 py-2 rounded-lg border text-[12px] text-left transition-colors ${
                      mode === 'replace'
                        ? 'bg-red-500/15 border-red-400/50 text-red-100'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA2AE]'
                    }`}
                  >
                    <div className="font-semibold">Reemplazar todo</div>
                    <div className="text-[10.5px] opacity-80">Sustituye el espacio local</div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#34D399] hover:bg-[#4ADE80] text-[#0B0C0E] text-[12.5px] font-semibold transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirmar restauración</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

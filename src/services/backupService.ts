import { Project } from '../types/project';

export interface WorkspaceBackupPayload {
  schemaVersion: 1;
  app: 'ips-visual-engine';
  exportedAt: number;
  activeProjectId?: string;
  projects: Project[];
}

export interface BackupImportSummary {
  projects: Project[];
  activeProjectId?: string;
  exportedAt?: number;
  totalScenes: number;
  totalReferences: number;
}

export function createWorkspaceBackupPayload(
  projects: Project[],
  activeProjectId?: string
): WorkspaceBackupPayload {
  return {
    schemaVersion: 1,
    app: 'ips-visual-engine',
    exportedAt: Date.now(),
    activeProjectId,
    projects,
  };
}

export function buildBackupFileName(prefix = 'ips_visual_engine_respaldo'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
    now.getHours()
  )}${pad(now.getMinutes())}`;
  return `${prefix}_${stamp}.json`;
}

export function downloadWorkspaceBackup(
  projects: Project[],
  activeProjectId?: string,
  customPrefix?: string
): { fileName: string; sizeBytes: number } {
  const payload = createWorkspaceBackupPayload(projects, activeProjectId);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const fileName = buildBackupFileName(customPrefix);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { fileName, sizeBytes: blob.size };
}

export function parseWorkspaceBackupJson(rawText: string): BackupImportSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo seleccionado no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de respaldo no reconocido.');
  }

  const obj = parsed as Record<string, unknown>;
  let rawProjects: unknown[] = [];

  if (Array.isArray(obj.projects)) {
    rawProjects = obj.projects;
  } else if (typeof obj.id === 'string' && Array.isArray(obj.scenes)) {
    rawProjects = [obj];
  } else {
    throw new Error('El archivo no contiene proyectos válidos de IPS Visual Engine.');
  }

  const validProjects = rawProjects.filter(
    (p): p is Project =>
      Boolean(p) &&
      typeof p === 'object' &&
      typeof (p as Project).id === 'string' &&
      typeof (p as Project).name === 'string' &&
      Array.isArray((p as Project).scenes)
  );

  if (validProjects.length === 0) {
    throw new Error('No se encontraron proyectos válidos dentro del respaldo.');
  }

  const totalScenes = validProjects.reduce((acc, p) => acc + (p.scenes?.length ?? 0), 0);
  const totalReferences = validProjects.reduce((acc, p) => acc + (p.references?.length ?? 0), 0);

  return {
    projects: validProjects,
    activeProjectId: typeof obj.activeProjectId === 'string' ? obj.activeProjectId : validProjects[0]?.id,
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : undefined,
    totalScenes,
    totalReferences,
  };
}

export function mergeImportedProjects(
  existingProjects: Project[],
  importedProjects: Project[],
  mode: 'merge' | 'replace'
): Project[] {
  if (mode === 'replace') {
    return importedProjects;
  }

  const byId = new Map<string, Project>();
  for (const p of existingProjects) byId.set(p.id, p);
  for (const imp of importedProjects) {
    byId.set(imp.id, imp);
  }
  return Array.from(byId.values()).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

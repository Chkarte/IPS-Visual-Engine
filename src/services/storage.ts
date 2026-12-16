import {
  getSceneReferencePriorityMeta,
  getSceneReferenceRoleMeta,
  resolveAutomaticFramingDefinition,
  resolveSceneReferenceControl,
} from '../data/catalogs';
import { migrateMotoScene6BrakeToRearShock } from '../data/techVehicleTemplate';
import { Project, Scene, VisualReference } from '../types/project';

const DB_NAME = 'IPSVisualEngineDB';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const SILENT_CIV_MIGRATION_KEY = 'ips_visual_engine_silent_civ_checked_v1';

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
      };
      db.onclose = () => {
        cachedDbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error ?? new Error('No se pudo abrir IndexedDB'));
    };
  });
  return cachedDbPromise;
}

const SKIP_RENAME_KEYS = new Set([
  'id',
  'dataUrl',
  'coverImageUrl',
  'mimeType',
  'activeVersionId',
  'promotedToReferenceId',
  'comparedReferenceId',
  'derivedFromReferenceId',
  'selectedReferenceIds',
  'endKeyframeReferenceId',
  'videoDataUrl',
]);

export function replaceSilentCivilizationText(input: string): string {
  if (!input || !/civilization/i.test(input)) return input;
  return input.replace(
    /(?<![a-zA-Z0-9])(the[\s_-]+)?(silent)([\s_-]+)(civilization)(?![a-zA-Z0-9])/gi,
    (_m, thePart = '', silentPart: string, sep: string, civPart: string) => {
      const isAllUpper = civPart === civPart.toUpperCase();
      const isCapitalized = civPart[0] === civPart[0].toUpperCase();
      const covenant = isAllUpper ? 'COVENANT' : isCapitalized ? 'Covenant' : 'covenant';
      return `${thePart}${silentPart}${sep}${covenant}`;
    }
  );
}

function deepRenameProjectStrings(value: unknown, changedRef: { changed: boolean }): unknown {
  if (typeof value === 'string') {
    const next = replaceSilentCivilizationText(value);
    if (next !== value) changedRef.changed = true;
    return next;
  }
  if (Array.isArray(value)) {
    let arrayChanged = false;
    const mapped = value.map((item) => {
      const before = changedRef.changed;
      const nextItem = deepRenameProjectStrings(item, changedRef);
      if (changedRef.changed !== before || nextItem !== item) arrayChanged = true;
      return nextItem;
    });
    return arrayChanged ? mapped : value;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    let objChanged = false;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (SKIP_RENAME_KEYS.has(k)) {
        out[k] = v;
        continue;
      }
      const nextVal = deepRenameProjectStrings(v, changedRef);
      if (nextVal !== v) objChanged = true;
      out[k] = nextVal;
    }
    return objChanged ? out : value;
  }
  return value;
}

export function migrateSilentCivilizationProjectName(project: Project): {
  project: Project;
  changed: boolean;
} {
  const ref = { changed: false };
  const migrated = deepRenameProjectStrings(project, ref) as Project;
  if (!ref.changed) {
    return { project, changed: false };
  }
  return {
    project: {
      ...migrated,
      updatedAt: Date.now(),
    },
    changed: true,
  };
}

const SILENT_COVENANT_COVER_MIGRATION_KEY =
  'ips_visual_engine_silent_covenant_metal_cover_v1';

function isSilentCovenantProject(project: Project): boolean {
  return (
    project.id === 'proj_1796046845913_tsdim' ||
    /(?:^|[^a-zA-Z0-9])the[\s_-]+silent[\s_-]+(?:covenant|civilization)(?:$|[^a-zA-Z0-9])/i.test(
      project.name || ''
    )
  );
}

function findSilentCovenantMetalSymbolReference(project: Project): VisualReference | undefined {
  const refs = (project.references ?? []).filter((ref) => Boolean(ref.dataUrl?.trim()));
  if (refs.length === 0) return undefined;

  const activeRefs = refs.filter((ref) => !ref.archived);
  const pool = activeRefs.length > 0 ? activeRefs : refs;

  return (
    pool.find((ref) => ref.id === 'ref_1796090562850_0_sdr6') ??
    pool.find((ref) =>
      /(?:r07[\s_-]+.*aged[\s_-]*metal|aged[\s_-]*metal)/i.test(
        `${ref.name ?? ''} ${ref.fileName ?? ''}`
      )
    ) ??
    pool.find((ref) =>
      /aged\s+bronze|oxidized\s+metallic/i.test(ref.description ?? '')
    )
  );
}

export function migrateSilentCovenantMetalCover(
  project: Project,
  options?: { force?: boolean }
): {
  project: Project;
  changed: boolean;
  matchedProject: boolean;
} {
  if (!isSilentCovenantProject(project)) {
    return { project, changed: false, matchedProject: false };
  }

  const targetRef = findSilentCovenantMetalSymbolReference(project);
  if (!targetRef?.dataUrl) {
    return { project, changed: false, matchedProject: true };
  }

  const hasExistingCover = Boolean(project.coverImageUrl?.trim());
  if (!options?.force && hasExistingCover) {
    return { project, changed: false, matchedProject: true };
  }

  if (project.coverImageUrl === targetRef.dataUrl) {
    return { project, changed: false, matchedProject: true };
  }

  return {
    project: {
      ...project,
      coverImageUrl: targetRef.dataUrl,
      updatedAt: Date.now(),
    },
    changed: true,
    matchedProject: true,
  };
}

function hasMigrationFlag(key: string): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markMigrationFlag(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, '1');
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export async function loadAllProjects(): Promise<Project[]> {
  const db = await openDatabase();
  const rawList = await new Promise<Project[]>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.getAll();
    req.onsuccess = () => {
      resolve((req.result as Project[]) ?? []);
    };
    req.onerror = () => reject(req.error ?? new Error('Error al leer proyectos'));
  });

  const shouldForceCoverMigration = !hasMigrationFlag(SILENT_COVENANT_COVER_MIGRATION_KEY);
  const shouldCheckSilentCiv = !hasMigrationFlag(SILENT_CIV_MIGRATION_KEY);
  let matchedSilentCovenantWithMetalRef = false;

  const migratedList: Project[] = [];
  for (const proj of rawList) {
    const renamed = shouldCheckSilentCiv
      ? migrateSilentCivilizationProjectName(proj)
      : { project: proj, changed: false };
    const covered = shouldForceCoverMigration
      ? migrateSilentCovenantMetalCover(renamed.project, { force: true })
      : { project: renamed.project, changed: false, matchedProject: false };
    if (covered.matchedProject && Boolean(covered.project.coverImageUrl?.trim())) {
      matchedSilentCovenantWithMetalRef = true;
    }
    const rearShockMigrated = migrateMotoScene6BrakeToRearShock(covered.project);
    const nextProj = rearShockMigrated.project;
    if (renamed.changed || covered.changed || rearShockMigrated.changed) {
      try {
        await saveProjectToDb(nextProj);
      } catch {
        // Keep migrated copy in memory if IndexedDB write fails
      }
    }
    migratedList.push(nextProj);
  }

  if (shouldCheckSilentCiv) {
    markMigrationFlag(SILENT_CIV_MIGRATION_KEY);
  }
  if (shouldForceCoverMigration && matchedSilentCovenantWithMetalRef) {
    markMigrationFlag(SILENT_COVENANT_COVER_MIGRATION_KEY);
  }

  migratedList.sort((a, b) => b.updatedAt - a.updatedAt);
  return migratedList;
}

export async function saveProjectToDb(project: Project): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.put(project);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Error al guardar el proyecto'));
  });
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.delete(projectId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Error al eliminar el proyecto'));
  });
}

export function readFileAsDataUrl(file: File): Promise<{
  dataUrl: string;
  width?: number;
  height?: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onload = () => {
        const naturalW = img.naturalWidth || 0;
        const naturalH = img.naturalHeight || 0;
        const maxDim = 1920;
        const needsResize = naturalW > maxDim || naturalH > maxDim;
        const needsCompress = file.size > 480_000 || rawDataUrl.length > 650_000;

        if (!needsResize && !needsCompress) {
          resolve({ dataUrl: rawDataUrl, width: naturalW, height: naturalH });
          return;
        }

        try {
          const scale = Math.min(1, maxDim / Math.max(naturalW || 1, naturalH || 1));
          const targetW = Math.max(1, Math.round(naturalW * scale));
          const targetH = Math.max(1, Math.round(naturalH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawDataUrl, width: naturalW, height: naturalH });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const optimized = canvas.toDataURL('image/jpeg', 0.86);
          if (optimized && optimized.length < rawDataUrl.length) {
            resolve({ dataUrl: optimized, width: targetW, height: targetH });
          } else {
            resolve({ dataUrl: rawDataUrl, width: naturalW, height: naturalH });
          }
        } catch {
          resolve({ dataUrl: rawDataUrl, width: naturalW, height: naturalH });
        }
      };
      img.onerror = () => resolve({ dataUrl: rawDataUrl });
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function ensurePortableDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:')) return url;
  try {
    const response = await fetch(url);
    if (!response.ok) return url;
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result ?? url));
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

async function dataUrlOrAssetToBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('No se pudo obtener la imagen para descarga');
  }
  return await response.blob();
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

/**
 * Exports a complete self-contained project JSON package with all reference images,
 * cover image, and scene image versions embedded as base64 Data URLs.
 */
export async function exportProjectPackage(project: Project): Promise<void> {
  const coverImageUrl = project.coverImageUrl
    ? await ensurePortableDataUrl(project.coverImageUrl)
    : undefined;
  const references = await Promise.all(
    project.references.map(async (ref) => ({
      ...ref,
      dataUrl: await ensurePortableDataUrl(ref.dataUrl),
    }))
  );
  const scenes = await Promise.all(
    project.scenes.map(async (scene) => ({
      ...scene,
      versions: await Promise.all(
        scene.versions.map(async (ver) => ({
          ...ver,
          dataUrl: await ensurePortableDataUrl(ver.dataUrl),
        }))
      ),
    }))
  );

  const exportPayload = {
    format: 'ips-visual-engine-project',
    exportedAt: new Date().toISOString(),
    project: {
      ...project,
      coverImageUrl,
      references,
      scenes,
    },
  };

  const jsonBlob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: 'application/json',
  });
  const slug = sanitizeFileName(project.name || 'proyecto') || 'proyecto';
  triggerBlobDownload(jsonBlob, `${slug}.ips.json`);
}

export function cloneProjectWithFreshIds(
  source: Project,
  options?: {
    name?: string;
    createdAt?: number;
    updatedAt?: number;
    idPrefix?: string;
  }
): Project {
  const now = options?.updatedAt ?? Date.now();
  const suffix = Math.random().toString(36).slice(2, 7);
  const cloned = JSON.parse(JSON.stringify(source)) as Project;

  const refIdMap = new Map<string, string>();
  const remappedRefs: VisualReference[] = (cloned.references ?? []).map((ref, idx) => {
    const freshId = `ref_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    refIdMap.set(ref.id, freshId);
    return {
      ...ref,
      id: freshId,
    };
  });

  const finalRefs: VisualReference[] = remappedRefs.map((ref) => ({
    ...ref,
    derivedFromReferenceId: ref.derivedFromReferenceId
      ? (refIdMap.get(ref.derivedFromReferenceId) ?? ref.derivedFromReferenceId)
      : undefined,
  }));

  const mapRefId = (id: string): string => refIdMap.get(id) ?? id;

  const remappedScenes: Scene[] = (cloned.scenes ?? []).map((scene, sIdx) => {
    const freshSceneId = `scn_${now}_${sIdx}_${Math.random().toString(36).slice(2, 6)}`;

    const versionIdMap = new Map<string, string>();
    const remappedVersions = (scene.versions ?? []).map((ver, vIdx) => {
      const freshVerId = `ver_${now}_${sIdx}_${vIdx}_${Math.random().toString(36).slice(2, 5)}`;
      versionIdMap.set(ver.id, freshVerId);
      return {
        ...ver,
        id: freshVerId,
        promotedToReferenceId: ver.promotedToReferenceId
          ? mapRefId(ver.promotedToReferenceId)
          : undefined,
      };
    });

    const remappedRefControls = scene.referenceControls
      ? Object.fromEntries(
          Object.entries(scene.referenceControls).map(([oldRefId, ctrl]) => [
            mapRefId(oldRefId),
            ctrl,
          ])
        )
      : undefined;

    const remappedRefIntel = scene.referenceIntelligence
      ? {
          ...scene.referenceIntelligence,
          excludedRecommendedRefIds: scene.referenceIntelligence.excludedRecommendedRefIds
            ? scene.referenceIntelligence.excludedRecommendedRefIds.map(mapRefId)
            : undefined,
          preparedReferenceMap: scene.referenceIntelligence.preparedReferenceMap
            ? Object.fromEntries(
                Object.entries(scene.referenceIntelligence.preparedReferenceMap).map(
                  ([origId, derivedId]) => [mapRefId(origId), mapRefId(derivedId)]
                )
              )
            : undefined,
        }
      : undefined;

    return {
      ...scene,
      id: freshSceneId,
      selectedReferenceIds: (scene.selectedReferenceIds ?? []).map(mapRefId),
      referenceControls: remappedRefControls,
      referenceIntelligence: remappedRefIntel,
      versions: remappedVersions,
      activeVersionId: scene.activeVersionId
        ? (versionIdMap.get(scene.activeVersionId) ?? scene.activeVersionId)
        : null,
      continuity: scene.continuity
        ? {
            ...scene.continuity,
            comparedReferenceId: scene.continuity.comparedReferenceId
              ? mapRefId(scene.continuity.comparedReferenceId)
              : null,
          }
        : scene.continuity,
    };
  });

  return {
    ...cloned,
    id: `${options?.idPrefix ?? 'proj'}_${now}_${suffix}`,
    name: options?.name ?? cloned.name,
    createdAt: options?.createdAt ?? cloned.createdAt ?? now,
    updatedAt: now,
    references: finalRefs,
    scenes: remappedScenes,
  };
}

export async function parseImportedProjectFile(file: File): Promise<Project> {
  const rawText = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo no contiene JSON válido.');
  }

  const candidate =
    typeof parsed === 'object' &&
    parsed !== null &&
    'project' in parsed &&
    typeof (parsed as { project: unknown }).project === 'object'
      ? (parsed as { project: Project }).project
      : (parsed as Project);

  if (
    !candidate ||
    typeof candidate.name !== 'string' ||
    !candidate.visualDna ||
    !Array.isArray(candidate.references) ||
    !Array.isArray(candidate.scenes)
  ) {
    throw new Error('La estructura del archivo no corresponde a un proyecto de IPS Visual Engine.');
  }

  const now = Date.now();
  const cloned = cloneProjectWithFreshIds(candidate, {
    name: candidate.name.trim() || 'Proyecto importado',
    createdAt: candidate.createdAt || now,
    updatedAt: now,
  });
  const renamed = migrateSilentCivilizationProjectName(cloned).project;
  return migrateSilentCovenantMetalCover(renamed, { force: false }).project;
}

export async function downloadSingleReference(
  ref: VisualReference,
  orderIndex?: number
): Promise<void> {
  const blob = await dataUrlOrAssetToBlob(ref.dataUrl);
  const extMatch = ref.fileName.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : blob.type.includes('png') ? 'png' : 'jpg';
  const prefix = orderIndex !== undefined ? `${String(orderIndex).padStart(2, '0')}_` : '';
  const safeBase = sanitizeFileName(ref.name || 'referencia') || 'referencia';
  triggerBlobDownload(blob, `${prefix}${safeBase}.${ext}`);
}

/**
 * Bundles all selected references for a scene in exact upload order into a single ZIP file,
 * plus an index manifest (.txt) describing each reference's role and upload sequence.
 */
export async function downloadReferencesZip(
  projectName: string,
  sceneNumber: number,
  sceneName: string,
  orderedRefs: VisualReference[],
  scene?: Scene
): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const framingSpec = scene ? resolveAutomaticFramingDefinition(scene) : null;
  const manifestLines: string[] = [
    `IPS Visual Engine — Paquete de referencias`,
    `Proyecto: ${projectName}`,
    `Escena ${String(sceneNumber).padStart(2, '0')}: ${sceneName}`,
    ...(framingSpec
      ? [
          `Bloqueo de encuadre: ${framingSpec.enabled ? 'Activo' : 'Desactivado'} (${framingSpec.shotLabelEs} · Escala: ${framingSpec.subjectScaleLabelEs} · Fondo: ${framingSpec.backgroundVisibilityLabelEs})`,
        ]
      : []),
    `Orden estricto de carga sincronizado con el manifiesto del prompt:`,
    '',
  ];

  for (let i = 0; i < orderedRefs.length; i++) {
    const ref = orderedRefs[i];
    const idx = String(i + 1).padStart(2, '0');
    const blob = await dataUrlOrAssetToBlob(ref.dataUrl);
    const extMatch = ref.fileName.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1] : blob.type.includes('png') ? 'png' : 'jpg';
    const safeBase = sanitizeFileName(ref.name || `ref_${idx}`) || `ref_${idx}`;
    const lookupRef: VisualReference =
      scene && ref.derivedFromReferenceId && !scene.referenceControls?.[ref.id]
        ? { ...ref, id: ref.derivedFromReferenceId }
        : ref;
    const ctrl = scene ? resolveSceneReferenceControl(scene, lookupRef) : null;
    const roleSlug = ctrl ? ctrl.role : ref.role;
    const fileName = `${idx}_${roleSlug}_${safeBase}.${ext}`;
    zip.file(fileName, blob);

    const preparedTag = ref.derivedFromReferenceId ? ' [Recorte preparado no destructivo]' : '';
    if (ctrl) {
      const roleMeta = getSceneReferenceRoleMeta(ctrl.role);
      const prioMeta = getSceneReferencePriorityMeta(ctrl.priority);
      const customNote = ctrl.instructions.trim();
      manifestLines.push(
        `#${idx} | ${fileName}${preparedTag} | Función: ${roleMeta.label} (${roleMeta.englishLabel}) | Prioridad: ${prioMeta.label} (${prioMeta.englishLabel}) | ${
          customNote || ref.description || 'Sin instrucciones adicionales'
        }`
      );
    } else {
      manifestLines.push(
        `#${idx} | ${fileName}${preparedTag} | Rol: ${ref.role} | Prioridad: ${ref.priority}/5 | ${ref.description || 'Sin descripción'}`
      );
    }
  }

  zip.file('00_ORDEN_DE_CARGA.txt', manifestLines.join('\n'));

  const content = await zip.generateAsync({ type: 'blob' });
  const slug = sanitizeFileName(`${projectName}_escena_${sceneNumber}`) || 'referencias';
  triggerBlobDownload(content, `${slug}_referencias.zip`);
}

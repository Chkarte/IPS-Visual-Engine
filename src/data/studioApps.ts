import { Project, ProjectProductionType } from '../types/project';

export type StudioAppId = ProjectProductionType;

export interface StudioAppDefinition {
  id: StudioAppId;
  name: string;
  shortName: string;
  subtitle: string;
  badge: string;
  description: string;
  accentHex: string;
  accentSoftBg: string;
  accentBorder: string;
  accentText: string;
  defaultAspectRatio: '9:16' | '16:9';
  defaultSceneCount: number;
  emptyStateTitle: string;
  emptyStateDescription: string;
}

export const STUDIO_APPS: readonly StudioAppDefinition[] = [
  {
    id: 'narrative',
    name: 'IPS Cinema Narrative',
    shortName: 'Narración',
    subtitle: 'App de Narración Continua',
    badge: 'Cinema · Historia',
    description:
      'Producciones cinematográficas con arco dramático continuo, personajes, locaciones y control total de continuidad escena por escena.',
    accentHex: '#E5A93C',
    accentSoftBg: 'bg-[#E5A93C]/12',
    accentBorder: 'border-[#E5A93C]/45',
    accentText: 'text-[#F4C874]',
    defaultAspectRatio: '9:16',
    defaultSceneCount: 8,
    emptyStateTitle: 'Aún no hay proyectos en IPS Cinema Narrative',
    emptyStateDescription:
      'Crea tu primer cortometraje o serie vertical de narración continua sin mezclarse con otros estilos.',
  },
  {
    id: 'ambiance',
    name: 'IPS Ambiance Worlds',
    shortName: 'Ambiance',
    subtitle: 'Estudio Ambiance Unificado',
    badge: 'Esc. 00–08 · ADN Vision · Sin música',
    description:
      'Estudio unificado para mundos atmosféricos: sube Imagen Semilla o elige Mundo Libre, sincroniza ADN con Gemini Vision y genera las 9 escenas (00–08) con audio ambiental natural.',
    accentHex: '#38BDF8',
    accentSoftBg: 'bg-[#38BDF8]/12',
    accentBorder: 'border-[#38BDF8]/45',
    accentText: 'text-[#7DD3FC]',
    defaultAspectRatio: '16:9',
    defaultSceneCount: 8,
    emptyStateTitle: 'Aún no hay proyectos en IPS Ambiance Worlds',
    emptyStateDescription:
      'Crea tu primer mundo atmosférico en el Estudio Ambiance con Escena 00 en loop fijo y 8 planos coherentes.',
  },
  {
    id: 'tech_vehicle',
    name: 'IPS Hi-Tech Sony Garage',
    shortName: 'Hi-Tech Sony',
    subtitle: 'App de Vehículos Hi-Tech × Sony',
    badge: '9:16 · Toda cerrada · Sin audio',
    description:
      'Prototipos experimentales hiperrealistas (Moto o Auto totalmente cerrados) fusionados con productos Sony en formato vertical 9:16 sin audio.',
    accentHex: '#34D399',
    accentSoftBg: 'bg-[#34D399]/12',
    accentBorder: 'border-[#34D399]/45',
    accentText: 'text-[#6EE7B7]',
    defaultAspectRatio: '9:16',
    defaultSceneCount: 8,
    emptyStateTitle: 'Aún no hay proyectos en IPS Hi-Tech Sony Garage',
    emptyStateDescription:
      'Elige Moto o Auto, sube el vehículo base + el producto Sony y genera las 8 escenas 9:16 hiperrealistas.',
  },
];

export const STUDIO_APP_STORAGE_KEY = 'ips_active_studio_app_v1';

export function getStudioAppMeta(appId: StudioAppId): StudioAppDefinition {
  return STUDIO_APPS.find((a) => a.id === appId) ?? STUDIO_APPS[0];
}

export function getProjectAppId(project: Pick<Project, 'productionType'>): StudioAppId {
  if (project.productionType === 'ambiance') return 'ambiance';
  if (project.productionType === 'tech_vehicle') return 'tech_vehicle';
  return 'narrative';
}

export function filterProjectsByApp(projects: Project[], appId: StudioAppId): Project[] {
  return projects.filter((project) => getProjectAppId(project) === appId);
}

export function resolveInitialStudioApp(projects: Project[]): StudioAppId {
  if (typeof window !== 'undefined') {
    const urlApp = new URLSearchParams(window.location.search).get('app');
    if (urlApp === 'narrative' || urlApp === 'ambiance' || urlApp === 'tech_vehicle') {
      return urlApp;
    }
    try {
      const saved = window.localStorage.getItem(STUDIO_APP_STORAGE_KEY);
      if (saved === 'narrative' || saved === 'ambiance' || saved === 'tech_vehicle') {
        return saved;
      }
    } catch {
      // Ignore storage failures
    }
  }
  if (projects.length > 0) {
    return getProjectAppId(projects[0]);
  }
  return 'narrative';
}

export function persistActiveStudioApp(appId: StudioAppId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_APP_STORAGE_KEY, appId);
    const url = new URL(window.location.href);
    url.searchParams.set('app', appId);
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history/storage restrictions in sandboxed frames
  }
}

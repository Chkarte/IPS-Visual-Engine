import { Project, Scene } from '../types/project';
import { buildContextualAnimationPrompt, runAdaptivePromptEngine } from './adaptivePromptEngine';
import { GeneratedSceneBlueprint } from './geminiClient';

export function applyGeneratedSceneBlueprint(
  project: Project,
  scene: Scene,
  blueprint: GeneratedSceneBlueprint,
  customBrief?: string
): Scene {
  const nextAnimation = {
    ...scene.animation,
    ...(blueprint.animation?.cameraMovement
      ? { cameraMovement: blueprint.animation.cameraMovement }
      : {}),
    ...(blueprint.animation?.intensity ? { intensity: blueprint.animation.intensity } : {}),
    ...(blueprint.animation?.cameraNotes !== undefined
      ? { cameraNotes: blueprint.animation.cameraNotes }
      : {}),
    ...(blueprint.animation?.subjectMovement !== undefined
      ? { subjectMovement: blueprint.animation.subjectMovement }
      : {}),
    ...(blueprint.animation?.environmentalMovement !== undefined
      ? { environmentalMovement: blueprint.animation.environmentalMovement }
      : {}),
    ...(blueprint.animation?.motionRestrictions !== undefined
      ? { motionRestrictions: blueprint.animation.motionRestrictions }
      : {}),
  };

  const updated: Scene = {
    ...scene,
    ...(blueprint.name?.trim() ? { name: blueprint.name.trim() } : {}),
    ...(blueprint.narrativeDescription !== undefined
      ? { narrativeDescription: blueprint.narrativeDescription }
      : {}),
    ...(blueprint.charactersInvolved !== undefined
      ? { charactersInvolved: blueprint.charactersInvolved }
      : {}),
    ...(blueprint.locationAndEnvironment !== undefined
      ? { locationAndEnvironment: blueprint.locationAndEnvironment }
      : {}),
    ...(blueprint.subjectAction !== undefined ? { subjectAction: blueprint.subjectAction } : {}),
    ...(blueprint.composition !== undefined ? { composition: blueprint.composition } : {}),
    ...(blueprint.lighting !== undefined ? { lighting: blueprint.lighting } : {}),
    ...(blueprint.atmosphere !== undefined ? { atmosphere: blueprint.atmosphere } : {}),
    ...(blueprint.shotSize ? { shotSize: blueprint.shotSize } : {}),
    ...(blueprint.cameraAngle !== undefined ? { cameraAngle: blueprint.cameraAngle } : {}),
    ...(blueprint.focalLength !== undefined ? { focalLength: blueprint.focalLength } : {}),
    ...(blueprint.depthOfField !== undefined ? { depthOfField: blueprint.depthOfField } : {}),
    ...(typeof blueprint.durationSeconds === 'number' && blueprint.durationSeconds > 0
      ? { durationSeconds: blueprint.durationSeconds }
      : {}),
    ...(blueprint.negativeInstructions !== undefined
      ? { negativeInstructions: blueprint.negativeInstructions }
      : {}),
    ...(customBrief !== undefined ? { customDirectionBrief: customBrief } : {}),
    animation: {
      ...nextAnimation,
      durationSeconds:
        typeof blueprint.durationSeconds === 'number' && blueprint.durationSeconds > 0
          ? blueprint.durationSeconds
          : nextAnimation.durationSeconds,
      isPromptManuallyEdited: false,
    },
    isPromptManuallyEdited: false,
  };

  const freshImagePrompt = runAdaptivePromptEngine(project, updated).optimizedPrompt;
  const freshAnimPrompt = buildContextualAnimationPrompt(project, updated).prompt;

  return {
    ...updated,
    generatedPrompt: freshImagePrompt,
    animation: {
      ...updated.animation,
      generatedPrompt: freshAnimPrompt,
    },
  };
}

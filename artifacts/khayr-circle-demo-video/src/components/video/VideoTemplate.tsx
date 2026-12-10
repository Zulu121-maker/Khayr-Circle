import { useEffect } from 'react';
import type { ComponentType } from 'react';
import { VideoCanvas, type VideoAspectRatio, useVideoPlayer, VideoPausedContext } from '@/lib/video';
import { AnimatePresence } from 'framer-motion';
import {
  LandingModule, EntryModule, DashboardModule, ExploreModule, GroceryModule, PledgesModule,
  CirclesModule, ProfessionalModule, TableModule, OrgsModule, ImpactModule, JudgeModule,
} from './scenes/Modules';

export const SCENE_DURATIONS = {
  landing: 8000,
  entry: 7000,
  dashboard: 9500,
  explore: 8500,
  grocery: 11500,
  pledges: 10000,
  circles: 12000,
  professional: 12500,
  table: 10000,
  orgs: 10000,
  impact: 10500,
  judge: 11500,
};

const SCENE_COMPONENTS: Record<string, ComponentType> = {
  landing: LandingModule, entry: EntryModule, dashboard: DashboardModule, explore: ExploreModule,
  grocery: GroceryModule, pledges: PledgesModule, circles: CirclesModule, professional: ProfessionalModule,
  table: TableModule, orgs: OrgsModule, impact: ImpactModule, judge: JudgeModule,
};

const VIDEO_ASPECT_RATIO: VideoAspectRatio = '16:9';

export default function VideoTemplate({
  durations = SCENE_DURATIONS, loop = true, paused = false, onSceneChange,
}: {
  durations?: Record<string, number>; loop?: boolean; paused?: boolean;
  onSceneChange?: (sceneKey: string) => void;
} = {}) {
  const { currentSceneKey } = useVideoPlayer({ durations, loop, paused });
  useEffect(() => { onSceneChange?.(currentSceneKey); }, [currentSceneKey, onSceneChange]);
  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '');
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];

  return (
    <VideoPausedContext.Provider value={paused}>
      <VideoCanvas aspectRatio={VIDEO_ASPECT_RATIO} style={{ background: 'radial-gradient(ellipse at 50% 0%, #0F3D31 0%, #092E25 50%, #061F19 100%)' }}>
        <AnimatePresence mode="sync">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
      </VideoCanvas>
    </VideoPausedContext.Provider>
  );
}

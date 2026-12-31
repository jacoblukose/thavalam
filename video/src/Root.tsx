import React from "react";
import { Composition } from "remotion";
import { PartnerPitchVideo, TOTAL_FRAMES, VIDEO_FPS } from "./PartnerPitchVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="PartnerPitch"
      component={PartnerPitchVideo}
      durationInFrames={TOTAL_FRAMES}
      fps={VIDEO_FPS}
      width={1920}
      height={1080}
    />
  );
};

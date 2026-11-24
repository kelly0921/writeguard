import type {Caption} from "@remotion/captions";
import {useCallback, useEffect, useState} from "react";
import {
  AbsoluteFill,
  interpolate,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from "remotion";

export const CaptionOverlay = ({voiceStartFrame}: {voiceStartFrame: number}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [captions, setCaptions] = useState<Caption[] | null>(null);
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender("Loading WriteGuard captions"));

  const loadCaptions = useCallback(async () => {
    try {
      const response = await fetch(staticFile("writeguard-captions.json"));
      if (!response.ok) {
        throw new Error(`Caption request failed with ${response.status}`);
      }
      setCaptions((await response.json()) as Caption[]);
      continueRender(handle);
    } catch (error) {
      cancelRender(error);
    }
  }, [cancelRender, continueRender, handle]);

  useEffect(() => {
    loadCaptions();
  }, [loadCaptions]);

  if (!captions || frame < voiceStartFrame) {
    return null;
  }

  const voiceTimeMs = ((frame - voiceStartFrame) / fps) * 1000;
  const active = captions.find((caption) => caption.startMs <= voiceTimeMs && caption.endMs > voiceTimeMs);
  if (!active) {
    return null;
  }

  const localMs = voiceTimeMs - active.startMs;
  const remainingMs = active.endMs - voiceTimeMs;
  const opacity = Math.min(
    interpolate(localMs, [0, 140], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"}),
    interpolate(remainingMs, [0, 140], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"}),
  );

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 38,
        opacity,
      }}
    >
      <div
        style={{
          maxWidth: 1260,
          padding: "14px 28px 16px",
          borderRadius: 16,
          background: "rgba(3, 7, 18, 0.9)",
          outline: "1px solid rgba(116, 139, 255, 0.35)",
          boxShadow: "0 20px 70px rgba(0, 0, 0, 0.45)",
          color: "#F5F7FF",
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
          fontSize: 38,
          lineHeight: 1.18,
          fontWeight: 680,
          textAlign: "center",
          letterSpacing: -0.4,
        }}
      >
        {active.text}
      </div>
    </AbsoluteFill>
  );
};

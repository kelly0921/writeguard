import {Composition} from "remotion";
import {WriteGuardDemo} from "./WriteGuardDemo";
import {TERMINAL_DEMO_FRAMES, WriteGuardTerminalDemo} from "./WriteGuardTerminalDemo";

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="WriteGuardDemo"
        component={WriteGuardDemo}
        durationInFrames={2250}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="WriteGuardTerminalDemo"
        component={WriteGuardTerminalDemo}
        durationInFrames={TERMINAL_DEMO_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};

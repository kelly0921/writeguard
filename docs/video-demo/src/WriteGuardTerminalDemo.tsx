import {Audio} from "@remotion/media";
import type {ReactNode} from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {CaptionOverlay} from "./Captions";

const FPS = 30;
export const TERMINAL_DEMO_FRAMES = 3120;
export const VOICE_START_FRAME = 68;

const sceneFrames = {
  intro: 68,
  problem: 540,
  identity: 382,
  workflow: 608,
  approval: 468,
  effects: 327,
  receipt: 403,
  close: 324,
};

const colors = {
  background: "#050A14",
  panel: "#08101E",
  panelAlt: "#0D1728",
  terminal: "#050A12",
  border: "#263957",
  text: "#F5F7FF",
  muted: "#8EA9DD",
  cyan: "#62E6FF",
  green: "#52F0C0",
  purple: "#A980FF",
  amber: "#FFC762",
  red: "#FF667A",
};

const BrandShield = () => (
  <div
    style={{
      width: 54,
      height: 54,
      borderRadius: 16,
      background: "linear-gradient(145deg, rgba(98,230,255,.13), rgba(169,128,255,.22))",
      outline: "2px solid #7180FF",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 12px 40px rgba(98, 230, 255, 0.1)",
    }}
  >
    <svg width="36" height="40" viewBox="0 0 36 40" fill="none">
      <path d="M18 2.5 32 7.8v10.6c0 9.2-5.8 15.3-14 19.1-8.2-3.8-14-9.9-14-19.1V7.8L18 2.5Z" stroke="#9A83FF" strokeWidth="2.6" />
      <path d="m11.3 19.5 4.3 4.3 9.4-10" stroke="#52F0C0" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

const Background = () => (
  <AbsoluteFill
    style={{
      background: `
        radial-gradient(circle at 83% 10%, rgba(105, 84, 255, 0.2), transparent 34%),
        radial-gradient(circle at 8% 94%, rgba(38, 210, 231, 0.13), transparent 31%),
        linear-gradient(115deg, ${colors.background}, #07101F 54%, #080D1A)
      `,
    }}
  >
    <AbsoluteFill
      style={{
        opacity: 0.2,
        backgroundImage:
          "linear-gradient(rgba(142,169,221,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(142,169,221,.12) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
      }}
    />
  </AbsoluteFill>
);

const Header = ({label}: {label: string}) => (
  <div
    style={{
      position: "absolute",
      top: 52,
      left: 94,
      right: 94,
      height: 66,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    }}
  >
    <div style={{display: "flex", alignItems: "center", gap: 18}}>
      <BrandShield />
      <div style={{fontSize: 30, fontWeight: 840, letterSpacing: 1.7, color: colors.text}}>WRITEGUARD</div>
      <div style={{width: 1, height: 32, background: colors.border}} />
      <div style={{fontSize: 23, fontWeight: 720, letterSpacing: 1.5, color: colors.muted}}>{label}</div>
    </div>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 11,
        padding: "10px 16px",
        borderRadius: 999,
        background: "rgba(82, 240, 192, 0.08)",
        outline: "1px solid rgba(82, 240, 192, 0.36)",
        color: colors.green,
        fontSize: 20,
        fontWeight: 760,
        letterSpacing: 1,
      }}
    >
      <span style={{width: 9, height: 9, borderRadius: 99, background: colors.green, boxShadow: `0 0 16px ${colors.green}`}} />
      OFFLINE • ZERO CREDENTIALS
    </div>
  </div>
);

const enter = (frame: number, delay = 0, distance = 12) => ({
  opacity: interpolate(frame, [delay, delay + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  }),
  translate: `0 ${interpolate(frame, [delay, delay + 10], [distance, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  })}px`,
});

const Typewriter = ({text, frame, start = 0, speed = 1.45}: {text: string; frame: number; start?: number; speed?: number}) => {
  const length = Math.max(0, Math.min(text.length, Math.floor((frame - start) * speed)));
  const complete = length >= text.length;
  return (
    <>
      {text.slice(0, length)}
      <span style={{opacity: complete && Math.floor(frame / 15) % 2 === 0 ? 0.18 : 1, color: colors.green}}>▋</span>
    </>
  );
};

const Line = ({frame, at, children, color = colors.text, dim = false, size = 27}: {frame: number; at: number; children: ReactNode; color?: string; dim?: boolean; size?: number}) => (
  <div
    style={{
      minHeight: 38,
      color,
      fontSize: size,
      lineHeight: 1.38,
      fontWeight: dim ? 480 : 590,
      ...enter(frame, at, 8),
    }}
  >
    {children}
  </div>
);

const Prompt = ({frame, command, start = 0}: {frame: number; command: string; start?: number}) => (
  <div style={{display: "flex", alignItems: "center", gap: 16, fontSize: 29, lineHeight: 1.4, color: colors.text}}>
    <span style={{color: colors.green, fontWeight: 800}}>PS C:\writeguard&gt;</span>
    <span><Typewriter text={command} frame={frame} start={start} /></span>
  </div>
);

const Terminal = ({frame, label, status, command, commandStart = 0, children}: {frame: number; label: string; status: string; command: string; commandStart?: number; children: ReactNode}) => (
  <div
    style={{
      position: "absolute",
      top: 150,
      left: 94,
      right: 94,
      height: 748,
      borderRadius: 26,
      overflow: "hidden",
      background: colors.terminal,
      outline: `2px solid ${colors.border}`,
      boxShadow: "0 38px 120px rgba(0,0,0,.44), 0 0 90px rgba(66,106,255,.08)",
      fontFamily: "'Cascadia Mono', 'SFMono-Regular', Consolas, monospace",
    }}
  >
    <div
      style={{
        height: 66,
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        alignItems: "center",
        padding: "0 24px",
        background: "#0D1625",
        borderBottom: `1px solid ${colors.border}`,
      }}
    >
      <div style={{display: "flex", gap: 10}}>
        {[colors.red, colors.amber, colors.green].map((color) => <span key={color} style={{width: 13, height: 13, borderRadius: 99, background: color, opacity: 0.9}} />)}
      </div>
      <div style={{color: colors.muted, fontSize: 21, fontWeight: 650}}>writeguard — PowerShell</div>
      <div style={{justifySelf: "end", display: "flex", alignItems: "center", gap: 12}}>
        <span style={{color: colors.purple, fontSize: 18, fontWeight: 750, letterSpacing: 1}}>{label}</span>
        <span style={{padding: "7px 12px", borderRadius: 99, color: colors.green, background: "rgba(82,240,192,.08)", outline: "1px solid rgba(82,240,192,.28)", fontSize: 17, fontWeight: 760}}>{status}</span>
      </div>
    </div>
    <div style={{padding: "30px 36px", height: 682, boxSizing: "border-box"}}>
      <Prompt frame={frame} command={command} start={commandStart} />
      <div style={{height: 22}} />
      {children}
    </div>
  </div>
);

const Scene = ({label, status, command, children}: {label: string; status: string; command: string; children: (frame: number) => ReactNode}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Background />
      <Header label="TERMINAL WALKTHROUGH" />
      <Terminal frame={frame} label={label} status={status} command={command}>
        {children(frame)}
      </Terminal>
    </AbsoluteFill>
  );
};

const IntroScene = () => (
  <Scene label="CANONICAL EVALUATION" status="READY" command="pnpm evaluate:local">
    {(frame) => (
      <div style={{display: "flex", flexDirection: "column", gap: 14}}>
        <Line frame={frame} at={34} color={colors.cyan}>Starting the packed public-package evaluation…</Line>
        <Line frame={frame} at={47} color={colors.muted}>No OpenAI key • no Stripe key • no PostgreSQL • no network after install</Line>
      </div>
    )}
  </Scene>
);

const ProblemScene = () => (
  <Scene label="LOST ACKNOWLEDGEMENT" status="SIMULATED" command="pnpm evaluate:local">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1.08fr .92fr", gap: 34}}>
        <div style={{display: "flex", flexDirection: "column", gap: 8}}>
          <Line frame={frame} at={6} color={colors.muted}>[writeguard evaluation] build and pack public packages</Line>
          <Line frame={frame} at={35} color={colors.muted}>[writeguard evaluation] install packed packages in a clean consumer</Line>
          <Line frame={frame} at={70} color={colors.amber}>[time compressed] documented automated run: 71.5 seconds</Line>
          <Line frame={frame} at={112} color={colors.cyan}>provider.execute(refund_order) → success</Line>
          <Line frame={frame} at={174} color={colors.amber}>acknowledgement → timeout</Line>
          <Line frame={frame} at={240} color={colors.red}>agent.retry(new_call_identity) → executed again</Line>
          <Line frame={frame} at={312} color={colors.muted}>provider.environment = "simulated"</Line>
        </div>
        <div style={{display: "flex", alignItems: "center", justifyContent: "center", ...enter(frame, 330, 16)}}>
          <div style={{width: "100%", padding: "34px 36px", borderRadius: 20, background: "rgba(255,102,122,.08)", outline: "1px solid rgba(255,102,122,.45)"}}>
            <div style={{fontSize: 21, letterSpacing: 1.4, color: colors.red, fontWeight: 760}}>UNSAFE SIMULATION</div>
            <div style={{fontSize: 68, marginTop: 16, color: colors.text, fontWeight: 830}}>2 effects</div>
            <div style={{fontSize: 24, color: colors.muted, marginTop: 14}}>The retry looked like a new operation.</div>
          </div>
        </div>
      </div>
    )}
  </Scene>
);

const IdentityScene = () => (
  <Scene label="OPERATION IDENTITY" status="REVIEWED" command="Get-Content fixtures/evaluation-release-candidate/src/setup.mjs">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 34}}>
        <div style={{display: "flex", flexDirection: "column", gap: 9}}>
          <Line frame={frame} at={16} color={colors.purple}>operationIdentity: {'{'}</Line>
          <Line frame={frame} at={36}>  strategy: <span style={{color: colors.green}}>"field_template"</span>,</Line>
          <Line frame={frame} at={58}>  template: <span style={{color: colors.cyan}}>"{'{tenantId}'}:{'{orderId}'}"</span>,</Line>
          <Line frame={frame} at={80}>  inputFields: [<span style={{color: colors.cyan}}>"tenantId", "orderId"</span>]</Line>
          <Line frame={frame} at={102} color={colors.purple}>{'}'}</Line>
        </div>
        <div style={{display: "flex", flexDirection: "column", gap: 14, ...enter(frame, 128, 16)}}>
          {[
            ["1", "Analyze", "recommendation_only"],
            ["2", "Developer review", "explicit"],
            ["3", "Generate", "deterministic"],
          ].map(([step, label, value]) => (
            <div key={step} style={{display: "grid", gridTemplateColumns: "44px 1fr auto", alignItems: "center", gap: 16, padding: "16px 18px", borderRadius: 14, background: colors.panelAlt, outline: `1px solid ${colors.border}`}}>
              <span style={{width: 34, height: 34, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", color: colors.green, background: "rgba(82,240,192,.08)"}}>{step}</span>
              <span style={{fontSize: 24, fontWeight: 700}}>{label}</span>
              <span style={{fontSize: 19, color: colors.muted}}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </Scene>
);

const WorkflowScene = () => (
  <Scene label="GENERATED INTEGRATION" status="10 FILES" command="pnpm evaluate:local">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1.08fr .92fr", gap: 34}}>
        <div style={{display: "flex", flexDirection: "column", gap: 7}}>
          <Line frame={frame} at={12} color={colors.green}>✓ normalize, validate recorded analysis, approve, and generate</Line>
          <Line frame={frame} at={76} color={colors.green}>✓ run safe static verification</Line>
          <Line frame={frame} at={144} color={colors.green}>✓ explicitly execute manifest-owned generated tests</Line>
          <Line frame={frame} at={216} color={colors.green}>✓ evaluate the CI receipt policy</Line>
          <Line frame={frame} at={288} color={colors.green}>✓ compile the consumer with public package declarations</Line>
          <Line frame={frame} at={360} color={colors.green}>✓ render one receipt-derived evaluation report</Line>
        </div>
        <div style={{borderRadius: 18, padding: "22px 24px", background: colors.panelAlt, outline: `1px solid ${colors.border}`, ...enter(frame, 260, 16)}}>
          <div style={{fontSize: 22, color: colors.purple, marginBottom: 13}}>generated/</div>
          {[
            "├─ src/guarded-tool.ts",
            "├─ src/provider.ts",
            "├─ test/failure.test.ts",
            "├─ writeguard-generation.json",
            "└─ writeguard-verification-bundle.json",
          ].map((file, index) => <Line key={file} frame={frame} at={286 + index * 20} color={index < 3 ? colors.cyan : colors.muted}>{file}</Line>)}
        </div>
      </div>
    )}
  </Scene>
);

const ApprovalScene = () => (
  <Scene label="MODEL BOUNDARY" status="APPROVED" command="$r=(ConvertFrom-Json (Get-Content -Raw .writeguard/evaluation-report.json)).report">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30}}>
        <div style={{padding: "20px 24px", borderRadius: 18, background: "rgba(169,128,255,.08)", outline: "1px solid rgba(169,128,255,.4)", ...enter(frame, 18, 12)}}>
          <div style={{fontSize: 20, color: colors.purple, letterSpacing: 1.3, marginBottom: 14}}>ANALYSIS</div>
          <Line frame={frame} at={36}>model: <span style={{color: colors.cyan}}>"gpt-5.6"</span></Line>
          <Line frame={frame} at={60}>source: <span style={{color: colors.cyan}}>"recorded_fixture"</span></Line>
          <Line frame={frame} at={84}>liveCall: <span style={{color: colors.amber}}>false</span></Line>
          <Line frame={frame} at={108}>status: <span style={{color: colors.purple}}>"recommendation_only"</span></Line>
        </div>
        <div style={{padding: "20px 24px", borderRadius: 18, background: "rgba(82,240,192,.07)", outline: "1px solid rgba(82,240,192,.38)", ...enter(frame, 158, 12)}}>
          <div style={{fontSize: 20, color: colors.green, letterSpacing: 1.3, marginBottom: 14}}>DEVELOPER APPROVAL</div>
          <Line frame={frame} at={176}>state: <span style={{color: colors.green}}>"approved"</span></Line>
          <Line frame={frame} at={202}>approvalWasInferred: <span style={{color: colors.amber}}>false</span></Line>
          <Line frame={frame} at={228}>reviewer: <span style={{color: colors.cyan}}>"evaluation-maintainer"</span></Line>
          <div style={{marginTop: 18, fontSize: 22, color: colors.muted, ...enter(frame, 260, 8)}}>GPT recommends. The developer approves.</div>
        </div>
      </div>
    )}
  </Scene>
);

const EffectsScene = () => (
  <Scene label="EFFECT TOUR" status="SIMULATED" command="Get-Content .writeguard/evaluation-summary.md">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, marginTop: 12}}>
        <div style={{padding: "30px 32px", borderRadius: 20, background: "rgba(255,102,122,.08)", outline: "1px solid rgba(255,102,122,.43)", ...enter(frame, 28, 14)}}>
          <div style={{fontSize: 21, color: colors.red, fontWeight: 760, letterSpacing: 1.2}}>UNSAFE RETRY</div>
          <div style={{fontSize: 72, fontWeight: 850, marginTop: 14}}>2 effects</div>
          <div style={{fontSize: 23, color: colors.muted, marginTop: 12}}>new call identity on retry</div>
        </div>
        <div style={{padding: "30px 32px", borderRadius: 20, background: "rgba(82,240,192,.07)", outline: "1px solid rgba(82,240,192,.42)", ...enter(frame, 136, 14)}}>
          <div style={{fontSize: 21, color: colors.green, fontWeight: 760, letterSpacing: 1.2}}>GUARDED WORKFLOW</div>
          <div style={{fontSize: 72, fontWeight: 850, marginTop: 14}}>1 effect</div>
          <div style={{fontSize: 23, color: colors.muted, marginTop: 12}}>same business operation identity</div>
        </div>
        <div style={{gridColumn: "1 / -1", textAlign: "center", marginTop: 12, fontSize: 22, color: colors.amber, ...enter(frame, 220, 8)}}>DETERMINISTIC SIMULATION • NOT A REAL REFUND</div>
      </div>
    )}
  </Scene>
);

const ReceiptScene = () => (
  <Scene label="VERIFICATION RECEIPT" status="WITH LIMITS" command="Get-Content .writeguard/evaluation-generated-test-verification.json">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1.15fr .85fr", gap: 30}}>
        <div style={{display: "flex", flexDirection: "column", gap: 5}}>
          <Line frame={frame} at={12} color={colors.purple} size={23}>{'{'}</Line>
          <Line frame={frame} at={30} size={23}>  "mode": <span style={{color: colors.cyan}}>"safe_static_and_generated_tests"</span>,</Line>
          <Line frame={frame} at={52} size={23}>  "overallResult": <span style={{color: colors.green}}>"passed_with_limitations"</span>,</Line>
          <Line frame={frame} at={82} size={23}>  "artifact_integrity": <span style={{color: colors.green}}>"passed_with_limitations"</span>,</Line>
          <Line frame={frame} at={110} size={23}>  "compilation": <span style={{color: colors.green}}>"passed"</span>,</Line>
          <Line frame={frame} at={138} size={23}>  "simulated_failure_behavior": <span style={{color: colors.green}}>"passed_with_limitations"</span>,</Line>
          <Line frame={frame} at={170} size={23}>  "real_provider_semantics": <span style={{color: colors.amber}}>"not_run"</span></Line>
          <Line frame={frame} at={194} color={colors.purple} size={23}>{'}'}</Line>
        </div>
        <div style={{display: "flex", flexDirection: "column", gap: 14, ...enter(frame, 218, 14)}}>
          <div style={{padding: "17px 18px", borderRadius: 14, color: colors.amber, background: "rgba(255,199,98,.07)", outline: "1px solid rgba(255,199,98,.3)", fontSize: 21}}>Simulation is not provider proof.</div>
          <div style={{padding: "17px 18px", borderRadius: 14, color: colors.muted, background: colors.panelAlt, outline: `1px solid ${colors.border}`, fontSize: 21}}>Generated-test execution is not a sandbox.</div>
          <div style={{padding: "17px 18px", borderRadius: 14, color: colors.muted, background: colors.panelAlt, outline: `1px solid ${colors.border}`, fontSize: 21}}>Digests prove integrity, not authenticity.</div>
        </div>
      </div>
    )}
  </Scene>
);

const CloseScene = () => (
  <Scene label="NEXT INTEGRATION STEP" status="HONEST BOUNDARY" command="Get-Content .writeguard/evaluation-summary.md">
    {(frame) => (
      <div style={{display: "grid", gridTemplateColumns: "1fr .96fr", gap: 34}}>
        <div style={{display: "flex", flexDirection: "column", gap: 8}}>
          <Line frame={frame} at={14} color={colors.green}>✓ OpenAI calls during evaluation: 0</Line>
          <Line frame={frame} at={44} color={colors.green}>✓ Stripe calls during evaluation: 0</Line>
          <Line frame={frame} at={74} color={colors.amber}>− Real-provider semantics: not_run</Line>
          <Line frame={frame} at={116} color={colors.muted}>Next: reviewed provider boundary</Line>
          <Line frame={frame} at={144} color={colors.muted}>Next: durable PostgreSQL-backed storage</Line>
          <Line frame={frame} at={172} color={colors.muted}>Next: provider-specific test-mode conformance</Line>
        </div>
        <div style={{display: "flex", alignItems: "center", justifyContent: "center", ...enter(frame, 196, 16)}}>
          <div style={{padding: "28px 30px", borderRadius: 20, background: "linear-gradient(145deg, rgba(98,230,255,.08), rgba(169,128,255,.1))", outline: "1px solid rgba(113,128,255,.45)"}}>
            <div style={{fontFamily: "Inter, ui-sans-serif, system-ui", fontSize: 24, color: colors.cyan, fontWeight: 760, letterSpacing: 1.2}}>WRITEGUARD</div>
            <div style={{fontFamily: "Inter, ui-sans-serif, system-ui", fontSize: 42, lineHeight: 1.08, marginTop: 14, fontWeight: 820}}>Explicit execution decisions.<br />Evidence boundary included.</div>
          </div>
        </div>
      </div>
    )}
  </Scene>
);

const Progress = () => {
  const frame = useCurrentFrame();
  const width = interpolate(frame, [0, TERMINAL_DEMO_FRAMES - 1], [0, 100], {extrapolateRight: "clamp"});
  return <div style={{position: "absolute", top: 0, left: 0, height: 6, width: `${width}%`, background: "linear-gradient(90deg, #62E6FF, #8F7BFF, #B76DFF)", boxShadow: "0 0 20px rgba(98,230,255,.35)"}} />;
};

export const WriteGuardTerminalDemo = () => {
  const {fps} = useVideoConfig();
  let cursor = 0;
  const scenes = [
    [sceneFrames.intro, IntroScene],
    [sceneFrames.problem, ProblemScene],
    [sceneFrames.identity, IdentityScene],
    [sceneFrames.workflow, WorkflowScene],
    [sceneFrames.approval, ApprovalScene],
    [sceneFrames.effects, EffectsScene],
    [sceneFrames.receipt, ReceiptScene],
    [sceneFrames.close, CloseScene],
  ] as const;

  return (
    <AbsoluteFill style={{background: colors.background, color: colors.text}}>
      {scenes.map(([duration, Component], index) => {
        const from = cursor;
        cursor += duration;
        return (
          <Sequence key={index} from={from} durationInFrames={duration} name={`Scene ${index + 1}`}>
            <Component />
          </Sequence>
        );
      })}
      <Audio
        src={staticFile("writeguard-ambient.wav")}
        volume={(frame) => interpolate(frame, [0, fps * 2, TERMINAL_DEMO_FRAMES - fps * 4, TERMINAL_DEMO_FRAMES], [0, 0.055, 0.055, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"})}
      />
      <Sequence from={VOICE_START_FRAME}>
        <Audio src={staticFile("writeguard-voiceover.m4a")} volume={1} />
      </Sequence>
      <CaptionOverlay voiceStartFrame={VOICE_START_FRAME} />
      <Progress />
    </AbsoluteFill>
  );
};

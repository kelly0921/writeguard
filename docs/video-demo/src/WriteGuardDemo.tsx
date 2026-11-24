import React, {type CSSProperties, type ReactNode} from "react";
import {Audio} from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const palette = {
  background: "#050711",
  panel: "#0C1222",
  panelSoft: "#10182B",
  border: "#2B3958",
  text: "#F7F9FF",
  muted: "#91A2C8",
  cyan: "#6EE7FF",
  blue: "#7D8BFF",
  violet: "#B56BFF",
  green: "#63E6BE",
  amber: "#FFCA68",
  red: "#FF6B78",
};

const fontFamily = "Inter, Segoe UI, Arial, sans-serif";
const monoFamily = "Cascadia Code, SFMono-Regular, Consolas, monospace";
const ease = Easing.bezier(0.16, 1, 0.3, 1);

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

const fadeForScene = (frame: number, duration: number) => {
  const fadeIn = interpolate(frame, [0, 22], [0, 1], {...clamp, easing: ease});
  const fadeOut = interpolate(frame, [duration - 18, duration], [1, 0], {
    ...clamp,
    easing: Easing.in(Easing.quad),
  });
  return fadeIn * fadeOut;
};

const enterStyle = (frame: number, delay = 0, distance = 34): CSSProperties => {
  const progress = interpolate(frame, [delay, delay + 24], [0, 1], {
    ...clamp,
    easing: ease,
  });
  return {
    opacity: progress,
    transform: `translateY(${(1 - progress) * distance}px)`,
  };
};

const BrandShield = ({size = 76}: {size?: number}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.28,
      background: "linear-gradient(135deg, rgba(110,231,255,.16), rgba(181,107,255,.2))",
      outline: `2px solid ${palette.blue}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 0 50px rgba(125,139,255,.25)",
      flex: "0 0 auto",
    }}
  >
    <svg width={size * 0.62} height={size * 0.7} viewBox="0 0 60 68" aria-hidden="true">
      <path
        d="M30 4L54 13V32C54 49 44 59 30 65C16 59 6 49 6 32V13L30 4Z"
        fill="#0A1020"
        stroke="url(#shield-gradient)"
        strokeWidth="4"
      />
      <path d="M18 35L27 44L43 25" fill="none" stroke={palette.green} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <defs>
        <linearGradient id="shield-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={palette.cyan} />
          <stop offset="1" stopColor={palette.violet} />
        </linearGradient>
      </defs>
    </svg>
  </div>
);

const Pill = ({children, color = palette.green, compact = false}: {children: ReactNode; color?: string; compact?: boolean}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: compact ? 10 : 14,
      padding: compact ? "11px 16px" : "12px 22px",
      borderRadius: 999,
      background: `${color}16`,
      outline: `1px solid ${color}75`,
      color,
      fontSize: compact ? 22 : 28,
      lineHeight: 1,
      fontWeight: 760,
      letterSpacing: 1.5,
      width: "fit-content",
      whiteSpace: "nowrap",
    }}
  >
    <span style={{width: 10, height: 10, borderRadius: 99, background: color, boxShadow: `0 0 18px ${color}`}} />
    {children}
  </div>
);

const CheckIcon = ({color = palette.green}: {color?: string}) => (
  <div
    style={{
      width: 38,
      height: 38,
      borderRadius: 999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color,
      background: `${color}18`,
      outline: `1px solid ${color}75`,
      fontSize: 24,
      fontWeight: 900,
      flex: "0 0 auto",
    }}
  >
    ✓
  </div>
);

const Background = () => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 2250], [0, 140]);
  return (
    <AbsoluteFill style={{background: "linear-gradient(135deg, #050711 0%, #08101D 54%, #11152A 100%)", overflow: "hidden"}}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.18,
          backgroundImage:
            "linear-gradient(rgba(142,160,201,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(142,160,201,.12) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          transform: `translate(${-drift * 0.15}px, ${-drift * 0.08}px)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 760,
          height: 760,
          borderRadius: 999,
          right: -220 + drift * 0.2,
          top: -300 + drift * 0.08,
          background: "radial-gradient(circle, rgba(112,92,255,.22), rgba(112,92,255,0) 70%)",
          filter: "blur(8px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 660,
          height: 660,
          borderRadius: 999,
          left: -230 - drift * 0.15,
          bottom: -320 + drift * 0.12,
          background: "radial-gradient(circle, rgba(39,217,232,.16), rgba(39,217,232,0) 70%)",
          filter: "blur(10px)",
        }}
      />
    </AbsoluteFill>
  );
};

const Scene = ({duration, eyebrow, children}: {duration: number; eyebrow: string; children: ReactNode}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        opacity: fadeForScene(frame, duration),
        padding: "86px 112px 96px",
        fontFamily,
        color: palette.text,
      }}
    >
      <div style={{height: "100%", display: "flex", flexDirection: "column", gap: 40}}>
        <div style={{display: "flex", alignItems: "center", gap: 18, ...enterStyle(frame, 0, 16)}}>
          <BrandShield size={58} />
          <div style={{fontSize: 28, fontWeight: 800, letterSpacing: 2.2}}>WRITEGUARD</div>
          <div style={{height: 28, width: 1, background: palette.border}} />
          <div style={{fontSize: 24, fontWeight: 700, color: palette.muted, letterSpacing: 1.4}}>{eyebrow}</div>
        </div>
        <div style={{flex: 1, minHeight: 0}}>{children}</div>
      </div>
    </AbsoluteFill>
  );
};

const LostAcknowledgementScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const packet = interpolate(frame, [70, 132], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const packetOpacity = interpolate(frame, [70, 118, 144], [0, 1, 0], clamp);
  const broken = interpolate(frame, [128, 155], [0, 1], clamp);
  return (
    <Scene duration={duration} eyebrow="THE FAILURE MODEL">
      <div style={{height: "100%", display: "grid", gridTemplateColumns: "0.92fr 1.08fr", alignItems: "center", gap: 100}}>
        <div style={{display: "flex", flexDirection: "column", gap: 34}}>
          <Pill color={palette.amber}>CONSEQUENTIAL ACTION</Pill>
          <div style={{fontSize: 92, lineHeight: 1.04, fontWeight: 800, letterSpacing: -3.8, ...enterStyle(frame, 12)}}>
            The provider succeeded.
          </div>
          <div style={{fontSize: 54, lineHeight: 1.14, color: palette.muted, fontWeight: 560, ...enterStyle(frame, 30)}}>
            The agent never received the acknowledgement.
          </div>
        </div>

        <div style={{display: "flex", alignItems: "center", justifyContent: "center", gap: 34, ...enterStyle(frame, 24, 28)}}>
          <div style={{width: 270, height: 270, borderRadius: 42, background: palette.panelSoft, outline: `2px solid ${palette.border}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22}}>
            <div style={{fontSize: 72}}>◉</div>
            <div style={{fontSize: 34, fontWeight: 760}}>AI agent</div>
          </div>
          <div style={{width: 220, height: 110, position: "relative"}}>
            <div style={{position: "absolute", left: 0, right: 0, top: 54, height: 4, background: `linear-gradient(90deg, ${palette.blue}, ${palette.green})`, opacity: 0.65}} />
            <div style={{position: "absolute", left: `${packet * 155}px`, top: 29, width: 56, height: 50, borderRadius: 14, background: palette.green, opacity: packetOpacity, boxShadow: `0 0 34px ${palette.green}`}} />
            <div style={{position: "absolute", left: 86, top: 15, opacity: broken, color: palette.red, fontSize: 76, fontWeight: 300, transform: "rotate(14deg)"}}>×</div>
          </div>
          <div style={{width: 270, height: 270, borderRadius: 42, background: "#0D292B", outline: "2px solid #27706D", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22}}>
            <div style={{fontSize: 72}}>✓</div>
            <div style={{fontSize: 34, fontWeight: 760}}>Provider</div>
            <div style={{fontSize: 24, color: palette.green, fontWeight: 700}}>effect created</div>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const ProblemScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const retryProgress = interpolate(frame, [78, 146], [0, 1], {...clamp, easing: ease});
  const secondEffect = interpolate(frame, [142, 178], [0, 1], {...clamp, easing: ease});
  return (
    <Scene duration={duration} eyebrow="BLIND RETRY">
      <div style={{height: "100%", display: "grid", gridTemplateColumns: "0.9fr 1.1fr", alignItems: "center", gap: 92}}>
        <div style={{display: "flex", flexDirection: "column", gap: 34}}>
          <Pill color={palette.red}>UNSAFE SIMULATION</Pill>
          <div style={{fontSize: 86, lineHeight: 1.02, fontWeight: 810, letterSpacing: -3.4, ...enterStyle(frame, 10)}}>
            A new call identity makes the retry look new.
          </div>
          <div style={{fontSize: 40, lineHeight: 1.35, color: palette.muted, ...enterStyle(frame, 30)}}>
            The provider cannot connect it to the original business operation.
          </div>
        </div>

        <div style={{height: 660, borderRadius: 42, background: "linear-gradient(180deg,#1B101B,#100F1A)", outline: "2px solid #5F3340", padding: 48, display: "flex", flexDirection: "column", justifyContent: "space-between", ...enterStyle(frame, 20)}}>
          <div style={{display: "flex", flexDirection: "column", gap: 30}}>
            {["Provider succeeds", "Acknowledgement times out", "Agent retries blindly"].map((label, index) => {
              const delay = 36 + index * 42;
              return (
                <div key={label} style={{display: "grid", gridTemplateColumns: "64px 1fr", gap: 26, alignItems: "center", ...enterStyle(frame, delay, 20)}}>
                  <div style={{width: 60, height: 60, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", background: "#2B1720", outline: "2px solid #A84455", color: "#FFD3D8", fontSize: 28, fontWeight: 800}}>{index + 1}</div>
                  <div style={{fontSize: 38, fontWeight: 720}}>{label}</div>
                </div>
              );
            })}
          </div>
          <div style={{height: 190, position: "relative"}}>
            <div style={{display: "flex", alignItems: "center", justifyContent: "center", gap: 44}}>
              <div style={{width: 250, height: 130, borderRadius: 28, background: "#32151D", outline: "2px solid #8E3948", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 38, fontWeight: 760}}>Effect 1</div>
              <div style={{width: 80, height: 4, background: palette.red, opacity: retryProgress}} />
              <div style={{width: 250, height: 130, borderRadius: 28, background: "#32151D", outline: "2px solid #8E3948", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 38, fontWeight: 760, opacity: secondEffect, transform: `scale(${0.82 + secondEffect * 0.18})`}}>Effect 2</div>
            </div>
          </div>
          <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "28px 34px", borderRadius: 24, background: "#2A141B", outline: "1px solid #8E3948"}}>
            <div style={{fontSize: 28, letterSpacing: 1.5, color: "#D7AEB5", fontWeight: 720}}>DEMONSTRATED SIMULATION</div>
            <div style={{fontSize: 58, fontWeight: 850}}>2 effects</div>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const GuardedScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const reconcile = interpolate(frame, [84, 148], [0, 1], {...clamp, easing: ease});
  return (
    <Scene duration={duration} eyebrow="STABLE OPERATION IDENTITY">
      <div style={{height: "100%", display: "grid", gridTemplateColumns: "0.98fr 1.02fr", alignItems: "center", gap: 96}}>
        <div style={{display: "flex", flexDirection: "column", gap: 34}}>
          <Pill>WITH WRITEGUARD</Pill>
          <div style={{fontSize: 92, lineHeight: 1.02, fontWeight: 810, letterSpacing: -3.6, ...enterStyle(frame, 10)}}>
            Reconcile uncertainty before another write.
          </div>
          <div style={{fontSize: 40, lineHeight: 1.35, color: palette.muted, ...enterStyle(frame, 30)}}>
            Every attempt stays bound to the same business operation.
          </div>
        </div>

        <div style={{height: 650, borderRadius: 42, background: "linear-gradient(180deg,#0D1D25,#0A141C)", outline: "2px solid #28636A", padding: 48, display: "flex", flexDirection: "column", gap: 34, ...enterStyle(frame, 18)}}>
          <div style={{padding: "26px 30px", borderRadius: 22, background: "#111A2D", outline: `1px solid ${palette.border}`, display: "flex", alignItems: "center", justifyContent: "space-between"}}>
            <div>
              <div style={{fontSize: 24, color: palette.muted, fontWeight: 700, letterSpacing: 1.2}}>BUSINESS OPERATION</div>
              <div style={{fontFamily: monoFamily, fontSize: 34, marginTop: 12}}>refund:order_8142</div>
            </div>
            <CheckIcon />
          </div>

          <div style={{display: "grid", gridTemplateColumns: "1fr 100px 1fr", alignItems: "center", flex: 1, gap: 22}}>
            <div style={{padding: 30, borderRadius: 26, background: palette.panelSoft, outline: `1px solid ${palette.border}`, display: "flex", flexDirection: "column", gap: 18, ...enterStyle(frame, 42)}}>
              <div style={{fontSize: 26, color: palette.amber, fontWeight: 740}}>UNKNOWN</div>
              <div style={{fontSize: 38, fontWeight: 760}}>Acknowledgement lost</div>
            </div>
            <div style={{height: 4, background: `linear-gradient(90deg,${palette.amber},${palette.green})`, transformOrigin: "left", transform: `scaleX(${reconcile})`}} />
            <div style={{padding: 30, borderRadius: 26, background: "#0E292A", outline: "1px solid #27706D", display: "flex", flexDirection: "column", gap: 18, opacity: reconcile, transform: `translateX(${(1 - reconcile) * 30}px)`}}>
              <div style={{fontSize: 26, color: palette.green, fontWeight: 740}}>RECONCILED</div>
              <div style={{fontSize: 38, fontWeight: 760}}>Original result recovered</div>
            </div>
          </div>

          <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "28px 34px", borderRadius: 24, background: "#0D292B", outline: "1px solid #27706D"}}>
            <div style={{fontSize: 28, letterSpacing: 1.5, color: "#9ED8CD", fontWeight: 720}}>SAME SIMULATION</div>
            <div style={{fontSize: 58, fontWeight: 850}}>1 effect</div>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const JourneyScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const steps = [
    ["01", "Normalize", "Tool contract"],
    ["02", "Analyze", "GPT-5.6"],
    ["03", "Approve", "Developer"],
    ["04", "Generate", "Integration"],
    ["05", "Verify", "Receipt"],
    ["06", "Integrate", "Provider"],
  ];
  return (
    <Scene duration={duration} eyebrow="THE PRODUCT JOURNEY">
      <div style={{height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 74}}>
        <div style={{display: "flex", flexDirection: "column", gap: 18, ...enterStyle(frame, 8)}}>
          <div style={{fontSize: 82, lineHeight: 1.02, fontWeight: 810, letterSpacing: -3}}>From tool definition to verified integration.</div>
          <div style={{fontSize: 39, color: palette.muted}}>Recommendation, approval, generation, and enforcement stay separate by design.</div>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 24}}>
          {steps.map(([number, label, value], index) => {
            const highlighted = index === 1 ? palette.violet : index === 4 ? palette.green : palette.blue;
            return (
              <div key={number} style={{minHeight: 280, padding: "30px 28px", borderRadius: 28, background: index === 1 ? "#17152D" : index === 4 ? "#0E2629" : palette.panelSoft, outline: `2px solid ${highlighted}75`, display: "flex", flexDirection: "column", justifyContent: "space-between", ...enterStyle(frame, 32 + index * 18, 26)}}>
                <div style={{fontSize: 25, fontWeight: 800, color: highlighted, letterSpacing: 1.6}}>{number}</div>
                <div>
                  <div style={{fontSize: 33, fontWeight: 790}}>{label}</div>
                  <div style={{fontSize: 24, color: palette.muted, marginTop: 12}}>{value}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, ...enterStyle(frame, 150)}}>
          <div style={{padding: "24px 30px", borderRadius: 22, background: "#17152D", outline: "1px solid #5B4B83", color: "#D7CEFF", fontSize: 30, fontWeight: 680}}>Design time: GPT-5.6 recommends. A developer approves.</div>
          <div style={{padding: "24px 30px", borderRadius: 22, background: "#0D292B", outline: "1px solid #27706D", color: "#B4F4E0", fontSize: 30, fontWeight: 680}}>Runtime: deterministic. No model or API key required.</div>
        </div>
      </div>
    </Scene>
  );
};

const AnalysisScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  return (
    <Scene duration={duration} eyebrow="MODEL BOUNDARY">
      <div style={{height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 58}}>
        <div style={{fontSize: 82, lineHeight: 1.04, fontWeight: 810, letterSpacing: -3, maxWidth: 1460, ...enterStyle(frame, 8)}}>
          GPT-5.6 recommends. It does not approve or control retries.
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40}}>
          <div style={{borderRadius: 34, background: "#14162D", outline: "2px solid #554A80", padding: 42, display: "flex", flexDirection: "column", gap: 28, ...enterStyle(frame, 28)}}>
            <Pill color={palette.violet}>RECORDED ANALYSIS</Pill>
            {[
              ["model", "gpt-5.6"],
              ["source", "recorded_fixture"],
              ["liveCall", "false"],
              ["status", "recommendation_only"],
            ].map(([key, value], index) => (
              <div key={key} style={{display: "grid", gridTemplateColumns: "220px 1fr", gap: 24, padding: "18px 22px", borderRadius: 18, background: "#0F1222", opacity: interpolate(frame, [50 + index * 14, 68 + index * 14], [0, 1], clamp)}}>
                <div style={{fontFamily: monoFamily, fontSize: 27, color: "#AFA4CE"}}>{key}</div>
                <div style={{fontFamily: monoFamily, fontSize: 27, color: palette.text}}>{value}</div>
              </div>
            ))}
          </div>

          <div style={{borderRadius: 34, background: "#0C2026", outline: "2px solid #286269", padding: 42, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 30, ...enterStyle(frame, 54)}}>
            <Pill>EXPLICIT DEVELOPER APPROVAL</Pill>
            <div style={{display: "flex", flexDirection: "column", gap: 22}}>
              <div style={{display: "flex", alignItems: "center", gap: 18}}><CheckIcon /><span style={{fontSize: 40, fontWeight: 740}}>Policy reviewed</span></div>
              <div style={{display: "flex", alignItems: "center", gap: 18}}><CheckIcon /><span style={{fontSize: 40, fontWeight: 740}}>Acknowledgements accepted</span></div>
              <div style={{display: "flex", alignItems: "center", gap: 18}}><CheckIcon /><span style={{fontSize: 40, fontWeight: 740}}>Reviewer identity recorded</span></div>
            </div>
            <div style={{padding: "24px 28px", borderRadius: 20, background: "#0D292B", outline: "1px solid #27706D", display: "flex", justifyContent: "space-between", fontFamily: monoFamily, fontSize: 28}}>
              <span style={{color: "#9ED8CD"}}>approvalWasInferred</span>
              <span style={{color: palette.green, fontWeight: 800}}>false</span>
            </div>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const VerificationScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const rows = [
    ["Artifact integrity", "Manifest, digests, provenance bindings", "PASSED", palette.green],
    ["Public compilation", "Controlled TypeScript configuration", "PASSED", palette.green],
    ["Generated failure tests", "Explicit opt-in execution", "PASSED", palette.green],
    ["Simulated adapter conformance", "Six declared scenarios", "PASSED", palette.green],
    ["Real-provider semantics", "Requires provider-specific conformance", "NOT RUN", palette.amber],
  ];
  return (
    <Scene duration={duration} eyebrow="MACHINE-READABLE VERIFICATION">
      <div style={{height: "100%", display: "grid", gridTemplateColumns: "1.16fr 0.84fr", gap: 46, alignItems: "center"}}>
        <div style={{borderRadius: 38, background: "#0A1120", outline: `2px solid ${palette.border}`, padding: 36, display: "flex", flexDirection: "column", gap: 18, ...enterStyle(frame, 12)}}>
          <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 26px", borderRadius: 20, background: "#0F1729", outline: "1px solid #263653"}}>
            <div style={{fontSize: 30, fontWeight: 760}}>writeguard.verification.receipt</div>
            <Pill compact>PASSED WITH LIMITATIONS</Pill>
          </div>
          {rows.map(([label, detail, status, color], index) => (
            <div key={label} style={{display: "grid", gridTemplateColumns: "48px 1fr 180px", alignItems: "center", gap: 20, padding: "20px 24px", borderRadius: 18, background: index === 4 ? "#181721" : palette.panelSoft, outline: index === 4 ? "1px solid #4B3E2E" : "none", ...enterStyle(frame, 38 + index * 18, 16)}}>
              {index === 4 ? <div style={{width: 38, height: 38, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", background: `${color}18`, outline: `1px solid ${color}75`, color, fontSize: 25}}>−</div> : <CheckIcon color={color} />}
              <div>
                <div style={{fontSize: 32, fontWeight: 740}}>{label}</div>
                <div style={{fontSize: 23, color: palette.muted, marginTop: 7}}>{detail}</div>
              </div>
              <div style={{textAlign: "right", fontSize: 26, color, fontWeight: 820}}>{status}</div>
            </div>
          ))}
        </div>

        <div style={{display: "flex", flexDirection: "column", gap: 30}}>
          <div style={{fontSize: 78, lineHeight: 1.03, fontWeight: 810, letterSpacing: -3, ...enterStyle(frame, 24)}}>Proof with an evidence boundary.</div>
          <div style={{fontSize: 38, lineHeight: 1.35, color: palette.muted, ...enterStyle(frame, 44)}}>A passing receipt never silently upgrades simulation into provider truth.</div>
          <div style={{padding: 32, borderRadius: 26, background: "#17162A", outline: "1px solid #4C4269", display: "flex", flexDirection: "column", gap: 18, ...enterStyle(frame, 86)}}>
            <div style={{fontSize: 25, color: "#B6ACD0", fontWeight: 780, letterSpacing: 1.5}}>DECLARED LIMITATIONS</div>
            <div style={{fontSize: 30, lineHeight: 1.35}}>Simulation is not provider proof.</div>
            <div style={{fontSize: 30, lineHeight: 1.35}}>Generated-test execution is not a sandbox.</div>
            <div style={{fontSize: 30, lineHeight: 1.35}}>Digests prove integrity—not authenticity.</div>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const EvidenceScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const metrics = [
    ["172", "unit tests"],
    ["20", "integration tests"],
    ["5", "generated failure scenarios"],
    ["6", "adapter-conformance scenarios"],
  ];
  return (
    <Scene duration={duration} eyebrow="RELEASE-CANDIDATE EVIDENCE">
      <div style={{height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 62}}>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "end"}}>
          <div style={{fontSize: 84, lineHeight: 1.03, fontWeight: 810, letterSpacing: -3, ...enterStyle(frame, 8)}}>One command. Zero credentials.</div>
          <div style={{fontFamily: monoFamily, fontSize: 38, color: palette.cyan, padding: "28px 34px", borderRadius: 24, background: "#0B1725", outline: "1px solid #29516C", ...enterStyle(frame, 22)}}>$ pnpm evaluate:local</div>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 26}}>
          {metrics.map(([value, label], index) => (
            <div key={label} style={{minHeight: 230, borderRadius: 30, background: palette.panelSoft, outline: `2px solid ${index % 2 === 0 ? palette.blue : palette.cyan}55`, padding: 34, display: "flex", flexDirection: "column", justifyContent: "space-between", ...enterStyle(frame, 38 + index * 18)}}>
              <div style={{fontSize: 82, fontWeight: 850, letterSpacing: -2, color: index % 2 === 0 ? "#B8C2FF" : "#A9F3FF"}}>{value}</div>
              <div style={{fontSize: 30, lineHeight: 1.2, color: palette.muted, fontWeight: 650}}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28}}>
          <div style={{padding: "28px 34px", borderRadius: 24, background: "#2A141B", outline: "1px solid #8E3948", display: "flex", alignItems: "center", justifyContent: "space-between", ...enterStyle(frame, 116)}}><span style={{fontSize: 28, color: "#D7AEB5", fontWeight: 720}}>UNSAFE SIMULATION</span><strong style={{fontSize: 46}}>2 effects</strong></div>
          <div style={{padding: "28px 34px", borderRadius: 24, background: "#0D292B", outline: "1px solid #27706D", display: "flex", alignItems: "center", justifyContent: "space-between", ...enterStyle(frame, 128)}}><span style={{fontSize: 28, color: "#9ED8CD", fontWeight: 720}}>GUARDED SIMULATION</span><strong style={{fontSize: 46}}>1 effect</strong></div>
        </div>
      </div>
    </Scene>
  );
};

const CloseScene = ({duration}: {duration: number}) => {
  const frame = useCurrentFrame();
  const glow = interpolate(frame, [0, duration], [0.65, 1]);
  return (
    <Scene duration={duration} eyebrow="NEXT: REAL PROVIDER CONFORMANCE">
      <div style={{height: "100%", display: "flex", alignItems: "center", justifyContent: "center"}}>
        <div style={{display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 34, maxWidth: 1500}}>
          <div style={{...enterStyle(frame, 8), transform: `scale(${0.92 + glow * 0.08})`}}><BrandShield size={150} /></div>
          <div style={{fontSize: 132, lineHeight: 0.95, fontWeight: 850, letterSpacing: -7, ...enterStyle(frame, 18)}}>WriteGuard</div>
          <div style={{fontSize: 54, lineHeight: 1.16, color: "#DCE5FA", fontWeight: 650, ...enterStyle(frame, 32)}}>Execution safety for consequential AI actions.</div>
          <div style={{fontSize: 31, color: palette.muted, fontWeight: 650, letterSpacing: 0.3, ...enterStyle(frame, 50)}}>Tool → Analyze → Approve → Generate → Verify → Integrate</div>
          <div style={{display: "flex", gap: 20, marginTop: 18, ...enterStyle(frame, 70)}}>
            <Pill>SIMULATED GUARDED EFFECT: 1</Pill>
            <Pill color={palette.amber}>REAL PROVIDER: NOT RUN</Pill>
          </div>
        </div>
      </div>
    </Scene>
  );
};

const Progress = () => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const width = interpolate(frame, [0, durationInFrames - 1], [0, 100], clamp);
  return (
    <div style={{position: "absolute", left: 0, right: 0, top: 0, height: 6, background: "rgba(255,255,255,.05)", zIndex: 50}}>
      <div style={{height: "100%", width: `${width}%`, background: `linear-gradient(90deg,${palette.cyan},${palette.blue},${palette.violet})`, boxShadow: "0 0 24px rgba(125,139,255,.65)"}} />
    </div>
  );
};

export const WriteGuardDemo = () => {
  return (
    <AbsoluteFill style={{background: palette.background}}>
      <Background />
      <Audio src={staticFile("writeguard-ambient.wav")} volume={0.9} />
      <Sequence from={0} durationInFrames={180}><LostAcknowledgementScene duration={180} /></Sequence>
      <Sequence from={180} durationInFrames={330}><ProblemScene duration={330} /></Sequence>
      <Sequence from={510} durationInFrames={300}><GuardedScene duration={300} /></Sequence>
      <Sequence from={810} durationInFrames={330}><JourneyScene duration={330} /></Sequence>
      <Sequence from={1140} durationInFrames={330}><AnalysisScene duration={330} /></Sequence>
      <Sequence from={1470} durationInFrames={360}><VerificationScene duration={360} /></Sequence>
      <Sequence from={1830} durationInFrames={240}><EvidenceScene duration={240} /></Sequence>
      <Sequence from={2070} durationInFrames={180}><CloseScene duration={180} /></Sequence>
      <Progress />
    </AbsoluteFill>
  );
};

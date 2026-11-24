import {writeFileSync} from "node:fs";
import path from "node:path";

const sentences = [
  [6.72, "AI agents can perform useful work, but consequential actions create a difficult reliability problem."],
  [9.52, "Imagine that an agent sends a refund request."],
  [13.36, "The provider completes the refund, but the acknowledgement never arrives."],
  [17.96, "If the agent retries blindly, the same customer could be refunded twice."],
  [21.0, "WriteGuard is designed to protect this execution boundary."],
  [30.68, "It helps the developer identify a stable business operation, review the recommended policy, explicitly approve the decision, and generate a guarded integration."],
  [39.48, "The workflow begins in the terminal. We normalize the tool, analyze its behavior, review the recommendation, and approve the selected policy."],
  [43.4, "WriteGuard then generates a typed wrapper and failure tests."],
  [51.5, "Finally, the verification command checks artifact integrity, public compilation, and supported simulated failure behavior."],
  [56.76, "The distinction between recommendation and approval matters."],
  [63.6, "GPT-5.6 can analyze the tool and recommend a strategy, but it does not approve the policy or control execution."],
  [66.24, "That responsibility stays with the developer."],
  [70.76, "In the simulated example, an unsafe retry creates two effects."],
  [74.96, "The guarded workflow keeps both attempts connected to the same business operation."],
  [77.56, "It produces one simulated effect."],
  [80.72, "The verification receipt also states its limitations."],
  [84.36, "Passing simulated tests does not prove real-provider behavior."],
  [91.0, "Provider-specific semantics remain unverified until the appropriate integration tests actually run."],
  [97.08, "WriteGuard turns uncertain agent actions into explicit, reviewable, and verifiable execution decisions."],
];

const captions = [];
let sentenceStart = 0;

for (const [sentenceEnd, sentence] of sentences) {
  const words = sentence.split(/\s+/);
  const chunks = [];

  for (let index = 0; index < words.length; index += 6) {
    chunks.push(words.slice(index, index + 6));
  }

  const sentenceDuration = sentenceEnd - sentenceStart;
  let elapsedWords = 0;

  for (const chunk of chunks) {
    const startMs = Math.round((sentenceStart + sentenceDuration * (elapsedWords / words.length)) * 1000);
    elapsedWords += chunk.length;
    const endMs = Math.round((sentenceStart + sentenceDuration * (elapsedWords / words.length)) * 1000);
    captions.push({
      text: chunk.join(" "),
      startMs,
      endMs,
      timestampMs: null,
      confidence: null,
    });
  }

  sentenceStart = sentenceEnd;
}

const outputPath = path.join(process.cwd(), "public", "writeguard-captions.json");
writeFileSync(outputPath, `${JSON.stringify(captions, null, 2)}\n`, "utf8");
console.log(`Wrote ${captions.length} corrected caption phrases to ${outputPath}`);

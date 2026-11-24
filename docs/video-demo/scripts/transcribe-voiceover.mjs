import {writeFileSync} from "node:fs";
import path from "node:path";
import {
  downloadWhisperModel,
  installWhisperCpp,
  toCaptions,
  transcribe,
} from "@remotion/install-whisper-cpp";

const projectRoot = process.cwd();
const workingDirectory = path.join(projectRoot, "out", "whisper-runtime");
const inputPath = path.join(projectRoot, "out", "writeguard-voiceover-16k.wav");
const outputPath = path.join(projectRoot, "public", "writeguard-captions.json");
const whisperCppVersion = "1.5.5";
const model = "base.en";

await installWhisperCpp({
  to: workingDirectory,
  version: whisperCppVersion,
  printOutput: true,
});

await downloadWhisperModel({
  model,
  folder: workingDirectory,
  printOutput: true,
});

const whisperCppOutput = await transcribe({
  inputPath,
  whisperPath: workingDirectory,
  whisperCppVersion,
  model,
  modelFolder: workingDirectory,
  language: "en",
  tokenLevelTimestamps: true,
  splitOnWord: true,
  printOutput: true,
});

const {captions} = toCaptions({whisperCppOutput});
writeFileSync(outputPath, `${JSON.stringify(captions, null, 2)}\n`, "utf8");
console.log(`Wrote ${captions.length} timed captions to ${outputPath}`);

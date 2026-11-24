# WriteGuard Remotion demos

The recommended cut is a 104-second terminal-led walkthrough with Kelly's supplied narration, timed captions, typed commands, and sanitized output from the documented WriteGuard evaluation. The earlier 75-second motion-graphics cut remains available as an alternate.

## Render

```powershell
cd docs/video-demo
npm install
npm run typecheck
npm run render:terminal
```

Recommended output: `docs/media/writeguard-terminal-demo.mp4`.

Alternate motion-graphics output:

```powershell
npm run render
```

Alternate output: `docs/media/writeguard-demo.mp4`.

## Narration and captions

`public/writeguard-voiceover.m4a` is the owner-supplied recording with the consent/setup opening removed, resampled to 48 kHz, and normalized for spoken-word playback. It is the real recording, not cloned speech. The generated soundtrack is mixed quietly underneath it.

The checked caption phrases are generated with:

```powershell
npm run captions
```

To regenerate raw timing locally, first create a 16 kHz mono WAV in `out/`, then run `npm run transcribe`. That optional command downloads Whisper.cpp and the `base.en` model into the ignored `out/` directory. Machine-recognition errors must be corrected against the owner-approved narration before rendering.

The canonical evaluator remains offline and uses a recorded GPT-5.6-compatible fixture. The video deliberately labels simulated results, `passed_with_limitations`, and real-provider semantics as `not_run`.

Nothing in this project uploads or publishes either rendered video.

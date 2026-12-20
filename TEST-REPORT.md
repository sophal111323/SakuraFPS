# SakuraFPS test report

## Compatibility update · 20 December 2026 · `6b7c314308f3572c`

The report below separates the tests repeated for this update from the earlier release.

| Check | Result | Evidence |
| --- | --- | --- |
| Original error | Reproduced | The original app reported “Invalid box size” for a playable H.264/AAC MP4 with QuickTime-style movie metadata. The updated app accepted both metadata layouts. |
| Offline setup | Reproduced and corrected | Injecting the Live Server reload script into the SVG response failed the prior worker’s logo check. The updated worker uses the sealed SVG. Cache tests also verified recovery from CRLF edits, incorrect .mjs MIME, eviction and corrupted cache entries. Changed script contents and missing modules still prevent readiness. |
| Browser | Pass | Desktop Chrome showed 23 verified app files. It read, prepared and saved the metadata example, a corrected front-index clip and the bundled sample. All three saved files decoded with FFmpeg. The repaired front-index file was byte-identical to the known-good source. |
| Server stopped | Pass | Reloaded the page with the local server stopped, selected new inputs and downloaded results from all three methods. The 60 FPS sample retained 96 frames in streaming mode. The repaired 30 FPS clip passed OBX verification and the H.264 export decoded successfully. |
| Automated regression | Pass | 13 inputs produced 26 verified streaming and OBX copies. Independent ffprobe packet hashes and timings matched the known-good reference streams, allowing only the four expected AAC changes for OBX. Cases included both index positions, incorrect size fields including an extended length, padding, a trailing tag and both metadata layouts. |
| Invalid or unsupported inputs | Pass | 20 cases rejected including a missing final sample, short movie index, malformed metadata, unexpected trailer, fragmented media, item-based content, mislabeled files and an empty file. Independent output verification rejected an uncorrected bad media length. |
| Existing behavior | Pass | Standalone tests repeated 30, 60, 120 and variable frame rates, silent video, portrait video, rotation, duplicate patch protection and detection of changed samples. The processor made zero network attempts in the isolated test. |
| Limits | Untested | The specific video in the screenshot was unavailable. The Live Server rewrite was simulated. A physical Windows PC running the extension and a full network disconnect were not tested. The server-off test used a managed Chrome profile. |

## Previous release · 20 December 2026 · `4c895f711bf63dbf`

The remaining results describe the original 22-asset build. The updated build has 23 assets including the input compatibility module.

## Scope

Tests used desktop Chrome on a loopback static preview, a 360 × 800 CSS-pixel frame in that browser, and Node.js 24.24.0 for standalone module tests. FFmpeg and ffprobe 7.1.6 were used outside the application to create test material and independently inspect results. Neither is shipped, called or required by the app.

**Verified** — the host was stopped after all app tabs closed. Reopening the same address in the same Chrome profile served the app from its worker cache. Fresh file selections, all three processing paths, previews and nine actual downloads worked with the host stopped.

**Not fully tested** — the managed browser did not provide a separate clean profile or a system-wide network disconnect. The server-off test removed the host providing the app. No claim is made that the whole machine was disconnected. A same-origin page policy, resource observations, source review and an isolated cache test were used to check network behavior. Physical mobile devices, a native CapCut export and social-platform transcoding were not available.

## Functional checks

| Case | Result | Observation |
| --- | --- | --- |
| Portrait 1080 × 1920, 60 FPS, stereo AAC-LC at 48 kHz | PASS | 2-second H.264 test pattern with 120 frames and 95 AAC packets. All three methods worked with the host stopped. |
| Portrait footage, 1080 × 1920 at 60 FPS, AAC-LC | PASS | Real aerial footage, 120 distinct source frames timed at 60 FPS for a development fixture. The original was a 30 FPS silent clip. Added a 48 kHz stereo test tone during fixture creation only. All three methods completed and downloaded. |
| 30 FPS and mono AAC-LC at 44.1 kHz | PASS | 90 frames. Stream copy, OBX and native encoding passed. |
| 120 FPS | PASS | 180 frames. An already optimized original was returned. OBX and H.264 also passed timing checks. Compression produced 849,776 bytes from 557,243 bytes and the app disclosed the increase. |
| Variable frame rate | PASS | Mixed 30 and 60 FPS sections, 90 pictures. Detected variable timing. Stream copy, OBX and browser encoding retained presentation timestamps. |
| Rotation | PASS | A verified display matrix turns 640 × 360 coded frames into 360 × 640 display. The same matrix survived all three methods. The UI uses clockwise degrees. |
| 1080p limit | PASS | Chrome encoded a 2160 × 3840 clip as 1080 × 1920, preserving the 24 frames. |
| Silent input | PASS | Streaming available. OBX disabled with an explanation. No audio was created. |
| MP3 audio | PASS | Streaming verified. OBX and AAC passthrough compression unavailable with reasons. |
| HDR-tagged video | PASS | PQ/BT.2020 metadata disabled compression. Tested the metadata guard, not an HDR screen. |
| Truncated and fragmented MP4 | PASS | Both were rejected in Chrome and in module tests. The previous download remained available. |
| Invalid media references and protection boxes | PASS | Mutated dref, encv, enca, pssh, invalid stco and invalid timing entries rejected. |
| Co64, multiple media boxes, repeated patch | PASS | Forced 64-bit offsets retained. Streaming remux after a multi-mdat OBX result kept the credit. Duplicate OBX stopped. A physical >4 GiB file was not tested. |
| Output corruption | PASS | Single-byte changes to a video sample, earlier AAC sample, composition timestamp, AVC configuration and patched AAC tail were caught. |
| Missing OBX module | PASS | A separate preview tree omitted obx.mjs. Setup remained incomplete and OBX was disabled. Independent streaming still produced a verified file. |
| Cancellation | PASS | Cancelled a live encoding job. Its previous OBX Blob URL stayed identical. Restarting completed normally. |
| Target size | PASS | A 0.01 MB target on the portrait test was disabled. The 2 MB request produced 1,929,710 bytes. |
| Desktop file selection and saving | PASS | Actual local file chooser, drag-and-drop test events, keyboard activation, muted preview and full-page downloads verified. An embedded-frame download event was inconclusive. Full-page downloads are the supported path. |
| 360 px layout | PASS | No horizontal overflow. The primary button ended about 626 px down on the empty page and 638 px down with the test clip selected. File details expand on demand. |
| Worker lifecycle | PASS | Offline-ready state required controller and 22 validated cache entries. A separate in-memory test detected removal and corruption, withheld readiness and verified repair. |
| Requests and privacy | PASS within observed scope | App resource observations contained only the local origin and local Blob reads. No media upload or third-party app request was observed. Network-disabled module tests and the isolated worker test used no real remote service. |
| Audio conversion in a separate desktop tool | FAIL for OBX compatibility | A desktop resampler rejected the two-LFE channel layout in the last four patched packets for mono and stereo fixtures. Chrome's muted previews reached the end. General player compatibility and audible quality are not established. Streaming is the default and keeps every original AAC packet. |
| Fresh browser profile with network physically off and a full network trace | UNTESTED | A managed profile was used, with the app server stopped and third-party connections restricted by the page policy. |
| Android Chrome, iOS Safari, desktop Safari and Firefox, native sharing | UNTESTED | A CSS viewport test does not establish physical device or OS share-sheet compatibility. |
| Direct CapCut file, actual social uploads, severe memory pressure | UNTESTED | No user video was provided, no platform account was accessed and no upload was attempted. |

## Server-off download evidence

All nine files played to the end in muted Chrome previews. ffprobe independently checked frame counts, presentation timestamps, timebases, track durations, orientation, color tags and audio packet timing. For both copy paths, every video packet matched the input in decode order by SHA-256. For OBX, only the last four AAC packet hashes changed. For compression the video is intentionally re-encoded and every audio packet matched. The downloaded copy files also matched the separately run JavaScript output for each method.

| Input | Original bytes | Streaming bytes | OBX bytes | H.264 bytes | Pictures | AAC packets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Portrait pattern | 3,309,501 | 3,309,501 | 3,314,188 | 1,929,710 | 120 | 95 |
| Aerial footage | 8,054,927 | 8,054,927 | 8,059,620 | 6,378,181 | 120 | 95 |
| Rotated landscape | 456,726 | 456,726 | 461,504 | 368,688 | 90 | 131 |

Independent packet checks also passed on 20 local stream-copy and OBX outputs across the fixture collection. No size guarantee follows from these examples.

## Regression checks

After changing the app, refresh the offline manifest and follow the clean-profile instructions in the README. The included `tools/check-cache.mjs` simulates the worker using isolated in-memory storage. A clean simulation served the embedded HTML and 21 distinct, allowlisted, same-origin static GETs. All 22 cached resources and the root navigation were then read with fetch disabled. The test rejects off-origin calls, request bodies and unexpected cache entries. The included `tools/check-copy.mjs` can recheck any pair of locally saved stream-copy or OBX files.

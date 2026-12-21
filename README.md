# SakuraFPS

SakuraFPS prepares MP4 downloads from local videos. There is no upload, server-side conversion, package installation or build step. The browser uses native media APIs and a bundled single-thread FFmpeg WebAssembly converter.

## Run SakuraFPS locally

With Node.js 24 or later, run the following command in the project folder.

```sh
node tools/serve.mjs
```

Open [SakuraFPS on port 8080](http://127.0.0.1:8080/). The interface defaults to Khmer. Use the language button in the top right to switch to English. The browser remembers your choice.

1. Choose a video, or try the generated MP4 in `sample/test-60fps.mp4`.
2. Click **ចាប់ផ្ដើម** or **Start**. SakuraFPS processes the file on your device.
3. Preview the result and choose **Download MP4** before closing the tab.

**SakuraFPS** is selected by default. For compatible MP4s it keeps the encoded video, replaces the last four AAC audio samples and writes the MP4 comment `SakuraFPS`. Both methods export only video and audio. Keep the original file and check the end of the audio in your player.

**SakuraFPS + Optimize** first reduces video bitrate on the device, then runs SakuraFPS on the verified intermediate MP4. It produces one download ending in `_SakuraFPS_Optimize.mp4`. The target is based on frame dimensions and frame rate, including portrait videos.

| Resolution | 30 FPS | 60 FPS |
| --- | --- | --- |
| Up to 720p | 7 Mbps | 8 Mbps |
| Up to 1080p | 8 Mbps | 10 Mbps |
| Above 1080p | 10 Mbps | 10 Mbps |

At or below the target, Optimize avoids re-encoding video when the stream can be copied into MP4. It can retry from the original if the measured video bitrate is too high. Simple scenes and short clips may use fewer bits. Re-encoding can lose fine detail.

## Input formats and conversion

- The picker accepts video files. Tested inputs include MP4, MOV, MKV, WebM, AVI, M4V, MPEG-TS, MPG, OGV, 3GP, FLV and WMV. Supported codecs depend on the browser and bundled decoders. Protected, broken and some uncommon streams cannot be converted.
- Compatible MP4s use the existing parser, with WebCodecs for accelerated compression. The fallback reads the source through a worker, extracts the first video and audio streams, copies compatible streams or converts to H.264 and AAC, and checks the resulting MP4 before applying SakuraFPS. It adds silent AAC for silent video. Re-encoded HDR is tone-mapped to SDR. The browser may be able to convert a video even when it cannot preview it.
- Serve the `vendor/` files alongside the app with `.wasm` mapped to `application/wasm`. The offline cache includes about 32 MB of converter assets. Conversion needs WebAssembly and workers. Software encoding can take time, especially on phones. Output memory limits and browser storage limits apply.

## Development

After editing app files, run `node tools/seal.mjs` to refresh the offline manifest and `node tools/check-cache.mjs` to verify it. Run `node tools/check-optimize.mjs` to check the bitrate rules and the low-bitrate path. Run `node tools/check-tracks.mjs` with FFmpeg and FFprobe on your PATH to test extra tracks and output verification.

The app uses the standalone processor in `js/obx.js`. The archived third-party client referenced in the historical notes is excluded from this repository. See [credits and notices](LICENSES.md) and the [previous test report](TEST-REPORT.md).

<details>
<summary>Earlier release notes and setup instructions (older interface)</summary>

## Quick start on Windows with VS Code

1. Stop the old Live Server instance and close its browser tabs. Extract the entire ZIP to a new folder. Keep the original folder for backup.
2. In VS Code, choose **File → Open Folder** and select the new folder containing `index.html`. Start **Go Live** using the Live Server extension. This path needs no Python.
3. If you used `127.0.0.1:5500` for the previous version, open [localhost on port 5500](http://localhost:5500/) in Chrome or Edge. If Live Server shows a different port, use that port. Use the same address for later offline visits.
4. Click **Offline ready**. This version verifies **21 local assets**. If you see a different count, save any previous result and use Ctrl+Shift+R while the new server is running.
5. Use **Choose video** to select `test-60fps.mp4` inside the `sample` folder. Leave **Preserve original quality** selected, click **Prepare MP4** and then **Save MP4**. The included test pattern is 360 × 640, 1.6 seconds, 60 FPS and 96 frames with stereo AAC audio. Expect **Ready for streaming**.
6. Click **Change** to select your own MP4. On a phone, tap **Details** to see the track information. A file called `my-edit.mp4` saves as `my-edit_SakuraFPS.mp4`. Save before closing the tab. The previous result stays available through a failed or cancelled attempt until you clear it or make another result.

If you already have Python 3, you can also serve the extracted directory with `python -m http.server 8080 --bind 127.0.0.1` and visit [the local page](http://127.0.0.1:8080/). Use a local web server or HTTPS for workers and modules. Double-clicking the HTML file skips that setup. On a phone, localhost points to the phone itself.

## Troubleshooting

- **Setup incomplete** concerns the offline app files. Click the badge for a list. Keep the correct folder open in Live Server and use **Check offline files**. Check for missing or edited files if it still fails. Browser storage and service workers must be available for offline use.
- **File errors** concern the chosen video. If the sample works, check that your original export has finished and is available on disk. For an incomplete or incompatible file, download the complete video again or export a self-contained, non-fragmented MP4 with H.264 video and AAC audio. Preserve the original. Renaming another format to MP4 does not convert it.
- **Compatibility changes** include ISO and QuickTime-style movie metadata, short zero alignment in codec extensions, and bounded trailing zero padding or a complete 128-byte ID3v1 tag. Recognized trailing bytes are kept inside a free-space box.
- **Media length correction** is limited to one media box. The complete index must account for every byte of its payload with non-overlapping samples. Only the size field is corrected in memory before the chosen operation. A notice appears when a copy was corrected. Missing media cannot be reconstructed. Outputs must pass strict verification.
- To report another failure, copy the full error including any byte counts. A small, non-private example that produces it can help locate an unsupported format.

Use Tab to move between controls, arrow keys for the radio group, and Enter or Space to activate a control as appropriate. Escape closes the dialog or cancels an active job. Checking a file and preparing it are separate steps. Cancel stops a running worker. In browsers without module workers, the fallback discards cancelled results and may take longer to release memory.

## Choose a method

| Method | What the saved MP4 contains |
| --- | --- |
| Preserve original quality · Prepare for streaming | Moves the movie index ahead of media, rebuilding chunk offsets and promoting 32-bit offsets to 64-bit when necessary. Video and audio sample bytes are compared independently. If the index is already first and no correction was made, **Already ready** offers the original bytes. |
| Editing News · OBX | The standalone SakuraFPS module replaces the final four AAC packets in the first audio track and sets the MP4 comment to `SakuraFPS`. Video is copied unchanged. Some editors and converters reject this unusual ending. Keep the original and check playback. The index is written at the end of the file. |
| Reduce file size | Explicitly re-encodes H.264 using native WebCodecs when supported. Audio stays silent or passes through as AAC-LC. This can lose detail or produce a larger file. See the final size before saving. |

No method restores missing picture detail, increases the original frame rate or guarantees how TikTok or another platform will process an upload. The app never posts to a platform.

## Hosting

Deploy `index.html`, `sw.js`, `app.webmanifest`, `css/`, `icons/` and `js/` together. The historical `method-api/` directory is unused and can be left out. Keep `sw.js` beside `index.html`. A dedicated HTTPS origin is simplest. All application paths are relative and support a directory URL ending in a slash. Disable automatic HTML or JavaScript injection, minification and rewriting. Do not rewrite missing modules to an HTML fallback.

| File | HTTP Content-Type |
| --- | --- |
| .html | text/html |
| .css | text/css |
| .js and .mjs | text/javascript or application/javascript |
| .webmanifest | application/manifest+json |
| .svg, .webp, .png | image/svg+xml, image/webp, image/png |

Serve `sw.js` with `Cache-Control: no-cache` so the browser can revalidate updates. For Nginx, extend the JavaScript entry in the existing `mime.types` file to include both `js` and `mjs`. Example directive inside the existing types block is `application/javascript js mjs;`. HTTPS hosting and the correct MIME mappings are sufficient. No cross-origin dependencies are required.

The HTML carries a Content Security Policy and a no-referrer policy. If your host supports per-path headers, the following additional response headers are suitable. The CSP header also applies to served worker scripts, which have their own execution environment.

```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; media-src blob:; manifest-src 'self'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
```

## Offline operation and privacy

- The HTML and SVG logo are pinned inside the service worker to tolerate development server injection. Its 21-entry SHA-256 manifest includes that exact HTML, styles, icons, artwork, web manifest, UI, worker entry point, parser, verifier, muxer, compressor and the standalone OBX module.
- While the page is controlled by the correct worker, a complete cache audit enables **Offline ready**. The badge opens the setup dialog. If an entry is missing, reconnect and use **Check offline files**. Incomplete installation never earns the ready badge. If all site data was removed, load the page online again.
- The cache only accepts specific application resources. The optional test clip is outside the app manifest and is never fetched by the app. The user’s file, preview, metadata and result stay out of Cache Storage and application databases. Closing the page loses the unsaved result. Downloaded files are managed by the browser and operating system.
- During preparation there are no requests to a processing API or third-party servers. Choosing Share invokes the operating system’s share sheet.
- To verify, open a clean browser profile. In DevTools, use **Application → Service Workers** and **Cache Storage** to verify control and the 21 expected entries. In **Network**, enable **Preserve log**, show **Domain** and **Method**, and filter by third-party requests. Load the page and try all modes. Expect only local application GETs or service-worker hits and local Blob media reads. Search for POST, PUT, PATCH, third-party domains and the filename. No uploads or external resources should appear. Turn off the connection, close the app tab and reopen its exact URL. Select a different file, prepare, play and save it. Inspect cache keys again for media or user data.

## Compatibility and limits

- Standard self-contained MP4 with one video and zero to four audio tracks. The parser validates brands, box sizes, local media references, track IDs, sample descriptions, chunk placement, sample sizes, timing, edit lists and rotation. Container validation cannot prove every original codec bitstream will decode on every player.
- Extra tracks such as subtitles, timecode and timed metadata are omitted from the prepared MP4 index. Copy modes can retain unreferenced bytes in the media data. Do not use them to erase sensitive information.
- Encrypted or fragmented MP4, external media, nonstandard transforms, multiple sample descriptions, shared or out-of-order chunks and ambiguous timing are rejected. Streaming stops for unfamiliar top-level boxes that might contain absolute offsets. Recognized but unsupported preview codecs can still be copied if structurally compatible.
- Copy verification reparses the Blob, checks complete codec descriptions, matrices, dimensions, sample counts, decode durations, presentation times, edit lists, sync samples and media clocks. The same timebase is retained, so exact comparisons are possible. Sample data is compared in decode order with bounded 1 MiB read windows. No complete-file equality test is used as a patch verdict.
- OBX requires ordinary version-0 mono or stereo AAC-LC with at least five packets. Earlier audio, all other tracks, the source rate, the final four replacement packets including padding, and the exact SakuraFPS comment are checked. Missing audio is never synthesized. Both the SakuraFPS comment and the earlier CompressBase comment prevent a second patch.
- Compression accepts supported 8-bit AVC, square pixels, even dimensions, limited-range BT.709 SDR and at most one compatible AAC-LC track. A silent video stays silent. Native codec probes check the source and encoder configuration. The first-frame probe can disable compression even when the browser exposes WebCodecs. The actual requested output is checked again before encoding. There is no cloud fallback.
- The optional 1080p limit fits the long edge within 1920 pixels and the short edge within 1080, allowing even-pixel rounding and no upscaling. Original frame presentation times, edits, orientation and frame count are retained. The output is decoded again before it is offered. Bitrate estimates use decimal MB, reserve 2.5% plus index and sample-table overhead and original audio bytes, and cap the requested rate below the original video bitrate. Auto targets about 78% of the original video payload.
- Guardrails include a 32 MiB index, 800,000 samples per track and one million total. OBX uses tighter metadata and audio limits. Encoding is limited to 10 minutes, 75,000 frames, 240 FPS, 4K-class geometry and about 192 MiB of estimated output, or 80 MiB on devices reporting 4 GB RAM or less. Actual device memory can be lower. Shorter clips help. A browser can terminate a tab before an error is reported.
- Files may retain source metadata. Review private location or author tags before posting publicly.

## Optional maintenance

No developer tools are needed for unchanged deployment. After source edits, run `node tools/seal.mjs` once with Node.js 24+ to refresh the HTML and logo snapshots, hashes and cache version in `sw.js`. Publish changed files together and the new worker last. Reload existing tabs when updating. These optional commands use built-in Node modules only and never run on page load.

```sh
node tools/check-cache.mjs
node tools/check-copy.mjs stream original.mp4 prepared.mp4
node tools/check-copy.mjs obx original.mp4 patched.mp4
```

The cache test simulates install, offline reads, corruption, eviction and repair in memory. The copy checker is for preservation modes. It does not validate an intentionally re-encoded output. See `TEST-REPORT.md` and `LICENSES.md` for results, credits, checksums and known limitations.

</details>

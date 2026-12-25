# Credits and license notices

## Original SakuraFPS files

The SakuraFPS interface, custom blossom logo, local icons, original illustrated landscape, MP4 parser, verifier, remuxer, WebCodecs integration, service worker and maintenance utilities were created for this project. No external fonts or stock images are needed. No public open-source license is assigned to the owner's original project files here.

## Local video converter

The files `vendor/ffmpeg-core.js` and `vendor/ffmpeg-core.wasm` are the unmodified ESM distribution of [@ffmpeg/core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) by Jerome Wu and contributors. The package declares GPL-2.0-or-later. It includes FFmpeg 5.1.4 and third-party codecs. See [the bundled GPL text](vendor/COPYING.GPLv2), [the upstream project and build scripts](https://github.com/ffmpegwasm/ffmpeg.wasm) and [FFmpeg source](https://github.com/FFmpeg/FFmpeg/tree/n5.1.4).

## Standalone Editing News (OBX)

The active app uses the project’s own `js/obx.js` with the local MP4 parser and verifier. It writes the comment `SakuraFPS`. The parser also recognizes older exports to prevent a second patch.

## Historical CompressBase integration

The following notices apply to the archived files in `method-api/`. These files are excluded from the app and its offline cache. The audit describes the previous integration.

Powered by [CompressBase](https://compressbase.com/). The [Method API guide](https://compressbase.com/method-api) describes the self-hosted browser integration. Reviewed on 20 December 2026. The public download did not specify a semantic version or a separate OSI license. The digests below identify the actual files reviewed. CompressBase retains its rights. Self-hosting is described in its guide. Preserve all provider notices, the visible linked credit and the metadata comment. No broader license is asserted.

The upstream client carries this notice, retained in the local client.

```js
// Public transport and local assembly only. No video/audio upload or encoding.
// Required: visible "Powered by CompressBase" credit linking to https://compressbase.com/
// beside the patching tool. Uncredited websites will be banned from API access.
// Preserve the output's "Patched by Compressbase" comment.
```

| Development source | SHA-256 of download | Disposition |
| --- | --- | --- |
| [client.mjs](https://compressbase.com/method-api/client.mjs) | `73827dcd859166b61ee4cefd067af8986a62c3529a5cb41a0b9ae81f6e1c44aa` | Adapted to expose only the documented local `patchVideo` OBX dispatch. |
| [resolution.mjs](https://compressbase.com/method-api/resolution.mjs) | `1d84b5699e24076fe7afe1f29a4d332c01dd735193236f9801657b3e7466b401` | Unmodified. Exports `readVideoResolutions`, `above1080p` and `RESOLUTION_ERROR`. |
| [obx.mjs](https://compressbase.com/method-api/obx.mjs) | `883cfdfe96acdec6a6567c498b27f5fe395b3e556bd1261204848f7a2fab9cf9` | Unmodified. Exports `patchObx`. No nested imports, worker or network I/O. |

The adapted `method-api/client.mjs` has SHA-256 `84bea4f8201b562093bad8c5fcc031e11339115134ba140b13a8d7a35d31ede2`.

### Integration audit

- The original client imports the resolution helper. Its `editing-news` branch dynamically imports `./obx.mjs` and calls `patchObx(file, { signal, onStatus })` without using the legacy endpoint. The local entry point retains that call and its visible attribution.
- The original client also contains branches for a legacy metadata POST and local assembly, conditional remux, Patchbox and legacy SL-SR. All those branches, remote defaults and their unrelated imports were omitted. No Nova/Patchbox or WebAssembly dependency ships here.
- The previous processor loaded the adapted client only for OBX. The current processor imports the standalone SakuraFPS module.
- The previous interface included a visible credit link for the CompressBase client.

## Development-only material

The aerial test used [portrait sample footage](https://github.com/kodewright/dummy-data) credited by the sample repository to Pexels. The downloaded source had SHA-256 `58b53153635735b819f448fdbfe3ed7a8cf9e5b245b913c0324f13cb01a1855b`. No aerial footage, media-generation binaries, documentation pages or browser automation packages are redistributed.

## Included synthetic sample

`sample/test-60fps.mp4` is a generated test pattern with a quiet synthesized tone. It was created for local troubleshooting using the FFmpeg testsrc2 and sine filters. The website does not load this file automatically.

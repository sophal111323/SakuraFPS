# SakuraFPS-API និង Extension 3.0.0

## ចាប់ផ្ដើមក្នុង Windows

ធ្វើការពីថត SakuraFPS-GitHub។ ត្រូវការ Node 24 និង npm។ API និង Worker ប្រើ Node built-ins។ តេស្តប្រើ Playwright Core ដែលកំណត់កំណែក្នុង package-lock.json និង FFmpeg មាន libx264។ កូដ js និង vendor ត្រូវនៅជិតថត API ដូចក្នុង checkout។ មិនចាំបាច់បើក Website ឬភ្ជាប់ GitHub ទេ។

```powershell
Set-Location .\SakuraFPS-API
npm.cmd ci --ignore-scripts
npm.cmd run build
npm.cmd start
```

បើក PowerShell ទីពីរនៅថត SakuraFPS-API ដដែល។ ប្រើគណនីប្រព័ន្ធដូចគ្នា ហើយរត់

```powershell
npm.cmd run pair
```

ចម្លងកូដប្រើបានម្ដងទៅ Popup ។ កូដបង្ហាញតែក្នុង terminal ផ្ទាល់។ កុំចម្លងចូល log ទំព័រ TikTok ឬកូដកម្មវិធី។ សូមអាន [ការដំឡើង V3](../SakuraFPS-EXT-V3/README-KM.md)។ ZIP និងថតដំឡើងក្នុងថតមេកំណត់ `http://127.0.0.1:8787`។ កុំប្ដូរ port នៃ build ក្នុងម៉ាស៊ីន។ កំណត់លំនាំដើមអាចដំណើរការដោយមិនចាំបាច់មាន .env។ ឯកសារទិន្នន័យនៅក្រៅ checkout ក្នុង `~/.sakurafps-v3`។ ប្រើតែមួយ API process សម្រាប់ទិន្នន័យនេះ។ កុំប្រើគណនី OS រួមជាមួយអ្នកមិនស្គាល់។

## កិច្ចសន្យា HTTP

ទាំងអស់មាន prefix `/api/v1`។ JSON ប្រើ Content-Type application/json។ POST /pair ទទួល `{"code":"…"}` ដែលមានអាយុ ៥ នាទី។ ឆ្លើយ token ចៃដន្យ ៣២ បៃជាអក្សរ hex និង expires ជា Unix milliseconds។ កូដរក្សាទុកតែជាឈ្មោះ hash ក្នុងថតឯកជន។ រាល់សំណើបន្ទាប់ត្រូវមាន `Authorization: Bearer <token>`។ token ក្នុង storage.session ផុតក្នុងមួយម៉ោង ហើយមួយ session ជាម្ចាស់ការងារដាច់ដោយឡែក។ ការបិទ API លុបសម័យក្នុង memory។ មិនត្រូវរំពឹងថាកូដថ្មីអាចអានការងារចាស់បាន។

| សំណើ | ទិន្នន័យនិងលទ្ធផល |
|---|---|
| POST /jobs | Idempotency-Key ជា UUID ថ្មីក្នុង header និង JSON `{"mode":"obx","bytes":212000,"mediaType":"video/mp4"}` ឬ mode optimize។ បាន jobId, state, mode, expires។ key ដដែលនិងទិន្នន័យដដែលទទួលការងារដដែល។ |
| PUT /jobs/:id/input | application/octet-stream មាន Content-Length ត្រឹមត្រូវ ផ្ញើបៃដើមម្ដងដោយគ្មានឈ្មោះ។ |
| POST /jobs/:id/process | មិនចាំបាច់មាន body។ ឆ្លើយ 202 ហើយដាក់ក្នុងជួរតែម្ដង។ |
| GET /jobs/:id | state, stage, progress ចន្លោះ 0–1 ឬ null, error ឬ result។ លទ្ធផលមាន size, sha256, frames, fps, duration, width, height, rotation, codec, encoded។ |
| GET /jobs/:id/result | MP4 មួយដង មាន no-store, Content-Length, X-Job-Id និង X-Mode។ បន្ទាប់ពីផ្ទេរ ឬផ្ដាច់ ការងារត្រូវលុប។ |
| DELETE /jobs/:id | អាចហៅម្ដងទៀត។ បញ្ឈប់ Worker ឬ stream និងលុបទិន្នន័យ។ |

401 ត្រូវភ្ជាប់ឡើងវិញ។ 404 អាចជាការងារដែលបានលុប ឬគ្មានសិទ្ធិ។ 409 លំដាប់មិនត្រឹមត្រូវ។ 410 ផុតកំណត់។ 413 លើសទំហំ។ 429/503 ត្រូវរង់ចាំ។ Client សាកសំណើដែលមានសុវត្ថិភាព ឬមាន key ដដែលសរុបដល់ ៣ ដង ដោយគោរព Retry-After។ មិនផ្ញើបៃដើម ឬភ្ជាប់ទៅ TikTok សារជាថ្មីដោយស្វ័យប្រវត្តិ។ បើផ្ទេរ result ដាច់ ត្រូវចាប់ផ្ដើមថ្មី។

## ការដំណើរការ និងការរក្សាទុក

API ទទួល stream ទៅថតចៃដន្យ។ ជួរ FIFO ក្នុង memory សម្រាប់ instance មួយ មាន Worker ថ្មីមួយក្នុងពេលតែមួយ។ ការងារសរុប ៤ និងមួយម្ចាស់ ២។ មួយម្ចាស់អាចបង្កើត ១២ ដងក្នុងមួយនាទី និងស្នើ ២០០ ដងក្នុងមួយនាទី។ ទំហំឯកសារមួយអតិបរមា 128 MiB រយៈពេល 180 វិនាទី ជ្រុង 4096 pixels ផ្ទៃ 8,847,360 pixels និង 240 FPS។ ទំហំថាសបម្រុងគិតតាមចំនួនការងារ។ ប្រើ disk quota បន្ថែមលើ VPS។ ដែនកំណត់មានក្នុង .env.example។

Worker ប្រើ Node 24 ដាច់ពី API។ វាអាន js/worker.js ពី Website ផ្ទាល់ ហើយត្រួតពិនិត្យ hash នឹង sw.js នៅពេល build និង startup។ Node ផ្ដល់ FileReaderSync សម្រាប់ WORKERFS និងអានតែ WASM ដើមលើថាស។ គ្មាន WebCodecs ក្នុង runtime នេះ ដូច្នេះប្រើ software តាម inspect។ prepare ប្រើ mode និង software flag ដដែល។ js/verify.js ផ្ទៀងផ្ទាត់លទ្ធផល។ Extension ប្រើច្បាប់ចម្លង mp4.js, boxes.js និង tables.js ដើម្បីពិនិត្យបន្ថែម។ រក្សាអាជ្ញាបណ្ណ LICENSES.md និង vendor/COPYING.GPLv2 ជាមួយប្រភព។

អាយុកាលការងារ ១០ នាទី ទុកលទ្ធផលរហូតដល់ ២ នាទីក្រោយរួច។ លុប input ពេលជោគជ័យ។ ការបោះបង់ កំហុស ឬផ្ទេរចប់បង្កឱ្យសម្អាត។ ពិនិត្យថតសល់រាល់ ១០ វិនាទី និងពេល startup។ បើបិទ Browser ភ្លាមៗ ឬបណ្ដាញផ្ដាច់ DELETE អាចមិនទៅដល់។ អាយុកាលការងារនឹងកំណត់ការសម្អាត។ ក្រោយ crash ផ្ដាច់ការងារចាស់ ហើយទាមទារភ្ជាប់ឡើងវិញ។ គ្មានការបន្តការងារ ឬភ្ជាប់ឡើងវិញដោយខ្លួនឯង។
## ដំឡើងលើ VPS នៅពេលម្ចាស់បានត្រៀមរួច

មិនបានដំឡើងលើ VPS ឬផ្ដល់ domain ឱ្យអ្នកទេ។ ការកំណត់ខាងក្រោមសម្រាប់ Linux មាន Node 24 នៅ /usr/bin/node, systemd, util-linux prlimit និង [Bubblewrap](https://github.com/containers/bubblewrap) ដែលអនុញ្ញាត unprivileged user namespaces។ ត្រូវផ្ទៀងផ្ទាត់តាមប្រព័ន្ធពិតជាមុន។ [Node permissions](https://nodejs.org/docs/latest-v24.x/api/permissions.html) ជួយកំណត់ការអានឯកសារ។ សម្រាប់ production ប្រើបន្ថែម mount namespace, private network, prlimit និង systemd។ កុំប្រើ development service ជា public API។

1. បង្កើតគណនី Linux សម្រាប់សេវាឈ្មោះ sakurafps ដែលគ្មានសិទ្ធិ root។ ដាក់ច្បាប់ចម្លង checkout ដែលបានសាកល្បងក្នុង /opt/sakurafps/releases/<version> ហើយកំណត់ symlink /opt/sakurafps/current។ Source ត្រូវ read-only សម្រាប់គណនីសេវា។ មិនត្រូវបញ្ចូល API, .env, node_modules ឬថតទិន្នន័យក្នុង static host។ Website ដើមនៅដដែល។
2. ដាក់ /etc/sakurafps/api.env សិទ្ធិ 0600 ដោយកំណត់ NODE_ENV=production, DATA_DIR=/var/lib/sakurafps, PORT=8787 និង API_ORIGIN ជា HTTPS origin ពិតដែលអ្នកគ្រប់គ្រង គ្មានផ្លូវ ឬ / ចុងក្រោយ។ ឧទាហរណ៍ក្នុង .env.example ត្រូវបានបដិសេធ។ ប្រើថាសឯកជនមាន quota។ មិនត្រូវ backup ថត media បណ្ដោះអាសន្ន។
3. ដាក់ deploy/sakurafps.service ទៅ /etc/systemd/system/។ ពិនិត្យ systemd-analyze verify, daemon-reload និងចាប់ផ្ដើម service។ ពិនិត្យ namespace isolation និង execution របស់ worker ជាមួយ sample មុនបើកបណ្ដាញ។ ប្រសិនបើបរិស្ថានរារាំង bwrap ត្រូវដោះស្រាយក្នុង staging ដោយរក្សាសុវត្ថិភាព។ កុំប្ដូរទៅ development ដើម្បីរំលង។ កំណត់ 150 វិនាទី CPU លើ Worker, 180 វិនាទី wall time និង 2304 MiB សម្រាប់ service ទាំងមូល។
4. ត្រៀម DNS និង TLS ដែលមានសុពលភាពលើដែន API ដាច់ដោយឡែក។ ប្រើ deploy/nginx-location.conf តែក្នុង dedicated HTTPS server។ មិនអនុញ្ញាតបណ្ដាញក្រៅទៅ 8787។ ពិនិត្យ nginx -t, បិទ body buffering និងកំណត់ proxy ឬ CDN កុំឱ្យរក្សា logs ដែលមាន URL, headers, tokens ឬ media។ កុំបន្ថែម wildcard CORS។ ផ្ដល់កូដតាមបណ្ដាញឯកជនទៅអ្នកមានសិទ្ធិម្នាក់។ រត់ពី terminal មានសិទ្ធិអ្នកគ្រប់គ្រង
```sh
sudo -u sakurafps env DATA_DIR=/var/lib/sakurafps /usr/bin/node /opt/sakurafps/current/SakuraFPS-API/pair.mjs
```
5. កំណត់ environment variable API_ORIGIN នៅលើម៉ាស៊ីន build ឱ្យដូចគ្នា។ រត់ `node build.mjs --production` ពី SakuraFPS-API។ ឯកសារ ZIP នៅ release/SakuraFPS-EXT-V3.zip។ ពិនិត្យ manifest, config.js និងអាសយដ្ឋានក្នុង Popup មុនអនុញ្ញាត។ មិនត្រូវបញ្ចូលកូដ pairing ក្នុងកញ្ចប់។
6. បើចង់ត្រឡប់ក្រោយ សូមបិទ V3 បញ្ឈប់ការងារ និង API ប្ដូរ symlink ទៅកំណែដែលតេស្តរួច ស្ដារការកំណត់ proxy, service និង Extension ដែលត្រូវគ្នា។ បើត្រឡប់ទៅ V2 គ្រាន់តែបិទ V3 ហើយបើក V2 ដែលនៅដដែល។ ពិនិត្យថតបណ្ដោះអាសន្ន និងសម័យចាស់ក្រោយ restart។ កុំបន្តការងារដែលមិនអាចបញ្ជាក់បាន។

## បញ្ជីសាកល្បងដោយម្ចាស់លើ TikTok ពិត

ប្រើគណនីមានសិទ្ធិ និងវីដេអូអនុញ្ញាតសម្រាប់តេស្ត។ ជ្រើសទម្រង់ថ្មីទំនេរ ហើយផ្ទៀងផ្ទាត់ដែននិងការយល់ព្រមមុនជ្រើសឯកសារ។ ពិនិត្យថាមានផ្ទាំង SakuraFPS តែមួយ។ សាកជ្រើស ឬទម្លាក់ឯកសារតែមួយ។ ពិនិត្យ preview, សំឡេងចុងក្រោយ និងការកំណត់របស់អ្នក។ ការភ្ជាប់អាចចាប់ផ្ដើម upload ពិត។ **ឈប់មុនចុច Post ឬ Schedule**។ បើទំព័របដិសេធ File assignment ឬគ្មានសញ្ញាគ្រប់គ្រាន់ កុំបង្ខំ កុំបញ្ជូនម្ដងទៀត។ ពិនិត្យ Studio ដោយផ្ទាល់។


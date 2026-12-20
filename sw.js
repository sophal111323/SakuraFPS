// SakuraFPS cache manifest. The version changes with the asset list or worker.
// Re-run tools/seal.mjs after source edits. No build is required to deploy.
const LOGO = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"-35 -34 70 70\">\n  <defs>\n    <linearGradient id=\"bloom\" x1=\"0\" x2=\".45\" y2=\"1\">\n      <stop stop-color=\"#ffd6f7\"/><stop offset=\".29\" stop-color=\"#caadff\"/>\n      <stop offset=\".6\" stop-color=\"#9461fa\"/><stop offset=\"1\" stop-color=\"#6721df\"/>\n    </linearGradient>\n    <linearGradient id=\"fold\" x2=\"1\" y2=\".25\">\n      <stop stop-color=\"#fff\" stop-opacity=\".06\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\".6\"/>\n    </linearGradient>\n    <g id=\"petal\">\n      <path d=\"M0 4C-6 0-21-16-10-29Q-6-34 0-28Q5-34 10-29C21-18 8 1 0 4\" fill=\"url(#bloom)\"/>\n      <path d=\"M0-28Q6-33 10-28C17-19 9-9 1-3C8-14 7-22 0-28\" fill=\"url(#fold)\"/>\n    </g>\n  </defs>\n  <use href=\"#petal\"/><use href=\"#petal\" transform=\"rotate(72)\"/><use href=\"#petal\" transform=\"rotate(144)\"/><use href=\"#petal\" transform=\"rotate(216)\"/><use href=\"#petal\" transform=\"rotate(288)\"/>\n  <circle r=\"10\" fill=\"#7434df\"/>\n  <path fill=\"white\" d=\"M-4 -8Q-6 -9 -6 -6V6Q-6 9 -4 8L8 1.6Q10 0 8 -1.6Z\"/>\n</svg>\n";
const SHELL = "<!doctype html>\n<html lang=\"km\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; base-uri 'none'; script-src 'self'; style-src 'self'; font-src data:; img-src 'self'; media-src blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; frame-src 'none'; form-action 'none'\">\n  <meta name=\"referrer\" content=\"no-referrer\">\n  <meta http-equiv=\"x-dns-prefetch-control\" content=\"off\">\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n  <meta name=\"theme-color\" content=\"#f5f3ff\">\n  <meta name=\"description\" data-en-content=\"Prepare MP4 videos on your device with SakuraFPS and verify the original video frames.\" content=\"រៀបចំវីដេអូ MP4 នៅលើឧបករណ៍របស់អ្នកដោយប្រើ SakuraFPS និងផ្ទៀងផ្ទាត់ហ្វ្រេមវីដេអូដើម។\">\n  <title data-en=\"SakuraFPS · Prepare MP4 videos\">SakuraFPS · រៀបចំវីដេអូ MP4</title>\n  <link rel=\"icon\" type=\"image/svg+xml\" href=\"./icons/sakura.svg\">\n  <link rel=\"apple-touch-icon\" href=\"./icons/app-192.png\">\n  <link rel=\"manifest\" href=\"./app.webmanifest\">\n  <link rel=\"stylesheet\" href=\"./css/fonts.css\">\n  <link rel=\"stylesheet\" href=\"./css/app.css\">\n  <script src=\"./js/app.js\" type=\"module\"></script>\n  <script src=\"./js/blossoms.js\" type=\"module\"></script>\n</head>\n<body>\n  <svg class=\"symbols\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\">\n    <symbol id=\"help-icon\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9.3\"/><path d=\"M9.4 9a2.7 2.7 0 1 1 4.3 2.2c-1.2.8-1.7 1-1.7 2.3M12 16.8v.1\"/></symbol>\n    <symbol id=\"folder\" viewBox=\"0 0 24 24\"><path d=\"M3 18.5V6a2 2 0 0 1 2-2h4l2.5 2.6H19a2 2 0 0 1 2 2V10M3.3 18.8l2.1-7a2 2 0 0 1 1.9-1.5H21a1.3 1.3 0 0 1 1.3 1.7l-2 6a2.4 2.4 0 0 1-2.3 1.8H5a2 2 0 0 1-2-2\"/></symbol>\n    <symbol id=\"lock\" viewBox=\"0 0 24 24\"><rect x=\"4.4\" y=\"10\" width=\"15.2\" height=\"11.2\" rx=\"2.4\"/><path d=\"M7.4 10V7a4.6 4.6 0 0 1 9.2 0v3M12 14.5v2.2\"/></symbol>\n    <symbol id=\"shield\" viewBox=\"0 0 24 24\"><path d=\"M12 2.2c2 1.5 5.2 2.6 8 3.1v6c0 4.7-2.8 8-8 10.5-5.2-2.5-8-5.8-8-10.5v-6c2.8-.5 6-1.6 8-3.1Z\"/><path d=\"m8.6 11.9 2.3 2.3 4.6-5\"/></symbol>\n    <symbol id=\"reduce\" viewBox=\"0 0 24 24\"><path d=\"M4 9h5V4M3 3l6 6M20 9h-5V4m6-1-6 6M4 15h5v5m-6 1 6-6m11 0h-5v5m6 1-6-6\"/></symbol>\n    <symbol id=\"clap\" viewBox=\"0 0 24 24\"><path d=\"M3 9.5h18V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 0-1-4L19.4 2 21 6 3 9.5Zm3.8-5L10 8m2.4-4.7L16 7\"/><path d=\"m10 13 4 2.4-4 2.4Z\" fill=\"currentColor\" stroke-width=\"1.3\"/></symbol>\n    <symbol id=\"close\" viewBox=\"0 0 24 24\"><path d=\"m6 6 12 12M6 18 18 6\"/></symbol>\n    <symbol id=\"tick\" viewBox=\"0 0 24 24\"><path d=\"m5 12 4.5 4.5L19 7\"/></symbol>\n    <symbol id=\"save-icon\" viewBox=\"0 0 24 24\"><path d=\"M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4\"/></symbol>\n    <symbol id=\"share-icon\" viewBox=\"0 0 24 24\"><path d=\"M12 15V3m-5 5 5-5 5 5M8 10H5v11h14V10h-3\"/></symbol>\n    <symbol id=\"external\" viewBox=\"0 0 24 24\"><path d=\"M8 16 20 4M11 4h9v9M6 6H4v14h14v-2\"/></symbol>\n  </svg>\n  <div class=\"atmosphere\" aria-hidden=\"true\">\n    <div class=\"petal-field\"></div>\n    <div class=\"sakura-air\"><i></i><i></i><i></i></div>\n  </div>\n  <header>\n    <div class=\"wrap nav\">\n      <div class=\"wordmark\"><img src=\"./icons/sakura.svg\" width=\"38\" height=\"38\" alt=\"\">Sakura<span>FPS</span></div>\n      <button id=\"language\" class=\"minimal\" type=\"button\" lang=\"en\" aria-label=\"Switch to English\">\n        <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"9\"/><path d=\"M3 12h18\"/></svg>\n        <span>English</span>\n      </button>\n      <div class=\"nav-actions\" hidden>\n        <button type=\"button\" id=\"offline\" class=\"state\" data-en-title=\"Offline settings\" title=\"ការកំណត់សម្រាប់ប្រើក្រៅបណ្ដាញ\"><span class=\"light\"></span><span id=\"offline-text\" data-en=\"Checking…\" aria-live=\"polite\">កំពុងពិនិត្យ…</span></button>\n        <button type=\"button\" id=\"help\" class=\"minimal\" data-en-label=\"How it works\" aria-label=\"របៀបប្រើ\"><svg><use href=\"#help-icon\"/></svg><span data-en=\"How it works\">របៀបប្រើ</span></button>\n      </div>\n    </div>\n  </header>\n  <main class=\"wrap\" data-view=\"choose\">\n    <div class=\"intro\">\n      <div class=\"floral\" aria-hidden=\"true\">\n        <span class=\"blossom\"><i></i></span>\n        <span class=\"blossom small\"><i></i></span>\n        <i class=\"pollen\"></i><i class=\"pollen\"></i><i class=\"pollen\"></i>\n      </div>\n      <h1 class=\"wordmark\" lang=\"en\"><img src=\"./icons/sakura.svg\" width=\"72\" height=\"72\" alt=\"\">Sakura<span>FPS</span></h1>\n      <p data-en=\"Choose a video, press Start, then download your finished file.\">ជ្រើសរើសវីដេអូ ចុចចាប់ផ្តើម រួចទាញយកឯកសារដែលបានរួចរាល់</p>\n    </div>\n    <noscript>ឧបករណ៍នេះត្រូវការ JavaScript។ សូមបើក JavaScript រួចបើកទំព័រនេះម្ដងទៀតតាម HTTPS ឬ localhost។</noscript>\n    <ol class=\"steps\" data-en-label=\"Video preparation steps\" aria-label=\"ជំហានរៀបចំវីដេអូ\">\n      <li aria-current=\"step\" data-en=\"Video\"><span><b>1</b><svg aria-hidden=\"true\"><use href=\"#tick\"/></svg></span>វីដេអូ</li>\n      <li data-en=\"Method\"><span><b>2</b><svg aria-hidden=\"true\"><use href=\"#tick\"/></svg></span>វិធីរៀបចំ</li>\n      <li data-en=\"Download\"><span><b>3</b><svg aria-hidden=\"true\"><use href=\"#tick\"/></svg></span>ទាញយក</li>\n    </ol>\n    <div class=\"workspace\">\n      <section id=\"source\" data-en-label=\"Source video\" aria-label=\"វីដេអូដើម\">\n        <input id=\"file\" type=\"file\" accept=\"video/mp4,.mp4\" hidden>\n        <button type=\"button\" id=\"picker\">\n          <span class=\"art\" aria-hidden=\"true\"></span>\n          <span class=\"reticle\" aria-hidden=\"true\"><i></i><i></i><i></i></span>\n          <span class=\"choose\" data-en=\"Choose video\"><svg><use href=\"#folder\"/></svg>ជ្រើសរើសវីដេអូ</span>\n          <span class=\"hint\" data-en=\"or drag and drop an MP4 here\">ឬអូសឯកសារ MP4 មកទម្លាក់នៅទីនេះ</span>\n        </button>\n        <div class=\"selected\" id=\"selected\" hidden>\n          <div class=\"filename\">\n            <strong id=\"name\" dir=\"auto\"></strong>\n            <button class=\"minimal\" type=\"button\" id=\"replace\" data-en=\"Replace\">ប្ដូរ</button>\n            <button class=\"icon-button\" type=\"button\" id=\"clear\" data-en-label=\"Remove source video\" aria-label=\"ដកវីដេអូដើមចេញ\"><svg><use href=\"#close\"/></svg></button>\n          </div>\n          <video id=\"original\" controls playsinline muted preload=\"metadata\" data-en-label=\"Source video preview\" aria-label=\"មើលវីដេអូដើមជាមុន\"></video>\n          <p class=\"video-note\" id=\"source-note\" hidden></p>\n          <button type=\"button\" class=\"summary\" id=\"details\" aria-controls=\"metadata\" aria-expanded=\"false\"><span id=\"quick\"></span><span data-en=\"Details \">ព័ត៌មានលម្អិត <b aria-hidden=\"true\">+</b></span></button>\n          <dl id=\"metadata\"></dl>\n        </div>\n      </section>\n      <section class=\"settings panel\" data-en-label=\"Video preparation settings\" aria-label=\"ការកំណត់សម្រាប់រៀបចំវីដេអូ\">\n        <div class=\"showpiece\" aria-hidden=\"true\">\n          <div class=\"film-stack\">\n            <i></i><i></i>\n            <i class=\"film-face\"><svg viewBox=\"0 0 36 36\"><path d=\"M10 6Q10 3 13 5L32 16Q35 18 32 20L13 31Q10 33 10 30Z\"/></svg></i>\n            <span class=\"mini-sakura\"></span>\n            <span class=\"shine\"></span>\n          </div>\n        </div>\n        <fieldset id=\"methods\">\n          <legend data-en=\"Preparation method\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M3 6h3m5 0h10M3 12h10m5 0h3M3 18h4m5 0h9\"/><circle cx=\"8.5\" cy=\"6\" r=\"2.25\"/><circle cx=\"15.5\" cy=\"12\" r=\"2.25\"/><circle cx=\"9.5\" cy=\"18\" r=\"2.25\"/></svg>វិធីរៀបចំវីដេអូ</legend>\n          <label class=\"option\">\n            <input type=\"radio\" name=\"method\" value=\"obx\" id=\"obx\" checked>\n            <img class=\"method-logo\" src=\"./icons/sakura.svg\" width=\"40\" height=\"40\" alt=\"\">\n            <span><strong>SakuraFPS</strong><small id=\"obx-description\" aria-live=\"polite\"></small></span>\n          </label>\n        </fieldset>\n        <div class=\"actions\">\n          <button class=\"primary\" type=\"button\" id=\"prepare\" data-en=\"Start\">\n            <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\">\n              <circle cx=\"12\" cy=\"12\" r=\"10\"/>\n              <path d=\"M10 8.6 15.6 12 10 15.4Z\" fill=\"currentColor\" stroke-width=\"1.6\"/>\n            </svg>ចាប់ផ្ដើម</button>\n        </div>\n      </section>\n    </div>\n    <p class=\"message\" id=\"status\" role=\"status\" aria-live=\"polite\" aria-atomic=\"true\"></p>\n    <section class=\"render-card panel\" id=\"job\" aria-labelledby=\"job-title\" hidden>\n      <div class=\"render-top\">\n        <span class=\"active-tag\"><i aria-hidden=\"true\"></i><span id=\"job-kind\"></span></span>\n        <span class=\"clock\" role=\"timer\" data-en-label=\"Elapsed time\" aria-label=\"រយៈពេលដែលបានចំណាយ\">\n          <svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 6v6l4 2\"/></svg>\n          <span id=\"elapsed\">00:00</span>\n        </span>\n      </div>\n      <div class=\"render-center\">\n        <div class=\"orbit\" aria-hidden=\"true\">\n          <div class=\"satellite\"></div>\n          <div class=\"rosette\">\n            <svg viewBox=\"0 0 100 116\">\n              <defs>\n                <radialGradient id=\"silk\" cx=\".48\" cy=\"1\" r=\".97\">\n                  <stop stop-color=\"#8539bc\"/><stop offset=\".32\" stop-color=\"#b57ef2\"/>\n                  <stop offset=\".69\" stop-color=\"#ecc3fc\"/><stop offset=\".9\" stop-color=\"#ffcae2\"/>\n                  <stop offset=\"1\" stop-color=\"#fff3fa\"/>\n                </radialGradient>\n                <linearGradient id=\"shine\" x1=\"0\" y1=\"0\" x2=\".3\" y2=\"1\">\n                  <stop stop-color=\"#fff\"/><stop offset=\".67\" stop-color=\"#fff\" stop-opacity=\"0\"/>\n                </linearGradient>\n                <linearGradient id=\"crease\">\n                  <stop stop-color=\"#fffdff\" stop-opacity=\"0\"/>\n                  <stop offset=\".5\" stop-color=\"#fff\" stop-opacity=\".8\"/>\n                  <stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/>\n                </linearGradient>\n              </defs>\n              <g id=\"sakura-petal\">\n              <path fill=\"url(#silk)\" stroke=\"#f8b4de\" stroke-width=\"1.2\" d=\"M49 114C34 98 1 76 2 43 3 22 12 4 30 3 39 3 42 14 48 15 54 16 58 3 70 4 88 4 101 23 97 50 94 76 69 94 49 114Z\"/>\n              <path fill=\"url(#shine)\" d=\"M9 51Q5 23 23 11C38 2 41 28 55 17 33 48 9 61 42 100Q16 80 9 51\"/>\n              <path fill=\"url(#shine)\" d=\"M69 7C92 8 100 48 77 74Q98 26 69 7\"/>\n              <path fill=\"url(#crease)\" d=\"M49 111Q32 57 50 16 43 57 49 111M54 107Q93 67 84 28 88 69 54 107\"/>\n              <path fill=\"none\" stroke=\"#fff\" stroke-width=\"1\" opacity=\".5\" d=\"M49 107Q56 57 67 34M48 104Q24 56 20 33M54 99Q73 75 78 51\"/>\n              </g>\n            </svg>\n            <svg viewBox=\"0 0 100 116\"><use href=\"#sakura-petal\"/></svg>\n            <svg viewBox=\"0 0 100 116\"><use href=\"#sakura-petal\"/></svg>\n            <svg viewBox=\"0 0 100 116\"><use href=\"#sakura-petal\"/></svg>\n            <svg viewBox=\"0 0 100 116\"><use href=\"#sakura-petal\"/></svg>\n          </div>\n        </div>\n        <h2 id=\"job-title\" tabindex=\"-1\"></h2>\n        <p data-en=\"Keep this tab open until your video is ready.\">សូមបើកផ្ទាំងនេះទុករហូតដល់វីដេអូរួចរាល់។</p>\n        <div class=\"meter\">\n          <div class=\"jobline\"><span id=\"phase\" role=\"status\" aria-live=\"polite\"></span><strong id=\"percent\"></strong></div>\n          <progress max=\"1\" id=\"progress\" data-en-label=\"Video preparation progress\" aria-label=\"វឌ្ឍនភាពនៃការរៀបចំវីដេអូ\"></progress>\n        </div>\n        <div class=\"render-file\"><svg aria-hidden=\"true\"><use href=\"#clap\"/></svg><bdi id=\"job-name\"></bdi></div>\n      </div>\n      <div class=\"metrics\" id=\"job-metrics\">\n        <div><strong id=\"job-size\"></strong><span data-en=\"File size\">ទំហំឯកសារ</span></div>\n        <div><strong id=\"job-duration\"></strong><span data-en=\"Duration\">រយៈពេល</span></div>\n        <div><strong id=\"job-rate\"></strong><span data-en=\"Frame rate\">អត្រាហ្វ្រេម</span></div>\n      </div>\n      <button type=\"button\" id=\"cancel\" class=\"secondary\" hidden data-en=\"Cancel\"><svg aria-hidden=\"true\"><use href=\"#close\"/></svg>បោះបង់</button>\n    </section>\n    <section class=\"result panel\" id=\"result\" aria-labelledby=\"result-heading\" hidden>\n      <div class=\"result-top\">\n        <span class=\"verified-mark\" aria-hidden=\"true\"><svg><use href=\"#tick\"/></svg></span>\n        <div>\n          <h2 id=\"result-heading\" tabindex=\"-1\"></h2>\n          <p id=\"result-name\" dir=\"auto\"></p>\n        </div>\n        <button type=\"button\" id=\"discard\" class=\"icon-button\" data-en-label=\"Dismiss result\" aria-label=\"ដកលទ្ធផលចេញ\"><svg><use href=\"#close\"/></svg></button>\n      </div>\n      <div class=\"result-content\">\n        <div>\n          <video controls muted playsinline preload=\"metadata\" id=\"output\" data-en-label=\"Prepared video preview\" aria-label=\"មើលវីដេអូដែលបានរៀបចំជាមុន\"></video>\n          <p class=\"video-note\" id=\"output-note\" hidden></p>\n        </div>\n        <div class=\"result-details\">\n          <div class=\"save-line\">\n            <a id=\"save\" class=\"primary\" download data-en=\"Download MP4\"><svg><use href=\"#save-icon\"/></svg>រក្សាទុក MP4</a>\n            <button id=\"share\" class=\"secondary\" type=\"button\" hidden data-en=\"Share\"><svg><use href=\"#share-icon\"/></svg>ចែករំលែក</button>\n          </div>\n          <button type=\"button\" class=\"minimal\" id=\"choose-next\" data-en=\"Choose another video\"><svg aria-hidden=\"true\"><use href=\"#folder\"/></svg>ជ្រើសរើសវីដេអូថ្មី</button>\n          <p class=\"message\" id=\"share-status\" role=\"status\"></p>\n        </div>\n      </div>\n    </section>\n  </main>\n  <footer class=\"wrap credits\">\n    <p lang=\"en\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"m7 8-5 4 5 4m10-8 5 4-5 4M14.5 4l-5 16\"/></svg>Developed by <a href=\"https://t.me/thephal\" target=\"_blank\" rel=\"noopener noreferrer\">SakuraAPI</a></p>\n    <small data-en=\"© 2026 SakuraFPS. All rights reserved.\">© 2026 SakuraFPS. រក្សាសិទ្ធិគ្រប់យ៉ាង។</small>\n  </footer>\n  <dialog id=\"guide\" aria-labelledby=\"guide-title\">\n    <div class=\"modal-title\"><h2 id=\"guide-title\">របៀបប្រើ</h2><button type=\"button\" id=\"close-guide\" data-en-label=\"Close\" aria-label=\"បិទ\" class=\"icon-button\"><svg><use href=\"#close\"/></svg></button></div>\n    <div id=\"about\">\n      <p><span data-en=\"Choose an MP4 on your device and press \">ជ្រើសរើសឯកសារ MP4 នៅលើឧបករណ៍របស់អ្នក រួចចុច </span><b data-en=\"Start\">ចាប់ផ្ដើម</b><span data-en=\". Review and save the result before uploading it. Your original file stays unchanged.\">។ ពិនិត្យលទ្ធផល ហើយរក្សាទុកមុននឹងបង្ហោះដោយខ្លួនឯង។ ឯកសារដើមរបស់អ្នកនៅដដែល។</span></p>\n      <h3>SakuraFPS</h3>\n      <p data-en=\"Use a standard, unencrypted, non-fragmented MP4 with mono or stereo AAC-LC audio. SakuraFPS replaces the last four AAC samples of the first audio track and sets the MP4 comment to SakuraFPS. Some players may have trouble at the end of the video. SakuraFPS checks the video data byte by byte.\">សូមប្រើឯកសារ MP4 ស្តង់ដារដែលមិនបានអ៊ិនគ្រីប ឬបំបែកជាផ្នែកៗ ហើយមានសំឡេង AAC-LC មួយឆានែល ឬពីរឆានែល។ SakuraFPS កែសំណាក AAC ចំនួន ៤ ចុងក្រោយនៃខ្សែសំឡេងទីមួយ ហើយកំណត់មតិយោបល់ក្នុងឯកសារ MP4 ជា SakuraFPS។ កម្មវិធីខ្លះអាចមានបញ្ហាពេលចាក់ដល់ចុងវីដេអូ។ SakuraFPS ផ្ទៀងផ្ទាត់ទិន្នន័យវីដេអូម្ដងមួយបៃ។</p>\n      <p data-en=\"SakuraFPS cannot restore detail lost in an earlier export, add real frames, or control how TikTok or other platforms re-encode your video.\">គ្មានវិធីណាអាចស្ដារព័ត៌មានលម្អិតដែលបាត់បង់ពេលនាំចេញពីមុន បន្ថែមហ្វ្រេមពិត ឬគ្រប់គ្រងរបៀបដែល TikTok ឬវេទិកាផ្សេងទៀតអ៊ិនកូដវីដេអូរបស់អ្នកឡើងវិញបានទេ។</p>\n    </div>\n    <div id=\"cache-info\" hidden>\n      <p id=\"offline-detail\"></p>\n      <p data-en=\"Open this page online over HTTPS or localhost. Once the app is ready for offline use, you can visit the same address without an internet connection.\">នៅពេលមានអ៊ីនធឺណិត សូមបើកទំព័រនេះតាម HTTPS ឬ localhost។ រង់ចាំរហូតដល់ឃើញ «ប្រើបានក្រៅបណ្ដាញ»។ បន្ទាប់មក អ្នកអាចបើកអាសយដ្ឋានដដែលបាន ទោះគ្មានអ៊ីនធឺណិតក៏ដោយ។</p>\n      <p data-en=\"Only app files are cached. Your videos and their details stay on your device and are excluded from the app cache. Save your video before closing this page.\">មានតែឯកសាររបស់កម្មវិធីប៉ុណ្ណោះដែលត្រូវបានរក្សាទុកក្នុងឃ្លាំងផ្ទុកបណ្ដោះអាសន្ន។ វីដេអូ និងព័ត៌មានលម្អិតអំពីឯកសាររបស់អ្នកមិនត្រូវបានផ្ញើទៅម៉ាស៊ីនមេ ឬរក្សាទុកក្នុងឃ្លាំងផ្ទុកបណ្ដោះអាសន្នរបស់កម្មវិធីទេ។ សូមរក្សាទុកលទ្ធផលមុនពេលបិទទំព័រ។</p>\n      <button type=\"button\" class=\"secondary\" id=\"retry\" data-en=\"Check offline files\">ពិនិត្យឯកសារសម្រាប់ប្រើក្រៅបណ្ដាញ</button>\n    </div>\n  </dialog>\n</body>\n</html>\n";
const VERSION = '1f8ed537f22ad6f4';
const FILES = {
  "index.html": "2681ed672c1f6e3075af0ceff47777f3d99a54271b3451df3de1a2b88d67a910",
  "app.webmanifest": "4fb1ab81467135d1fa066fa71d14373e8c3adcc42cc752d93ed401f3521ad765",
  "css/app.css": "93f006d5893a1580fe551378a30f11857002456aeace42dd99f1bd1a642508e7",
  "css/fonts.css": "e6ce20c5222b313da7c87f5bbf89fdbda3cfa1d539ceb3e4092993058ec4b3d4",
  "icons/app-192.png": "1aa226070eb4bd4fdcc1d738fd07bbdb833bfcf801c1e2cfe235a4486ecd6c8f",
  "icons/app-512.png": "4ec9b0e2acb39328ae64575d89dff4f04188ecb54ed4714d2dd0bc826aebbe53",
  "icons/blossom.webp": "403798d18f2e81651a0f9b96d73e10c65857722979fbbe02a40a364d7d074558",
  "icons/dusk.webp": "1c6b698183c3ac3b52b4d57d39b3e867f1778702076c49e385cfb6f2a334f6b5",
  "icons/sakura.svg": "7d8c0ce51d92c9f3c6952c282a9cfe3b09cd95bdab77007ab3da2a2f355a4b7a",
  "js/app.js": "c7c8b32118174d100655d735118d34131f456dc1525a30e164a0f3d1b9c819ad",
  "js/blossoms.js": "ae1c9327787a7654b4b3ee0f93c51354e8afea3495d90ddd394327a553d852fb",
  "js/boxes.js": "69b2e62443d496e6de0b6748254e98b389c276b712a9801372727dfd00ff35a1",
  "js/budget.js": "dbabee7ad80be40faf9bf755eb52aa24c7ad37f9249e3f6a62688b2ee00ee9c4",
  "js/compress.js": "e38edfed85cf127d5ed07ac96bb2aef0047a537369373331d08d48ab62cae01e",
  "js/input.js": "ffe9c93c762bc6012ff091526105019ff4ce1a0f51528d6712be6e5e1cbfd8b3",
  "js/khmer.js": "1efe1d377665907488db497322c17b209e3c9ec41e559ec8163323356960d447",
  "js/language.js": "83992ae8988952c46b3c54149f775347bee4f0a9600538b4c7e98955a920f842",
  "js/mp4.js": "d85c5d6336fcde02ca3522b618fff810717f1850bf255b266809dcefa74b54fc",
  "js/mux.js": "2fc5bb4b7b0d5e3776b878351cd2bdddf679d1d58bc93cafa985d8795f779c70",
  "js/obx.js": "f7dbe14cb4c76d94856677daf3e69b156c4221f828fc6d6f15016ae3e7e8dc25",
  "js/offline.js": "f55e00930843121ff6718cf1a5b4a8ab15d0fe633982b981763e39567d398bdd",
  "js/processor.js": "95bd2d2b3373b5bd285bcdd3e6ce9e9552179d747c2facb0caf918eca24c355f",
  "js/stream.js": "f5f5322d6568ebaf9eea222a62b1fe62ca5d2ca28f22870aed1f3229b4cc455a",
  "js/tables.js": "5ffd26f5273264c1bf6f2dee69a8cf6795ef2bdb862cd1eab739b4fba8490d85",
  "js/verify.js": "d6d854e8d3dc96c006084802aed6efebf9fd4bdedab602a6df826904d796fda9",
  "js/worker.js": "7e6f9f627fb27bf04bd95e17cc1dcf779e65a5e62b64c2706537c09d80e7db72"
};
const scope = self.registration.scope;
const prefix='sakurafps:'+scope+':';
const cacheName=prefix+VERSION;
const url=path=>new URL(path,scope).href;
const paths=new Map(Object.keys(FILES).map(key=>[url(key),key]));
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  n=>n.toString(16).padStart(2,'0')).join('');
async function valid(response,key) {
  if(!response || !response.ok || response.redirected || response.type==='opaque') return false;
  const mime=response.headers.get('Content-Type')||'';
  if(/\.m?js$/.test(key)&&!/^(text|application)\/(java|ecma)script\b/i.test(mime)) return false;
  if(/\.css$/.test(key)&&!/^text\/css/i.test(mime)) return false;
  if(/\.html$/.test(key)&&!/^text\/html/i.test(mime)) return false;
  return (await digest(await response.arrayBuffer()))===FILES[key];
}
// A local development server may inject a live-reload script into HTML
// and SVG. Cache the sealed copies of both, with the same integrity checks.
const pinned={'index.html':SHELL,'icons/sakura.svg':LOGO};
const types={html:'text/html',svg:'image/svg+xml',css:'text/css',js:'text/javascript',
  mjs:'text/javascript',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'};
async function fetchLocal(cache,key) {
  const ext=key.split('.').at(-1);
  let bytes=pinned[key];
  if(bytes===undefined) {
    const res=await fetch(url(key),{mode:'same-origin',redirect:'error',cache:'no-store',
      credentials:'same-origin',referrerPolicy:'no-referrer'});
    if(res.status!==200 || res.redirected || res.type==='opaque') throw new Error('Missing asset: '+key);
    bytes=await res.arrayBuffer();
    // Undo only an editor's line-ending conversion and optional UTF-8 BOM.
    // Cache nothing unless the final bytes match the shipped digest.
    if(['css','js','mjs','webmanifest'].includes(ext) && await digest(bytes)!==FILES[key]) {
      bytes=(await new Response(bytes).text()).replace(/\r\n/g,'\n');
    }
  }
  const response=new Response(bytes,{headers:{'Content-Type':types[ext],
    'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
  if(!await valid(response.clone(),key)) throw new Error('Missing or changed asset: '+key);
  await cache.put(url(key),response.clone());
  return response;
}
async function audit(repair) {
  const cache=await caches.open(cacheName);
  const missing=[];
  await Promise.all(Object.keys(FILES).map(async key=>{
    try {
      if(await valid(await cache.match(url(key)),key)) return;
      if(repair) {
        await fetchLocal(cache,key);
        if(await valid(await cache.match(url(key)),key)) return;
      }
    } catch { /* Keep all working assets usable while reporting the gap. */ }
    missing.push(key);
  }));
  return {ready:!missing.length,count:paths.size,missing};
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const result=await audit(true);
  // Keep an existing complete version if a deployment is incomplete.
  if(!result.ready && self.registration.active && (await caches.keys()).some(k=>k.startsWith(prefix)&&k!==cacheName)) {
    const old=await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(async k=>(await caches.open(k)).match(url('index.html'))));
    if(old.some(Boolean)) throw new Error('Incomplete release');
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  if((await audit(false)).ready) {
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
  }
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data?.kind!=='audit'||!event.ports[0]) return;
  event.waitUntil(audit(event.data.repair).then(result=>event.ports[0].postMessage(result),
    ()=>event.ports[0].postMessage({ready:false,missing:['Cache unavailable']})));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('range')) return;
  const u=new URL(req.url);
  if(u.origin!==self.location.origin) return;
  if(req.mode==='navigate' && (u.href.split('?')[0]===scope||u.pathname===new URL('index.html',scope).pathname)) {
    u.href=url('index.html');
  }
  const key=paths.get(u.href);
  if(!key) return; // No runtime caching of non-manifest paths or media.
  event.respondWith((async()=>{
    let cache;
    try {
      cache=await caches.open(cacheName);
      const hit=await cache.match(url(key));
      if(hit && await valid(hit.clone(),key)) return hit;
    } catch { /* Normal static hosting still works without Cache Storage. */ }
    try { if(cache) return await fetchLocal(cache,key); } catch { /* Report incomplete. */ }
    const clients=await self.clients.matchAll({type:'window'});
    for(const client of clients) client.postMessage({kind:'incomplete'});
    return req.mode==='navigate'||!cache?fetch(req):Response.error();
  })());
});

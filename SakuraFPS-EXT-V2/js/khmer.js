// Only the UI translates worker messages. Leave codec identifiers and file data alone.
const messages=new Map([
  ['Reading the video…','កំពុងអានវីដេអូ…'],
  ['Opening the local video converter…','កំពុងបើកកម្មវិធីបម្លែងវីដេអូ…'],
  ['Converting to MP4…','កំពុងបម្លែងទៅជា MP4…'],
  ['This video needs software conversion.','វីដេអូនេះត្រូវការការបម្លែងទម្រង់។'],
  ['The video converter is unavailable. Reconnect and reload the page.','មិនអាចបើកកម្មវិធីបម្លែងវីដេអូបានទេ។ សូមភ្ជាប់អ៊ីនធឺណិត ហើយផ្ទុកទំព័រឡើងវិញ។'],
  ['No readable video stream was found. Choose a complete, unprotected video.','រកមិនឃើញវីដេអូដែលអាចអានបានទេ។ សូមជ្រើសរើសវីដេអូពេញលេញដែលមិនបានអ៊ិនគ្រីប។'],
  ['Could not convert this video. Check the codec or try a shorter file.','មិនអាចបម្លែងវីដេអូនេះបានទេ។ សូមពិនិត្យកូឌិក ឬសាកល្បងវីដេអូខ្លីជាងនេះ។'],
  ['This video is too large to convert on this device. Try a shorter clip.','វីដេអូនេះធំពេកសម្រាប់បម្លែងលើឧបករណ៍នេះ។ សូមសាកល្បងវីដេអូខ្លីជាងនេះ។'],
  ['Processing stalled. Try a shorter video or close other apps to free up memory.','ដំណើរការបានគាំង។ សូមសាកល្បងវីដេអូខ្លីជាងនេះ ឬបិទកម្មវិធីខ្លះដើម្បីបង្កើនអង្គចងចាំទំនេរ។'],
  ['This device could not process the file.','មិនអាចដំណើរការឯកសារនេះនៅលើឧបករណ៍បានទេ។'],
  ['The browser could not transfer the result. Try a smaller file.','កម្មវិធីរុករកមិនអាចផ្ទេរលទ្ធផលបានទេ។ សូមសាកល្បងឯកសារតូចជាងនេះ។'],
  ['Processing stopped. Try a smaller file or close other apps to free up memory.','ដំណើរការរៀបចំវីដេអូបានឈប់។ សូមសាកល្បងឯកសារតូចជាងនេះ ឬបិទកម្មវិធីខ្លះដើម្បីបង្កើនអង្គចងចាំទំនេរ។'],
  ['Reading the MP4 index…','កំពុងអានលិបិក្រម MP4…'],
  ['Preparing the AAC audio tail…','កំពុងរៀបចំផ្នែកចុងក្រោយនៃសំឡេង AAC…'],
  ['Checking the output index…','កំពុងពិនិត្យលិបិក្រមនៃឯកសារថ្មី…'],
  ['Comparing encoded video…','កំពុងប្រៀបធៀបទិន្នន័យវីដេអូ…'],
  ['Checking audio and sync…','កំពុងពិនិត្យសំឡេង និងភាពស៊ីគ្នាជាមួយវីដេអូ…'],
  ['Only video and audio tracks are included in the prepared MP4.','ឯកសារ MP4 ដែលបានរៀបចំមានតែវីដេអូ និងសំឡេងប៉ុណ្ណោះ។'],
  ['Kept the trailing tag in a standard MP4 padding box.','បានរក្សាទុកស្លាកនៅចុងឯកសារក្នុងប្រអប់ទិន្នន័យបន្ថែមតាមស្តង់ដារ MP4។'],
  ['Wrapped the trailing zero padding in an MP4 box.','បានដាក់បៃសូន្យនៅចុងឯកសារក្នុងប្រអប់ MP4។'],
  ['Corrected the media length in a local copy. All indexed samples are present.','បានកែទំហំទិន្នន័យក្នុងច្បាប់ចម្លងលើឧបករណ៍នេះ។ សំណាកទាំងអស់ក្នុងលិបិក្រមមានគ្រប់ចំនួន។'],
  ['OBX needs audio. This clip is silent. Use Prepare for streaming.','វីដេអូនេះគ្មានសំឡេងទេ។ សូមជ្រើសរើសវីដេអូដែលមានសំឡេងសម្រាប់ SakuraFPS។'],
  ['OBX needs ordinary mono or stereo AAC-LC as the first audio track.','ខ្សែសំឡេងទីមួយត្រូវតែជា AAC-LC មួយឆានែល ឬពីរឆានែល ដើម្បីប្រើ SakuraFPS។'],
  ['OBX needs more than four AAC samples.','SakuraFPS ត្រូវការសំណាកសំឡេង AAC យ៉ាងតិច ៥។'],
  ['This file already has an OBX comment. Select the original to avoid a second patch.','ឯកសារនេះបានកែសម្រួល រួចហើយ។ សូមជ្រើសរើសឯកសារដើម ដើម្បីជៀសវាងការកែម្ដងទៀត។'],
  ['This index is too large for the local OBX method. Use Prepare for streaming.','លិបិក្រមធំពេកសម្រាប់ SakuraFPS នៅលើឧបករណ៍នេះ។ សូមជ្រើសរើសវីដេអូខ្លីជាងនេះ។'],
  ['OBX is unavailable. Check the local OBX module or use Prepare for streaming.','មិនអាចប្រើ SakuraFPS បានទេ។ សូមពិនិត្យម៉ូឌុល SakuraFPS លើឧបករណ៍នេះ។'],
  ['This file is empty. Wait for the export or download to finish.','ឯកសារនេះទទេ។ សូមរង់ចាំរហូតដល់ការនាំចេញ ឬការទាញយកបានបញ្ចប់។'],
  ['The download contains a web page. Download the actual video, then try again.','ឯកសារដែលបានទាញយកជាទំព័របណ្ដាញ។ សូមទាញយកវីដេអូផ្ទាល់ ហើយព្យាយាមម្ដងទៀត។'],
  ['This file is too short to be an MP4. Check the download or export.','ឯកសារនេះតូចពេកសម្រាប់ MP4។ សូមពិនិត្យថាការទាញយក ឬនាំចេញបានបញ្ចប់ឬនៅ។'],
  ['Unrecognized data follows the MP4. Export a fresh copy from your editor.','មានទិន្នន័យមិនស្គាល់នៅចុងឯកសារ MP4។ សូមនាំចេញឯកសារថ្មីពីកម្មវិធីកាត់តរបស់អ្នក។'],
  ['The browser could not read this file. Save it locally, close the editor and choose it again.','កម្មវិធីរុករកមិនអាចអានឯកសារនេះបានទេ។ សូមរក្សាទុកវាលើឧបករណ៍ បិទកម្មវិធីកាត់ត រួចជ្រើសរើសវាម្ដងទៀត។'],
  ['This MP4 has damaged or unsupported metadata.','ទិន្នន័យពិពណ៌នានៃឯកសារ MP4 នេះខូច ឬមិនត្រូវបានគាំទ្រ។'],
  ['An MP4 offset exceeds the safe range.','ទីតាំងទិន្នន័យក្នុង MP4 ហួសដែនកំណត់សុវត្ថិភាព។'],
  ['Incomplete extended MP4 header.','ក្បាលទិន្នន័យពង្រីករបស់ MP4 មិនពេញលេញ។'],
  ['This MP4 may be incomplete. Finish the download or export it again.','ឯកសារ MP4 នេះអាចមិនពេញលេញ។ សូមទាញយកឱ្យចប់ ឬនាំចេញម្ដងទៀត។'],
  ['Too many MP4 metadata entries.','ឯកសារ MP4 មានទិន្នន័យពិពណ៌នាច្រើនពេក។'],
  ['Choose a complete MP4 video.','សូមជ្រើសរើសវីដេអូ MP4 ដែលពេញលេញ។'],
  ['This file has too many top-level boxes.','ឯកសារនេះមានប្រអប់ទិន្នន័យកម្រិតកំពូលច្រើនពេក។'],
  ['An MP4 table is too large.','តារាងទិន្នន័យ MP4 ធំពេក។'],
  ['Invalid remuxed chunk offset.','ទីតាំងប្លុកទិន្នន័យក្រោយរៀបចំឡើងវិញមិនត្រឹមត្រូវ។'],
  ['Sample outside the file.','ទីតាំងសំណាកហួសព្រំដែនឯកសារ។'],
  ['Could not read the entire sample. Select the file again.','មិនអាចអានសំណាកទាំងមូលបានទេ។ សូមជ្រើសរើសឯកសារម្ដងទៀត។'],
  ['Fragmented MP4 is unsupported. Export a standard, single-file MP4.','មិនគាំទ្រ MP4 ដែលបំបែកជាផ្នែកៗទេ។ សូមនាំចេញជា MP4 ស្តង់ដារតែមួយឯកសារ។'],
  ['Encrypted, linked or item-based MP4 files are unsupported.','មិនគាំទ្រ MP4 ដែលបានអ៊ិនគ្រីប ប្រើតំណភ្ជាប់ ឬផ្អែកលើធាតុដាច់ដោយឡែកទេ។'],
  ['Truncated audio configuration.','ការកំណត់សំឡេងមិនពេញលេញ។'],
  ['Invalid MPEG-4 descriptor.','ទិន្នន័យពិពណ៌នា MPEG-4 មិនត្រឹមត្រូវ។'],
  ['Missing AAC configuration.','ខ្វះការកំណត់ AAC។'],
  ['Invalid audio description.','ទិន្នន័យពិពណ៌នាសំឡេងមិនត្រឹមត្រូវ។'],
  ['Invalid video sample description.','ទិន្នន័យពិពណ៌នាសំណាកវីដេអូមិនត្រឹមត្រូវ។'],
  ['Missing video dimensions.','ខ្វះទទឹង និងកម្ពស់វីដេអូ។'],
  ['Incomplete video configuration.','ការកំណត់វីដេអូមិនពេញលេញ។'],
  ['Invalid AVC decoder configuration.','ការកំណត់កម្មវិធីឌិកូដ AVC មិនត្រឹមត្រូវ។'],
  ['Mirrored or nonstandard video orientation is unsupported.','មិនគាំទ្រវីដេអូដែលបានឆ្លុះដូចកញ្ចក់ ឬបង្វិលខុសស្តង់ដារទេ។'],
  ['Missing track duration or timebase.','ខ្វះរយៈពេល ឬមូលដ្ឋានពេលវេលារបស់ខ្សែទិន្នន័យ។'],
  ['Invalid track header.','ក្បាលខ្សែទិន្នន័យមិនត្រឹមត្រូវ។'],
  ['Invalid track handler.','ប្រភេទខ្សែទិន្នន័យមិនត្រឹមត្រូវ។'],
  ['Malformed edit list.','បញ្ជីកែសម្រួលមានទម្រង់មិនត្រឹមត្រូវ។'],
  ['External media references are unsupported. Choose a self-contained MP4.','មិនគាំទ្រតំណទៅទិន្នន័យខាងក្រៅទេ។ សូមជ្រើសរើស MP4 ដែលមានទិន្នន័យទាំងអស់ក្នុងឯកសារតែមួយ។'],
  ['Use one codec configuration per track.','សូមប្រើការកំណត់កូឌិកតែមួយសម្រាប់ខ្សែទិន្នន័យនីមួយៗ។'],
  ['Missing or external media reference.','ខ្វះតំណទៅទិន្នន័យ ឬតំណនោះចង្អុលទៅឯកសារខាងក្រៅ។'],
  ['Incomplete metadata header.','ក្បាលទិន្នន័យពិពណ៌នាមិនពេញលេញ។'],
  ['Invalid track reference.','តំណទៅខ្សែទិន្នន័យមិនត្រឹមត្រូវ។'],
  ['Missing MP4 header. Choose a file exported in MP4 format.','ខ្វះក្បាលឯកសារ MP4។ សូមជ្រើសរើសឯកសារដែលបាននាំចេញជាទម្រង់ MP4។'],
  ['Missing movie index (moov). Let the export or download finish and select the complete MP4.','ខ្វះលិបិក្រមវីដេអូ (moov)។ សូមរង់ចាំឱ្យការនាំចេញ ឬការទាញយកបញ្ចប់ រួចជ្រើសរើសឯកសារ MP4 ពេញលេញ។'],
  ['Invalid MP4 brand header.','ក្បាលសម្គាល់ទម្រង់ MP4 មិនត្រឹមត្រូវ។'],
  ['Choose an MPEG-4 video file, exported as MP4.','សូមជ្រើសរើសវីដេអូ MPEG-4 ដែលបាននាំចេញជា MP4។'],
  ['No media data in this MP4.','ឯកសារ MP4 នេះគ្មានទិន្នន័យវីដេអូ ឬសំឡេងទេ។'],
  ['The index is too large for safe local processing. Choose a shorter video.','លិបិក្រមធំពេកសម្រាប់ការរៀបចំដោយសុវត្ថិភាពលើឧបករណ៍នេះ។ សូមជ្រើសរើសវីដេអូខ្លីជាងនេះ។'],
  ['Invalid track IDs.','លេខសម្គាល់ខ្សែទិន្នន័យមិនត្រឹមត្រូវ។'],
  ['Select an MP4 containing a single video track.','សូមជ្រើសរើស MP4 ដែលមានខ្សែវីដេអូតែមួយ។'],
  ['Use one video and up to four audio tracks.','សូមប្រើខ្សែវីដេអូតែមួយ និងខ្សែសំឡេងយ៉ាងច្រើន ៤។'],
  ['Unexpected extra track in the prepared MP4.','មានខ្សែទិន្នន័យបន្ថែមដែលមិនរំពឹងទុកក្នុងឯកសារ MP4 ដែលបានរៀបចំ។'],
  ['This clip has too many samples for a safe in-memory check. Try a shorter export.','វីដេអូនេះមានសំណាកច្រើនពេកសម្រាប់ការពិនិត្យក្នុងអង្គចងចាំ។ សូមសាកល្បងវីដេអូខ្លីជាងនេះ។'],
  ['Invalid MP4 sample size table.','តារាងទំហំសំណាក MP4 មិនត្រឹមត្រូវ។'],
  ['Invalid compact sample sizes.','ទំហំសំណាកក្នុងតារាងបង្រួមមិនត្រឹមត្រូវ។'],
  ['An MP4 sample has no data.','សំណាក MP4 មួយគ្មានទិន្នន័យ។'],
  ['Malformed MP4 sample table.','ទម្រង់តារាងសំណាក MP4 មិនត្រឹមត្រូវ។'],
  ['Invalid MP4 timing run.','លំដាប់ពេលវេលា MP4 មិនត្រឹមត្រូវ។'],
  ['MP4 sample and timing counts disagree.','ចំនួនសំណាក MP4 និងចំនួនកំណត់ត្រាពេលវេលាមិនត្រូវគ្នា។'],
  ['Invalid MP4 chunks.','ប្លុកទិន្នន័យ MP4 មិនត្រឹមត្រូវ។'],
  ['Multiple sample descriptions are unsupported.','មិនគាំទ្រការពិពណ៌នាសំណាកច្រើនប្រភេទទេ។'],
  ['Invalid chunk mapping.','ការផ្គូផ្គងប្លុកទិន្នន័យមិនត្រឹមត្រូវ។'],
  ['Overlapping or out-of-order chunks are unsupported.','មិនគាំទ្រប្លុកទិន្នន័យដែលត្រួតគ្នា ឬខុសលំដាប់ទេ។'],
  ['A sample points outside the media data.','ទីតាំងសំណាកស្ថិតនៅក្រៅទិន្នន័យវីដេអូ និងសំឡេង។'],
  ['Some MP4 samples have no chunk.','សំណាក MP4 ខ្លះមិនមានប្លុកទិន្នន័យទេ។'],
  ['Unsafe media timebase.','មូលដ្ឋានពេលវេលាមិនអាចប្រើបានដោយសុវត្ថិភាពទេ។'],
  ['Invalid sync sample table.','តារាងសំណាកសម្រាប់ធ្វើសមកាលកម្មមិនត្រឹមត្រូវ។'],
  ['Overlapping picture timestamps are unsupported.','មិនគាំទ្រហ្វ្រេមដែលមានពេលបង្ហាញត្រួតគ្នាទេ។'],
  ['Overlapping tracks are unsupported.','មិនគាំទ្រខ្សែទិន្នន័យដែលត្រួតគ្នាទេ។'],
  ['The final open-ended MP4 box is too large to close.','ប្រអប់ទិន្នន័យ MP4 ចុងក្រោយធំពេក មិនអាចកំណត់ទំហំបញ្ចប់បានទេ។'],
  ['Choose a method.','សូមជ្រើសរើសវិធីរៀបចំវីដេអូ។'],
  ['Keeping the original video bitrate…','កំពុងរក្សា Bitrate ដើម…'],
  ['Adjusting the video bitrate…','កំពុងកែតម្រូវ Bitrate វីដេអូ…'],
  ['This encoder could not reduce the video bitrate safely. Try SakuraFPS.','ឧបករណ៍នេះមិនអាចបន្ថយ Bitrate ឱ្យត្រូវតាមគោលដៅបានទេ។ សូមប្រើ SakuraFPS។'],
  ['Encoding H.264 on this device…','កំពុងបង្ហាប់វីដេអូ H.264…'],
  ['Finishing the encoder…','កំពុងបញ្ចប់ការបង្ហាប់…'],
  ['Writing MP4 and copying audio…','កំពុងបង្កើត MP4 និងចម្លងសំឡេង…'],
  ['Decoding the result to check every frame…','កំពុងពិនិត្យគ្រប់ហ្វ្រេមនៃវីដេអូដែលបានបង្ហាប់…'],
  ['SakuraFPS export verified.','បានផ្ទៀងផ្ទាត់ SakuraFPS រួចរាល់។'],
  ['This browser needs both H.264 decoding and encoding through WebCodecs.','កម្មវិធីរុករកនេះមិនគាំទ្រការបង្ហាប់ H.264 តាម WebCodecs ទេ។ សូមប្រើ SakuraFPS។'],
  ['Local compression is unavailable on this device.','ឧបករណ៍នេះមិនអាចបង្ហាប់វីដេអូបានទេ។ សូមប្រើ SakuraFPS។'],
  ['Use limited-range BT.709 SDR video. HDR, wide-gamut and uncertain color are kept in copy modes only.','Optimize ត្រូវការវីដេអូ SDR BT.709 ដែលមានកម្រិតពណ៌ Limited។ សូមប្រើ SakuraFPS ដើម្បីរក្សាពណ៌ដើម។'],
  ['Compression needs even dimensions and square pixels without cropping.','Optimize ត្រូវការទទឹង និងកម្ពស់ជាចំនួនគូ ហើយភីកសែលត្រូវមានរាងការេ។'],
  ['Compression can copy one mono or stereo AAC-LC track, or a silent video.','សូមប្រើខ្សែសំឡេង AAC-LC តែមួយ ដែលមានមួយឬពីរឆានែល។'],
  ['This video is too long to optimize on this device. Try a shorter clip.','វីដេអូនេះវែងពេកសម្រាប់ Optimize លើឧបករណ៍នេះ។ សូមប្រើវីដេអូខ្លីជាងនេះ។'],
  ['Try a shorter or lower-resolution source for this device.','សូមប្រើវីដេអូខ្លីជាងនេះ ឬវីដេអូដែលមានកម្រិតភាពច្បាស់ទាបជាងនេះ។'],
  ['This device cannot optimize the original resolution and frame rate.','ឧបករណ៍នេះមិនអាចបង្ហាប់ដោយរក្សាកម្រិតភាពច្បាស់ និងអត្រាហ្វ្រេមដើមបានទេ។'],
  ['The browser has no H.264 encoder for this size, rate and bitrate.','កម្មវិធីរុករកនេះមិនអាចបង្ហាប់ H.264 តាមកម្រិតភាពច្បាស់ និងអត្រាហ្វ្រេមនេះបានទេ។'],
  ['The actual output exceeded the local memory budget. Try a smaller target.','អង្គចងចាំឧបករណ៍មិនគ្រប់គ្រាន់ទេ។ សូមប្រើវីដេអូខ្លីជាងនេះ។'],
  ['The media codec stopped responding.','ការបង្ហាប់បានគាំង។ សូមព្យាយាមម្ដងទៀត។'],
  ['The file is truncated or too large for available memory. Try a shorter MP4.','ឯកសារមិនពេញលេញ ឬធំពេកសម្រាប់អង្គចងចាំទំនេរ។ សូមសាកល្បង MP4 ខ្លីជាងនេះ។'],
  ['There is not enough local storage or memory. Free some space and retry.','ទំហំផ្ទុក ឬអង្គចងចាំលើឧបករណ៍មិនគ្រប់គ្រាន់ទេ។ សូមបង្កើនទំហំទំនេរ ហើយព្យាយាមម្ដងទៀត។'],
  ['Local processing failed. Try a shorter MP4.','ការរៀបចំវីដេអូលើឧបករណ៍នេះបានបរាជ័យ។ សូមសាកល្បង MP4 ខ្លីជាងនេះ។'],
  ['No valid MP4 was produced.','មិនអាចបង្កើតឯកសារ MP4 ត្រឹមត្រូវបានទេ។'],
  ['Unexpected AAC tail length.','ប្រវែងផ្នែកចុងក្រោយនៃសំឡេង AAC ខុសពីការរំពឹងទុក។'],
  ['Missing SakuraFPS comment or incompatible audio.','ខ្វះមតិយោបល់ SakuraFPS ឬទម្រង់សំឡេងមិនត្រូវគ្នា។'],
  ['Could not confirm the four OBX audio samples.','មិនអាចផ្ទៀងផ្ទាត់សំណាកសំឡេង SakuraFPS ទាំង ៤ បានទេ។'],
  ['The audio tail was already patched.','ផ្នែកចុងក្រោយនៃសំឡេងត្រូវបានកែរួចហើយ។'],
  ['A track is missing.','ខ្វះខ្សែទិន្នន័យមួយ។'],
  ['The index is still behind the media.','លិបិក្រមនៅតែស្ថិតក្រោយទិន្នន័យវីដេអូ និងសំឡេង។'],
  ['Unexpected H.264 output configuration.','ការកំណត់លទ្ធផល H.264 ខុសពីការរំពឹងទុក។'],
  ['Track identity or sample count changed.','លេខសម្គាល់ខ្សែទិន្នន័យ ឬចំនួនសំណាកបានផ្លាស់ប្ដូរ។'],
  ['Playback duration changed.','រយៈពេលចាក់វីដេអូបានផ្លាស់ប្ដូរ។'],
  ['Track alignment changed.','ការតម្រឹមខ្សែទិន្នន័យបានផ្លាស់ប្ដូរ។'],
  ['Track duration or timebase changed.','រយៈពេល ឬមូលដ្ឋានពេលវេលានៃខ្សែទិន្នន័យបានផ្លាស់ប្ដូរ។'],
  ['Sample durations changed.','រយៈពេលនៃសំណាកបានផ្លាស់ប្ដូរ។'],
  ['Display, orientation or duration changed.','ការបង្ហាញ ទិស ឬរយៈពេលបានផ្លាស់ប្ដូរ។'],
  ['Codec configuration changed.','ការកំណត់កូឌិកបានផ្លាស់ប្ដូរ។'],
  ['Keyframes changed.','ហ្វ្រេមគន្លឹះបានផ្លាស់ប្ដូរ។'],
  ['Presentation timestamps changed.','ពេលវេលាបង្ហាញបានផ្លាស់ប្ដូរ។'],
  ['Frame presentation times changed.','ពេលវេលាបង្ហាញហ្វ្រេមបានផ្លាស់ប្ដូរ។'],
  ['Orientation changed.','ទិសវីដេអូបានផ្លាស់ប្ដូរ។'],
  ['Movie timing changed.','ពេលវេលាវីដេអូបានផ្លាស់ប្ដូរ។']
]);

const areas=new Map([
  ['file','ឯកសារ'],['index','លិបិក្រម'],['metadata','ទិន្នន័យពិពណ៌នា'],
  ['video description','ការពិពណ៌នាវីដេអូ'],['audio description','ការពិពណ៌នាសំឡេង'],
  ['media data (mdat)','ទិន្នន័យមេឌៀ (mdat)'],['movie index (moov)','លិបិក្រមវីដេអូ (moov)'],
  ['file header (ftyp)','ក្បាលឯកសារ (ftyp)'],['box','ប្រអប់ទិន្នន័យ'],
  ['WebM or MKV','WebM ឬ MKV'],['an image','រូបភាព'],
  ['an MPEG transport stream','ទិន្នន័យផ្សាយ MPEG'],['an ID3-tagged file','ឯកសារដែលមានស្លាក ID3']
]);
const area=name=>areas.get(name)||name;

export function khmer(text) {
  if(!text || /[\u1780-\u17ff]/.test(text)) return text;
  if(messages.has(text)) return messages.get(text);
  const prefix='Verification stopped. ';
  if(text.startsWith(prefix)) return 'ការផ្ទៀងផ្ទាត់បានឈប់។ '+khmer(text.slice(prefix.length));
  // Input repairs can produce multiple notices in a single message.
  if(text.includes('. Only video and audio')) return text.split(/ (?=Only video and audio)/).map(khmer).join(' ');
  let match=text.match(/^This looks like (.+)\. Export an MP4/);
  if(match) return 'ឯកសារនេះហាក់ដូចជា '+area(match[1])+'។ សូមនាំចេញជា MP4 ដែលមានវីដេអូ H.264 និងសំឡេង AAC។ ការប្ដូរឈ្មោះឯកសារមិនប្ដូរទម្រង់របស់វាទេ។';
  match=text.match(/^Expected one (.+) box in this MP4\.$/);
  if(match) return 'ឯកសារ MP4 នេះត្រូវមានប្រអប់ '+match[1]+' តែមួយ។';
  match=text.match(/^Incomplete MP4 header at (.+) byte (\d+)\./);
  if(match) return 'ក្បាលទិន្នន័យ MP4 មិនពេញលេញនៅក្នុង'+area(match[1])+' ត្រង់បៃទី '+match[2]+'។ សូមទាញយកឱ្យចប់ ឬនាំចេញម្ដងទៀត។';
  match=text.match(/^(.+) \[(.+) at byte (\d+), declared (\d+), available (\d+)\]$/);
  if(match) {
    const [,reason,box,offset,declared,available]=match;
    const part=reason.match(/^This MP4 has an unreadable (.+) entry\./);
    const cause=part?'មិនអាចអានទិន្នន័យក្នុង'+area(part[1])+'បានទេ។ សូមនាំចេញជា MP4 ស្តង់ដារ។':khmer(reason);
    return cause+' ['+area(box)+' នៅបៃទី '+offset+' ទំហំដែលបានកំណត់ '+declared+' បៃ មានជាក់ស្ដែង '+available+' បៃ]';
  }
  match=text.match(/^Sample length changed at (\d+)\.$/);
  if(match) return 'ប្រវែងសំណាកទី '+match[1]+' បានផ្លាស់ប្ដូរ។';
  match=text.match(/^(Video|Audio) sample (\d+) changed\.$/);
  if(match) return 'សំណាក'+(match[1]==='Video'?'វីដេអូ':'សំឡេង')+'ទី '+match[2]+' បានផ្លាស់ប្ដូរ។';
  return 'មិនអាចរៀបចំវីដេអូនេះបានទេ។ សូមពិនិត្យឯកសារ MP4 ហើយព្យាយាមម្ដងទៀត។';
}

export function mediaLabel(value) {
  if(value==='None') return 'គ្មាន';
  return value.replace('Unknown','មិនស្គាល់').replace('mono','មួយឆានែល')
    .replace('stereo','ពីរឆានែល').replace(' ch',' ឆានែល').replace(' more',' ទៀត');
}

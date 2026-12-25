import {pairCode} from './config.mjs';
if(!process.stdout.isTTY)throw Error('Run interactively in a trusted terminal');
console.log('One-time code (5 minutes):',pairCode());

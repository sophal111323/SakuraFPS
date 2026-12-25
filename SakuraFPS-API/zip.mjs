import {readFileSync as read} from 'node:fs'; import {crc32,deflateRawSync} from 'node:zlib';
const asset=(base,name)=>read(base+name);
// ZIP32, UTF-8, fixed date, sorted allowlist. Never walk the workspace for release files.
export function zip(base,names) {
  const entries=[],directory=[];
  let offset=0;
  for(const name of names) {
    const data=asset(base,name),compressed=deflateRawSync(data,{level:6}),path=Buffer.from(name);
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(0x800,6);
    local.writeUInt16LE(8,8);
    local.writeUInt16LE(33,12);
    local.writeUInt32LE(crc32(data),14);
    local.writeUInt32LE(compressed.length,18);
    local.writeUInt32LE(data.length,22);
    local.writeUInt16LE(path.length,26);
    const central=Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20,4);
    local.copy(central,6,4);
    central.writeUInt32LE(offset,42);
    entries.push(local,path,compressed);
    directory.push(central,path);
    offset+=local.length+path.length+compressed.length;
  }
  const end=Buffer.alloc(22),index=Buffer.concat(directory);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(names.length,8);
  end.writeUInt16LE(names.length,10);
  end.writeUInt32LE(index.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...entries,index,end]);
}

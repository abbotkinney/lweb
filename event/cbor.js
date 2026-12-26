// Strict deterministic CBOR subset for L-Web Event v1.
const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });
function head(major,n){if(!Number.isSafeInteger(n)||n<0)throw new RangeError('CBOR integer/length out of range');if(n<24)return Uint8Array.of((major<<5)|n);if(n<=255)return Uint8Array.of((major<<5)|24,n);if(n<=65535)return Uint8Array.of((major<<5)|25,n>>8,n&255);if(n<=0xffffffff)return Uint8Array.of((major<<5)|26,n>>>24,n>>>16&255,n>>>8&255,n&255);const b=new Uint8Array(9);b[0]=(major<<5)|27;new DataView(b.buffer).setBigUint64(1,BigInt(n),false);return b;}
function concat(parts){const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
function cmp(a,b){if(a.length!==b.length)return a.length-b.length;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
export function encodeCanonical(v){
 if(typeof v==='number'){if(!Number.isSafeInteger(v)||v<0)throw new TypeError('Only unsigned safe integers are supported');return head(0,v);}
 if(typeof v==='string'){const b=te.encode(v);return concat([head(3,b.length),b]);}
 if(v instanceof Uint8Array)return concat([head(2,v.length),v]);
 if(Array.isArray(v))return concat([head(4,v.length),...v.map(encodeCanonical)]);
 if(v&&typeof v==='object'&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)){
  const es=Object.entries(v).map(([k,x])=>[encodeCanonical(Number.isSafeInteger(Number(k))&&String(Number(k))===k?Number(k):k),encodeCanonical(x)]);es.sort((a,b)=>cmp(a[0],b[0]));
  for(let i=1;i<es.length;i++)if(cmp(es[i-1][0],es[i][0])===0)throw new TypeError('Duplicate CBOR map key');
  return concat([head(5,es.length),...es.flat()]);
 } throw new TypeError('Unsupported CBOR value');
}
export function decodeStrict(bytes){
 if(!(bytes instanceof Uint8Array))throw new TypeError('CBOR input must be Uint8Array');let p=0;
 function read(n){if(p+n>bytes.length)throw new Error('Truncated CBOR');const v=bytes.slice(p,p+n);p+=n;return v;}
 function uint(ai){if(ai<24)return ai;if(ai===24){const n=read(1)[0];if(n<24)throw new Error('Non-minimal CBOR integer');return n;}if(ai===25){const b=read(2),n=b[0]*256+b[1];if(n<=255)throw new Error('Non-minimal CBOR integer');return n;}if(ai===26){const b=read(4),n=b[0]*0x1000000+b[1]*0x10000+b[2]*256+b[3];if(n<=65535)throw new Error('Non-minimal CBOR integer');return n;}if(ai===27){const b=read(8),n=new DataView(b.buffer,b.byteOffset,8).getBigUint64(0,false);if(n<=0xffffffffn||n>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('Non-minimal or unsafe CBOR integer');return Number(n);}throw new Error('Indefinite/reserved CBOR length is forbidden');}
 function item(d=0){if(d>32)throw new Error('CBOR nesting limit exceeded');const x=read(1)[0],m=x>>5,a=x&31;if(m===0)return uint(a);if(m===2||m===3){const n=uint(a);if(n>16*1024*1024)throw new Error('CBOR item too large');const b=read(n);return m===2?b:td.decode(b);}if(m===4){const n=uint(a);if(n>100000)throw new Error('CBOR array too large');return Array.from({length:n},()=>item(d+1));}if(m===5){const n=uint(a);if(n>100000)throw new Error('CBOR map too large');const o=Object.create(null);let prev=null;for(let i=0;i<n;i++){const s=p,k=item(d+1),enc=bytes.slice(s,p);if(prev&&cmp(prev,enc)>=0)throw new Error('Duplicate or non-canonical CBOR map key');prev=enc;if(typeof k!=='number'&&typeof k!=='string')throw new Error('Unsupported map key type');const prop=String(k);if(Object.hasOwn(o,prop))throw new Error('Duplicate CBOR map key');o[prop]=item(d+1);}return o;}throw new Error('Unsupported CBOR major type');}
 const v=item();if(p!==bytes.length)throw new Error('Trailing bytes after CBOR item');if(cmp(encodeCanonical(v),bytes)!==0)throw new Error('Non-canonical CBOR');return v;
}

import {createHash,createPrivateKey,createPublicKey,sign as cryptoSign,verify as cryptoVerify} from 'node:crypto';
import {encodeCanonical,decodeStrict} from './cbor.js';
const BODY_DOMAIN=Buffer.from('L-WEB-EVENT-BODY-V1\\0','ascii'),ID_DOMAIN=Buffer.from('L-WEB-EVENT-ID-V1\\0','ascii');
const PRIV=Buffer.from('302e020100300506032b657004220420','hex'),PUB=Buffer.from('302a300506032b6570032100','hex');
const isBytes=(v,n)=>v instanceof Uint8Array&&v.length===n;
export function encodeEventBody(b){
 if(!b||b.version!==1||typeof b.event_type!=='string'||!/^[a-z][a-z0-9_.-]{0,95}$/.test(b.event_type))throw new TypeError('Invalid event version or event_type');
 if(!isBytes(b.writer_id,32))throw new TypeError('writer_id must be exactly 32 bytes');
 if(!Number.isSafeInteger(b.sequence)||b.sequence<1)throw new TypeError('sequence must be a positive safe integer');
 if(typeof b.payload_schema!=='string'||!/^[a-z][a-z0-9_.-]{0,127}\\/[1-9][0-9]*$/.test(b.payload_schema))throw new TypeError('Invalid payload_schema');
 if(!(b.payload instanceof Uint8Array)||b.payload.length>16*1024*1024)throw new TypeError('payload must be bytes no larger than 16 MiB');
 if(!Number.isSafeInteger(b.created_at_ms)||b.created_at_ms<0)throw new TypeError('created_at_ms must be a non-negative safe integer');
 return encodeCanonical({0:1,1:b.event_type,2:b.writer_id,3:b.sequence,4:b.payload_schema,5:b.payload,6:b.created_at_ms});
}
export function decodeEventBody(bytes){const v=decodeStrict(bytes);if(Object.keys(v).sort().join(',')!=='0,1,2,3,4,5,6'||v['0']!==1)throw new Error('Unsupported or malformed event body version');const b={version:v['0'],event_type:v['1'],writer_id:v['2'],sequence:v['3'],payload_schema:v['4'],payload:v['5'],created_at_ms:v['6']};if(!Buffer.from(encodeEventBody(b)).equals(Buffer.from(bytes)))throw new Error('Event body is not canonical');return b;}
export function eventId(bodyBytes){return createHash('blake2b512').update(ID_DOMAIN).update(bodyBytes).digest();}
export function publicKeyFromSeed(seed){if(!isBytes(seed,32))throw new TypeError('Ed25519 seed must be 32 bytes');const k=createPrivateKey({key:Buffer.concat([PRIV,Buffer.from(seed)]),format:'der',type:'pkcs8'});return new Uint8Array(createPublicKey(k).export({format:'der',type:'spki'}).subarray(-32));}
export function signEvent(body,seed){const bodyBytes=encodeEventBody(body),priv=createPrivateKey({key:Buffer.concat([PRIV,Buffer.from(seed)]),format:'der',type:'pkcs8'}),key=publicKeyFromSeed(seed),signature=cryptoSign(null,Buffer.concat([BODY_DOMAIN,Buffer.from(bodyBytes)]),priv);return {bodyBytes,envelope:encodeCanonical({0:bodyBytes,1:{0:key,1:new Uint8Array(signature)}}),eventId:eventId(bodyBytes),signingKeyId:key,signature:new Uint8Array(signature)};}
export function verifyEvent(envelopeBytes,resolveAuthorizedKey){
 if(typeof resolveAuthorizedKey!=='function')throw new TypeError('resolveAuthorizedKey(writerId, signingKeyId) is required');
 const e=decodeStrict(envelopeBytes);if(Object.keys(e).sort().join(',')!=='0,1')throw new Error('Malformed event envelope');
 const bb=e['0'],a=e['1'];if(!(bb instanceof Uint8Array)||!a||Object.keys(a).sort().join(',')!=='0,1')throw new Error('Malformed event authentication');
 const body=decodeEventBody(bb),kid=a['0'],sig=a['1'];if(!isBytes(kid,32)||!isBytes(sig,64))throw new Error('Invalid Ed25519 authentication field lengths');
 const authorized=resolveAuthorizedKey(body.writer_id,kid);if(!authorized||!Buffer.from(authorized).equals(Buffer.from(kid)))throw new Error('Signing key is not authorized for this writer');
 const pub=createPublicKey({key:Buffer.concat([PUB,Buffer.from(kid)]),format:'der',type:'spki'});if(!cryptoVerify(null,Buffer.concat([BODY_DOMAIN,Buffer.from(bb)]),pub,Buffer.from(sig)))throw new Error('Event signature verification failed');
 return {body,bodyBytes:bb,eventId:eventId(bb),signingKeyId:kid,signature:sig};
}
export function assessSequence(existing,candidate){
 const same=existing.filter(e=>Buffer.from(e.body.writer_id).equals(Buffer.from(candidate.body.writer_id))&&e.body.sequence===candidate.body.sequence);
 if(same.some(e=>Buffer.from(e.eventId).equals(Buffer.from(candidate.eventId))))return {status:'duplicate'};
 if(same.length)return {status:'equivocation',evidence:[...same,candidate]};
 const prior=existing.filter(e=>Buffer.from(e.body.writer_id).equals(Buffer.from(candidate.body.writer_id))).reduce((m,e)=>Math.max(m,e.body.sequence),0);
 if(candidate.body.sequence>prior+1)return {status:'gap',expected:prior+1,received:candidate.body.sequence};
 if(candidate.body.sequence<=prior)return {status:'stale',highest:prior};
 return {status:'next',expected:prior+1};
}

"""Independent Python implementation of L-Web Event v1."""
import hashlib,re
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey,Ed25519PublicKey
from cryptography.hazmat.primitives import serialization
BODY_DOMAIN=b'L-WEB-EVENT-BODY-V1\\0'; ID_DOMAIN=b'L-WEB-EVENT-ID-V1\\0'
def _head(m,n):
 if not isinstance(n,int) or isinstance(n,bool) or n<0 or n>0xffffffffffffffff: raise ValueError('CBOR integer/length out of range')
 if n<24:return bytes([(m<<5)|n])
 if n<=255:return bytes([(m<<5)|24,n])
 if n<=65535:return bytes([(m<<5)|25])+n.to_bytes(2,'big')
 if n<=0xffffffff:return bytes([(m<<5)|26])+n.to_bytes(4,'big')
 return bytes([(m<<5)|27])+n.to_bytes(8,'big')
def encode_canonical(v):
 if isinstance(v,bool) or v is None:raise TypeError('Unsupported CBOR value')
 if isinstance(v,int):return _head(0,v)
 if isinstance(v,bytes):return _head(2,len(v))+v
 if isinstance(v,str):
  b=v.encode('utf-8');return _head(3,len(b))+b
 if isinstance(v,(list,tuple)):return _head(4,len(v))+b''.join(encode_canonical(x) for x in v)
 if isinstance(v,dict):
  pairs=[(encode_canonical(k),encode_canonical(x)) for k,x in v.items()];pairs.sort(key=lambda p:(len(p[0]),p[0]))
  if any(pairs[i-1][0]==pairs[i][0] for i in range(1,len(pairs))):raise ValueError('Duplicate CBOR map key')
  return _head(5,len(pairs))+b''.join(k+x for k,x in pairs)
 raise TypeError('Unsupported CBOR value')
class _Decoder:
 def __init__(self,b):self.b,self.p=b,0
 def read(self,n):
  if self.p+n>len(self.b):raise ValueError('Truncated CBOR')
  x=self.b[self.p:self.p+n];self.p+=n;return x
 def uint(self,a):
  if a<24:return a
  sizes={24:1,25:2,26:4,27:8}
  if a not in sizes:raise ValueError('Indefinite/reserved CBOR length is forbidden')
  n=int.from_bytes(self.read(sizes[a]),'big');minimum={24:24,25:256,26:65536,27:4294967296}[a]
  if n<minimum or n>9007199254740991:raise ValueError('Non-minimal or unsafe CBOR integer')
  return n
 def item(self,d=0):
  if d>32:raise ValueError('CBOR nesting limit exceeded')
  x=self.read(1)[0];m,a=x>>5,x&31
  if m==0:return self.uint(a)
  if m in (2,3):
   n=self.uint(a)
   if n>16*1024*1024:raise ValueError('CBOR item too large')
   b=self.read(n);return b if m==2 else b.decode('utf-8','strict')
  if m==4:
   n=self.uint(a)
   if n>100000:raise ValueError('CBOR array too large')
   return [self.item(d+1) for _ in range(n)]
  if m==5:
   n=self.uint(a)
   if n>100000:raise ValueError('CBOR map too large')
   out={};prev=None
   for _ in range(n):
    start=self.p;k=self.item(d+1);enc=self.b[start:self.p];order=(len(enc),enc)
    if prev is not None and order<=prev:raise ValueError('Duplicate or non-canonical CBOR map key')
    prev=order
    if not isinstance(k,(int,str)) or isinstance(k,bool):raise ValueError('Unsupported map key type')
    if k in out:raise ValueError('Duplicate CBOR map key')
    out[k]=self.item(d+1)
   return out
  raise ValueError('Unsupported CBOR major type')
def decode_strict(data):
 if not isinstance(data,bytes):raise TypeError('CBOR input must be bytes')
 d=_Decoder(data);v=d.item()
 if d.p!=len(data):raise ValueError('Trailing bytes after CBOR item')
 if encode_canonical(v)!=data:raise ValueError('Non-canonical CBOR')
 return v
def encode_event_body(b):
 if not isinstance(b,dict) or b.get('version')!=1:raise ValueError('Unsupported event version')
 et=b.get('event_type')
 if not isinstance(et,str) or not re.fullmatch(r'[a-z][a-z0-9_.-]{0,95}',et):raise ValueError('Invalid event_type')
 w=b.get('writer_id')
 if not isinstance(w,bytes) or len(w)!=32:raise ValueError('writer_id must be exactly 32 bytes')
 s=b.get('sequence')
 if not isinstance(s,int) or isinstance(s,bool) or not 1<=s<=9007199254740991:raise ValueError('sequence must be a positive safe integer')
 schema=b.get('payload_schema')
 if not isinstance(schema,str) or not re.fullmatch(r'[a-z][a-z0-9_.-]{0,127}/[1-9][0-9]*',schema):raise ValueError('Invalid payload_schema')
 payload=b.get('payload')
 if not isinstance(payload,bytes) or len(payload)>16*1024*1024:raise ValueError('payload must be bytes no larger than 16 MiB')
 t=b.get('created_at_ms')
 if not isinstance(t,int) or isinstance(t,bool) or not 0<=t<=9007199254740991:raise ValueError('created_at_ms must be a non-negative safe integer')
 return encode_canonical({0:1,1:et,2:w,3:s,4:schema,5:payload,6:t})
def decode_event_body(data):
 v=decode_strict(data)
 if not isinstance(v,dict) or set(v)!=set(range(7)) or v[0]!=1:raise ValueError('Unsupported or malformed event body version')
 b={'version':v[0],'event_type':v[1],'writer_id':v[2],'sequence':v[3],'payload_schema':v[4],'payload':v[5],'created_at_ms':v[6]}
 if encode_event_body(b)!=data:raise ValueError('Event body is not canonical')
 return b
def event_id(body):return hashlib.blake2b(ID_DOMAIN+body,digest_size=64).digest()
def public_key_from_seed(seed):
 if not isinstance(seed,bytes) or len(seed)!=32:raise ValueError('Ed25519 seed must be 32 bytes')
 return Ed25519PrivateKey.from_private_bytes(seed).public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
def sign_event(body,seed):
 bb=encode_event_body(body);key=Ed25519PrivateKey.from_private_bytes(seed);pub=public_key_from_seed(seed);sig=key.sign(BODY_DOMAIN+bb)
 return {'body_bytes':bb,'envelope':encode_canonical({0:bb,1:{0:pub,1:sig}}),'event_id':event_id(bb),'signing_key_id':pub,'signature':sig}
def verify_event(envelope,resolve_authorized_key):
 e=decode_strict(envelope)
 if not isinstance(e,dict) or set(e)!={0,1}:raise ValueError('Malformed event envelope')
 bb,a=e[0],e[1]
 if not isinstance(bb,bytes) or not isinstance(a,dict) or set(a)!={0,1}:raise ValueError('Malformed event authentication')
 body=decode_event_body(bb);kid,sig=a[0],a[1]
 if not isinstance(kid,bytes) or len(kid)!=32 or not isinstance(sig,bytes) or len(sig)!=64:raise ValueError('Invalid Ed25519 authentication field lengths')
 authorized=resolve_authorized_key(body['writer_id'],kid)
 if authorized is None or authorized!=kid:raise ValueError('Signing key is not authorized for this writer')
 try:Ed25519PublicKey.from_public_bytes(kid).verify(sig,BODY_DOMAIN+bb)
 except Exception as exc:raise ValueError('Event signature verification failed') from exc
 return {'body':body,'body_bytes':bb,'event_id':event_id(bb),'signing_key_id':kid,'signature':sig}

import json,pathlib,unittest
from event_v1 import encode_event_body,decode_event_body,sign_event,verify_event
ROOT=pathlib.Path(__file__).parent
V=json.loads((ROOT/'vectors'/'event-v1.json').read_text())
def hx(s):return bytes.fromhex(s)
def body():
 b=V['body'];return {'version':b['version'],'event_type':b['event_type'],'writer_id':hx(b['writer_id_hex']),'sequence':b['sequence'],'payload_schema':b['payload_schema'],'payload':hx(b['payload_hex']),'created_at_ms':b['created_at_ms']}
class EventV1Tests(unittest.TestCase):
 def test_independent_python_encoder_matches_shared_vector(self):
  s=sign_event(body(),hx(V['test_only_private_seed_hex']))
  self.assertEqual(s['body_bytes'].hex(),V['body_cbor_hex']);self.assertEqual(s['signature'].hex(),V['signature_hex']);self.assertEqual(s['event_id'].hex(),V['event_id_blake2b512_hex']);self.assertEqual(s['envelope'].hex(),V['envelope_cbor_hex'])
 def test_python_verifies_shared_javascript_event(self):
  b=body();r=verify_event(hx(V['envelope_cbor_hex']),lambda w,k:k if w==b['writer_id'] and k.hex()==V['signing_key_id_hex'] else None);self.assertEqual(r['body']['sequence'],1)
 def test_tamper_and_wrong_key_binding_fail(self):
  from event_v1 import decode_strict,encode_canonical
  e=decode_strict(hx(V['envelope_cbor_hex']));b=decode_event_body(e[0]);b['payload']=hx('a10002')
  with self.assertRaisesRegex(ValueError,'signature verification failed'):verify_event(encode_canonical({0:encode_event_body(b),1:e[1]}),lambda w,k:k)
  with self.assertRaisesRegex(ValueError,'not authorized'):verify_event(hx(V['envelope_cbor_hex']),lambda w,k:None)
 def test_insertion_order_and_strict_cbor(self):
  from event_v1 import decode_strict,encode_canonical
  b=body();self.assertEqual(encode_event_body(b),encode_event_body(dict(reversed(list(b.items())))))
  for raw in ('1817','a200010002','0000'):
   with self.assertRaises(ValueError):decode_strict(bytes.fromhex(raw))
 def test_unknown_version_rejected(self):
  from event_v1 import encode_canonical
  b=body();b['version']=2
  with self.assertRaisesRegex(ValueError,'version'):encode_event_body(b)
  raw=encode_canonical({0:2,1:b['event_type'],2:b['writer_id'],3:1,4:b['payload_schema'],5:b['payload'],6:b['created_at_ms']})
  with self.assertRaisesRegex(ValueError,'version'):decode_event_body(raw)
if __name__=='__main__':unittest.main()

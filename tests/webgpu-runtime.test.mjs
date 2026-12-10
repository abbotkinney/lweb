import test from "node:test";
import assert from "node:assert/strict";
import {LWebGPUContext} from "../webgpu/lweb-gpu-runtime.js";

test("protocol adapters are versioned and registered once",()=>{
 const runtime=new LWebGPUContext();
 const adapter={id:"rp13",version:1,decode:x=>x,validate:x=>x instanceof Uint8Array&&x.length===13?x:false,pack:x=>x};
 assert.equal(runtime.registerProtocolAdapter(adapter),"rp13@1");
 assert.throws(()=>runtime.registerProtocolAdapter(adapter),/already registered/);
});
test("decodeAndPack applies CPU validation before packing",()=>{
 const runtime=new LWebGPUContext();
 runtime.registerProtocolAdapter({id:"test",version:1,decode:x=>x,validate:x=>x.length===13?x:false,pack:x=>x.slice()});
 assert.equal(runtime.decodeAndPack("test@1",new Uint8Array(13)).length,13);
 assert.throws(()=>runtime.decodeAndPack("test@1",new Uint8Array(12)),/rejected/);
});
test("resource report begins in a clean uninitialized state",()=>{
 const runtime=new LWebGPUContext({maxBytes:1024});
 assert.deepEqual(runtime.report(),{state:"uninitialized",features:[],registeredProtocolAdapters:[],resourceCounts:{},allocatedBytes:0,memoryCapBytes:1024});
 assert.equal(runtime.destroyResource("missing"),false);
});

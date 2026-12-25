import test from "node:test";
import assert from "node:assert/strict";
import {LWebGPUContext,estimateTextureBytes} from "../webgpu/lweb-gpu-runtime.js";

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
 assert.deepEqual(runtime.report(),{state:"uninitialized",features:[],adapterInfo:null,isFallbackAdapter:null,registeredProtocolAdapters:[],resourceCounts:{},allocatedBytes:0,memoryCapBytes:1024,protocolFrameLimitBytes:16*1024*1024});
 assert.equal(runtime.destroyResource("missing"),false);
});

test("texture memory estimates follow common WebGPU formats",()=>{
 assert.equal(estimateTextureBytes({width:128,height:128,layers:64,format:"rgba8unorm"}),4194304);
 assert.equal(estimateTextureBytes({width:16,height:8,format:"rgba16float"}),1024);
 assert.equal(estimateTextureBytes({width:16,height:8,format:"custom",bytesPerPixel:3}),384);
 assert.throws(()=>estimateTextureBytes({width:16,height:8,format:"unknown"}),/explicit bytesPerPixel/);
});


test("runtime rejects invalid budgets instead of accepting unusable limits",()=>{
 assert.throws(()=>new LWebGPUContext({maxBytes:0}),/maxBytes/);
 assert.throws(()=>new LWebGPUContext({maxBytes:Number.MAX_SAFE_INTEGER+1}),/maxBytes/);
 assert.throws(()=>new LWebGPUContext({maxProtocolFrameBytes:-1}),/maxProtocolFrameBytes/);
 assert.throws(()=>new LWebGPUContext({onStatus:null}),/onStatus/);
});

test("protocol packing returns an owned copy and enforces frame bounds",()=>{
 const runtime=new LWebGPUContext({maxProtocolFrameBytes:13});
 runtime.registerProtocolAdapter({id:"copy",version:1,decode:x=>x,validate:x=>x,pack:x=>x});
 const source=new Uint8Array(13);
 const packed=runtime.decodeAndPack("copy@1",source);
 source[0]=99;
 assert.equal(packed[0],0);
 assert.throws(()=>runtime.decodeAndPack("copy@1",new Uint8Array(14)),/size limit/);
 const tooLarge=new LWebGPUContext({maxProtocolFrameBytes:12});
 tooLarge.registerProtocolAdapter({id:"oversize",version:1,decode:x=>x,validate:x=>x,pack:x=>new Uint8Array(13)});
 assert.throws(()=>tooLarge.decodeAndPack("oversize@1",new Uint8Array(1)),/size limit/);
});

test("texture byte estimates reject unsafe integer dimensions and overflow",()=>{
 assert.throws(()=>estimateTextureBytes({width:Number.MAX_SAFE_INTEGER,height:2}),/safe integer/);
 assert.throws(()=>estimateTextureBytes({width:1.5,height:2}),/dimensions/);
 assert.throws(()=>estimateTextureBytes({width:1,height:2,layers:0}),/dimensions/);
});

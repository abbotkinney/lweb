import { LWebGPUContext } from "./lweb-gpu-runtime.js";

const status=document.querySelector("#status"),report=document.querySelector("#report"),canvas=document.querySelector("#surface"),fallback=document.querySelector("#fallback");
function showFallback(message){
 canvas.hidden=true;fallback.hidden=false;
 const context=fallback.getContext("2d");
 if(context){context.fillStyle="#0b121b";context.fillRect(0,0,900,260);context.fillStyle="#75d6c2";context.fillRect(28,128,844,2);}
 status.textContent=message;
}
const runtime=new LWebGPUContext({onStatus:s=>status.textContent=s});
async function start(){
 const ready=await runtime.init();
 if(!ready){showFallback("CPU-only fallback active. "+status.textContent);report.textContent=JSON.stringify(runtime.report(),null,2);return;}
 const context=canvas.getContext("webgpu");
 if(!context)throw new Error("Browser did not provide a WebGPU canvas context");
 const format=navigator.gpu.getPreferredCanvasFormat();
 context.configure({device:runtime.device,format,alphaMode:"opaque"});
 const code=[
 "@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4<f32>{let p=array<vec2<f32>,3>(vec2(-1.0,-1.0),vec2(3.0,-1.0),vec2(-1.0,3.0));return vec4(p[i],0,1);}",
 "@fragment fn fs(@builtin(position) p:vec4<f32>)->@location(0) vec4<f32>{let t=p.x/900.0;return vec4(0.035+0.07*t,0.10+0.22*t,0.16+0.18*t,1.0);}"
 ].join("\n");
 const module=runtime.createShaderModule({id:"lweb-shell-gradient-wgsl",code});
 const compilation=await module.getCompilationInfo(),errors=compilation.messages.filter(m=>m.type==="error");
 if(errors.length)throw new Error(errors.map(e=>e.message).join("; "));
 const pipeline=await runtime.createRenderPipelineAsync({id:"lweb-shell-gradient-pipeline",layout:"auto",vertex:{module,entryPoint:"vs"},fragment:{module,entryPoint:"fs",targets:[{format}]},primitive:{topology:"triangle-list"}});
 const encoder=runtime.createCommandEncoder(),pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store",clearValue:{r:.04,g:.08,b:.12,a:1}}]});pass.setPipeline(pipeline);pass.draw(3);pass.end();await runtime.submitAndCheck(encoder);
 report.textContent=JSON.stringify(runtime.report(),null,2);
 status.textContent="WebGPU draw submitted successfully (static rendering probe only; no L-Web workload is accelerated yet).";
}
start().catch(e=>{
 const failureReport=runtime.report();
 runtime.destroy();
 report.textContent=JSON.stringify(failureReport,null,2);
 showFallback("WebGPU render probe failed; CPU fallback active. "+(e?.message||String(e)));
});

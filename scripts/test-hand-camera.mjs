// Lightweight integration test of the actual camera hook with mocked browser
// APIs: no webcam, private photos, or external network requests are needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import ts from 'typescript'
const require = createRequire(import.meta.url)
const compile = (path) => ts.transpileModule(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('import.meta.env.BASE_URL', '"/grand-luxury-christmas-tree/"'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const moduleCode = compile('src/gestures/useHandCamera.ts')
const load = (path) => { const m = { exports: {} }; vm.runInNewContext(compile(path), { module: m, exports: m.exports, require, Math, Number }); return m.exports }
const recognizer = load('src/gestures/recognizer.ts')
const policy = load('src/gestures/cameraPolicy.ts')
assert.equal(policy.preferredHandDelegate('iPhone','iPhone',5), 'CPU')
assert.equal(policy.preferredHandDelegate('Safari','MacIntel',5), 'CPU')
assert.equal(policy.preferredHandDelegate('Chrome','Win32',0), 'GPU')

const wrist = { x: .5, y: .8 }
const palm = [wrist, {x:.43,y:.75},{x:.37,y:.66},{x:.31,y:.57},{x:.25,y:.52}, ...[.38,.46,.54,.62].flatMap(x=>[{x,y:.64},{x,y:.48},{x,y:.36},{x,y:.19}])]
const portrait = palm.map(({x,y})=>({x: (x-.5)*2+.5,y}))
const engine = new recognizer.HandGestureEngine()
assert.equal(engine.update(portrait, 0, false, .5).pose, 'PALM')
assert.equal(engine.update(portrait, 500, false, .5).action, 'SCATTER')
assert.equal(engine.update(portrait, 1000, false, .5).action, null)

function harness({ mobile=false, errors={}, noHand=false, frameLimit=Infinity } = {}) {
  let now=0, nextId=1, status='', tracksStopped=0, modelClosed=0, detectCount=0
  const rafs=new Map(), timers=new Map(), delegates=[], actions=[], requests=[]
  const runtime={ cameraOn:false,cameraBusy:false,cameraError:false,phase:'play',mode:'TREE',photoEditing:false }
  const track={ stop(){tracksStopped++}, addEventListener(){} }
  const stream={getTracks:()=>[track],getVideoTracks:()=>[track]}
  const video={ readyState:2,videoWidth:640,videoHeight:480,currentTime:0,paused:false,srcObject:null,play:async()=>{},setAttribute(){} }
  const deps={
    'react': {useCallback:f=>f,useEffect:f=>{f()},useRef:v=>({current:v}),useState:v=>[v,s=>{status=s}]},
    '../session/store':{ runtime,setCamera:p=>{for(const [k,v] of Object.entries(p)) runtime['camera'+k[0].toUpperCase()+k.slice(1)]=v} },
    './recognizer':recognizer,'./cameraPolicy':policy,'./play':{gestureFeedback(){},gesturePointer:{}},'./actions':{performHandAction:a=>actions.push(a)},
    '@mediapipe/tasks-vision':{FilesetResolver:{forVisionTasks:async p=>{requests.push(p);return {}}},HandLandmarker:{createFromOptions:async(_,o)=>{
      const delegate=o.baseOptions.delegate;delegates.push(delegate);return {close(){modelClosed++},detectForVideo(){detectCount++;if(errors[delegate]>0){errors[delegate]--;throw new Error('test frame error')}return {landmarks:noHand?[]:[palm]}}}
    }}}
  }
  const m={exports:{}}
  const requestAnimationFrame=f=>{const id=nextId++;rafs.set(id,f);return id}
  const cancelAnimationFrame=id=>rafs.delete(id)
  const fakeWindow={setTimeout:(f,delay)=>{const id=nextId++;timers.set(id,{f,at:now+delay});return id},clearTimeout:id=>timers.delete(id)}
  vm.runInNewContext(moduleCode,{module:m,exports:m.exports,require:id=>{if(!deps[id])throw Error('unexpected '+id);return deps[id]}, navigator:{userAgent:mobile?'iPhone':'Chrome',platform:mobile?'iPhone':'Win32',maxTouchPoints:mobile?5:0,mediaDevices:{getUserMedia:async()=>stream}},document:{hidden:false},window:fakeWindow,performance:{now:()=>now},requestAnimationFrame,cancelAnimationFrame,fetch:async u=>{requests.push(u);return {ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer}},Uint8Array,AbortController,DOMException,console:{warn(){}}})
  const hook=m.exports.useHandCamera({current:video})
  const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()}
  let frame=0
  return {hook, runtime, delegates, actions, requests, video, status:()=>status, tracksStopped:()=>tracksStopped, modelClosed:()=>modelClosed,detectCount:()=>detectCount,
    advance:async(ms=100)=>{ now+=ms;frame++; if(frame<=frameLimit) video.currentTime+=ms/1000; for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.f()} const frames=[...rafs];rafs.clear();for(const [,f] of frames) f(now); await flush() }}
}

const mobile=harness({mobile:true})
await mobile.hook.start()
assert.deepEqual(mobile.delegates,['CPU'])
assert.deepEqual(mobile.requests,['/grand-luxury-christmas-tree/mediapipe/wasm','/grand-luxury-christmas-tree/mediapipe/hand_landmarker.task'])
for(let i=0;i<8;i++)await mobile.advance()
assert.equal(mobile.status(),'已识别：张开手掌')
assert.deepEqual(mobile.actions,['SCATTER'])
mobile.hook.stop();assert.equal(mobile.video.srcObject,null);assert.equal(mobile.tracksStopped(),1);assert.equal(mobile.modelClosed(),1)
assert.equal(mobile.runtime.cameraOn,false)

const gpu=harness({errors:{GPU:3}})
await gpu.hook.start()
for(let i=0;i<15;i++)await gpu.advance()
assert.deepEqual(gpu.delegates,['GPU','CPU']);assert.deepEqual(gpu.actions,['SCATTER']);assert.equal(gpu.runtime.cameraBusy,false);assert.equal(gpu.status(),'已识别：张开手掌')
gpu.hook.stop();assert.equal(gpu.tracksStopped(),1);assert.equal(gpu.modelClosed(),2)

const broken=harness({mobile:true,errors:{CPU:3}})
await broken.hook.start();for(let i=0;i<5;i++)await broken.advance()
assert.equal(broken.runtime.cameraError,true);assert.equal(broken.runtime.cameraOn,false);assert.equal(broken.tracksStopped(),1);assert.match(broken.status(),/识别异常/)

const still=harness({mobile:true,frameLimit:2})
await still.hook.start();for(let i=0;i<60;i++)await still.advance()
assert.equal(still.detectCount(),2);assert.match(still.status(),/画面暂停/)
still.hook.stop()
console.log('PASS: mobile CPU, portrait palm, same-origin assets, hold once, runtime GPU→CPU, repeated failure, camera cleanup, stalled/duplicate frames')

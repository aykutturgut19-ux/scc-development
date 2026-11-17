import * as THREE from 'three';
import { createTradeItHardCaseModel, frameTradeItHardCaseCamera, createTradeItHardCaseLookDevLights } from './model';
const canvas=document.querySelector('canvas')!;
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(800,600,false);renderer.setPixelRatio(1);
const scene=new THREE.Scene();scene.background=new THREE.Color('#183029');
const model=createTradeItHardCaseModel({textureSize:128});
scene.add(model);scene.add(createTradeItHardCaseLookDevLights());scene.add(new THREE.HemisphereLight(0xffffff,0x45504a,2));
const camera=new THREE.PerspectiveCamera(35,800/600,0.01,100);
frameTradeItHardCaseCamera(camera,model,{azimuthDeg:25,elevationDeg:20,margin:1.4});
const box=new THREE.Box3().setFromObject(model);let meshCount=0;
model.traverse(n=>{if(n instanceof THREE.Mesh)meshCount++;});
let frames=0, running=true;
const clock=new THREE.Clock();
function render(){requestAnimationFrame(render);if(running){model.rotation.y+=Math.min(clock.getDelta(),0.05)*0.5;frames++;}else clock.getDelta();renderer.render(scene,camera);}
render();
document.querySelector('#toggle')!.addEventListener('click',()=>{running=!running;document.querySelector('#toggle')!.textContent=running?'Animasyonu durdur':'Animasyonu başlat';});
function pixelStats(){renderer.render(scene,camera);const gl=renderer.getContext();const bytes=new Uint8Array(800*600*4);gl.readPixels(0,0,800,600,gl.RGBA,gl.UNSIGNED_BYTE,bytes);let foreground=0;const r=bytes[0],g=bytes[1],b=bytes[2];for(let i=0;i<bytes.length;i+=4)if(Math.abs(bytes[i]-r)+Math.abs(bytes[i+1]-g)+Math.abs(bytes[i+2]-b)>30)foreground++;return {foreground,total:800*600};}
Object.assign(window,{sccTest:{metrics:()=>({frames,angle:model.rotation.y,running,meshCount,bounds:box.getSize(new THREE.Vector3()).toArray(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,webgl:glVersion(),pixels:pixelStats()})}});
function glVersion(){const gl=renderer.getContext();return String(gl.getParameter(gl.VERSION));}

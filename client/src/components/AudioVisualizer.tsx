import {useEffect,useRef} from 'react';
export default function AudioVisualizer({stream}:{stream:MediaStream|null}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{if(!stream||!canvas.current)return; const ctx=canvas.current.getContext('2d'); if(!ctx)return;
 const audio=new AudioContext(); const source=audio.createMediaStreamSource(stream); const analyser=audio.createAnalyser(); analyser.fftSize=128; source.connect(analyser);
 const data=new Uint8Array(analyser.frequencyBinCount); let frame=0;
 const draw=()=>{frame=requestAnimationFrame(draw); analyser.getByteFrequencyData(data); const c=canvas.current;if(!c)return;ctx.clearRect(0,0,c.width,c.height);
 const w=c.width/data.length; data.forEach((v,i)=>{const h=Math.max(4,v/255*c.height);ctx.fillStyle='#a98be8';ctx.beginPath();ctx.roundRect(i*w,c.height/2-h/2,Math.max(2,w-3),h,4);ctx.fill()})};
 draw(); return()=>{cancelAnimationFrame(frame);source.disconnect();audio.close()};
 },[stream]);
 return <canvas ref={canvas} width="520" height="90" className="waveform" aria-label="Live audio waveform"/>
}

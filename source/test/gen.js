const fs=require('fs');
function wav(path, samples, sr){const n=samples.length,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.max(-1,Math.min(1,samples[i]))*32000|0,44+i*2);fs.writeFileSync(path,b);}
function sing(notes, tonic, sr=44100){ // notes [[cents|null, dur]]
  const out=[]; let ph=0;
  for(const [c,d] of notes){const n=Math.round(d*sr); for(let i=0;i<n;i++){ if(c==null){out.push((Math.random()-.5)*0.002);continue;} const vib=Math.sin(2*Math.PI*5*i/sr)*8; const f=tonic*Math.pow(2,(c+vib)/1200); ph+=2*Math.PI*f/sr; const env=Math.min(1,i/(0.04*sr),(n-i)/(0.04*sr)); out.push(env*(0.4*Math.sin(ph)+0.25*Math.sin(2*ph)+0.15*Math.sin(3*ph)+0.08*Math.sin(4*ph))+(Math.random()-.5)*0.004);} }
  return out;
}
const sr=44100;
// 1) constant qarar tone 147 Hz, 30 s (for live fake mic)
wav('tone147.wav', sing([[0,30]],147), sr);
// 2) Bayati scale sung at 160 Hz, 1.1 s per note, degree2 +12 cents, with silence lead
const up=[0,150,300,500,700,800,1000,1200], dn=[1000,800,700,500,300,150,0];
const sc=[[null,0.6],...up.map(c=>[c===150?162:c,1.1]),[1200,1.1],...dn.map(c=>[c===150?162:c,1.1]),[null,0.5]];
wav('bayati_upload.wav', sing(sc,160), sr);
// 3) free: Saba phrase at 150 Hz
const saba=[[0,1],[150,.5],[300,1.5],[400,1],[300,.5],[150,.5],[300,1],[400,.5],[700,1],[800,.5],[700,.5],[400,.5],[300,1],[150,.5],[0,2],[150,.5],[300,1],[400,1],[300,.5],[150,.5],[0,2]];
wav('saba_free.wav', sing(saba,150), sr);
// 4) range test: glide 100->330 Hz
const g=[]; let ph=0; for(let i=0;i<sr*12;i++){const f=100*Math.pow(3.3,i/(sr*12)); ph+=2*Math.PI*f/sr; g.push(0.4*Math.sin(ph)+0.2*Math.sin(2*ph));} wav('range.wav', g, sr);
console.log('ok');

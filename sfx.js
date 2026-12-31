// Efek suara countdown, disintesis langsung di browser (tanpa file audio).
const SFX=(()=>{
  let ctx,keluaran,nyala=true,volume=.6;
  function pasang(c){
    const k=c.createDynamicsCompressor(); k.threshold.value=-12; k.ratio.value=6; k.connect(c.destination);
    const g=c.createGain(); g.connect(k); return g;
  }
  const amplop=(c,o,t,naik,puncak,lama)=>{const g=c.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(puncak,t+naik); g.gain.exponentialRampToValueAtTime(.0001,t+lama); g.connect(o); return g};
  function nada(c,o,t,f,lama,puncak,tipe="sine",ke){
    const s=c.createOscillator(); s.type=tipe; s.frequency.setValueAtTime(f,t); if(ke) s.frequency.exponentialRampToValueAtTime(ke,t+lama*.6);
    s.connect(amplop(c,o,t,.006,puncak,lama)); s.start(t); s.stop(t+lama+.05);
  }
  // lonceng: beberapa nada parsial yang tidak bulat
  const lonceng=(c,o,t,f,lama,p)=>[[1,1],[2.01,.5],[2.76,.32],[5.4,.12]].forEach(([k,a])=>nada(c,o,t,f*k,lama/Math.sqrt(k),p*a));
  function desir(c,o,t,lama,dari,ke,p){
    const b=c.createBuffer(1,Math.ceil(c.sampleRate*lama),c.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type="bandpass"; f.Q.value=1.1;
    f.frequency.setValueAtTime(dari,t); f.frequency.exponentialRampToValueAtTime(ke,t+lama);
    s.connect(f); f.connect(amplop(c,o,t,lama*.45,p,lama)); s.start(t);
  }
  const bunyi={
    masuk(c,o,t){ desir(c,o,t,1.1,250,3800,.9); nada(c,o,t+.55,70,.7,.6,"sine",42); [293.7,440,587.3,698.5].forEach((f,i)=>lonceng(c,o,t+.68+i*.13,f,1.9,.2)) },
    keluar(c,o,t){ [698.5,587.3,440].forEach((f,i)=>lonceng(c,o,t+i*.12,f,1.1,.18)); desir(c,o,t+.45,1.1,3800,220,.9) },
    detik(c,o,t){ nada(c,o,t,1500,.07,.2,"triangle"); nada(c,o,t,380,.1,.2) },
    hitung(c,o,t,n=3){ nada(c,o,t,130,.6,.9,"sine",44); desir(c,o,t,.22,1800,500,.6); lonceng(c,o,t,{3:440,2:523.3,1:659.3}[n]||440,1,.3) },
    selesai(c,o,t){ nada(c,o,t,98,1.1,.7,"sine",49); [440,554.4,659.3,880].forEach((f,i)=>lonceng(c,o,t+i*.05,f,2.6,.24)); desir(c,o,t,.9,900,6000,.45) }
  };
  return {
    bunyi,pasang,
    atur(on,v){ nyala=on; volume=Math.min(1,Math.max(0,v)) },
    main(nama,n){
      if(!nyala||!volume) return;
      try{
        if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)(); keluaran=pasang(ctx)}
        keluaran.gain.value=volume;
        const jalan=()=>bunyi[nama](ctx,keluaran,ctx.currentTime+.02,n);
        if(ctx.state==="running") return jalan();
        const minta=Date.now(); ctx.resume().then(()=>{if(Date.now()-minta<400) jalan()}).catch(()=>{});   // jangan putar suara yang sudah basi
      }catch(e){}
    }
  };
})();

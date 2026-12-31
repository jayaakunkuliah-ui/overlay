// Penghubung control <-> overlay lewat beberapa jalur MQTT publik sekaligus.
// Isi pesan dienkripsi dengan kode sambungan, nama topik diacak dari kode itu.
const BROKER = window.BROKER_TES || ["wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt","wss://test.mosquitto.org:8081/mqtt"];
function bukaJalur(kode, saatStatus){
  const te=new TextEncoder(), td=new TextDecoder(), pendengar={}, akhir={}, tampung={};
  const hash=async t=>new Uint8Array(await crypto.subtle.digest("SHA-256",te.encode(t)));
  const kunci=hash("kunci:"+kode).then(b=>crypto.subtle.importKey("raw",b,"AES-GCM",false,["encrypt","decrypt"]));
  const topik=async s=>"ovl/"+[...await hash("topik:"+kode+":"+s)].slice(0,16).map(x=>x.toString(16).padStart(2,"0")).join("");
  const klien=BROKER.map(u=>mqtt.connect(u,{reconnectPeriod:5000,connectTimeout:10000,keepalive:30}));
  const jumlah=()=>klien.filter(k=>k.connected).length;
  const terima=async(s,isi,simpanan)=>{
    let o; try{o=JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:isi.slice(0,12)},await kunci,isi.slice(12))))}catch(e){return}
    const teruskan=(o,simpanan)=>{ if(o.id>(akhir[s]||0)){akhir[s]=o.id; pendengar[s](o,simpanan)} };
    if(!simpanan) return teruskan(o,false);
    // pesan simpanan bisa berbeda antar jalur: tunggu sebentar, pakai yang terbaru
    if(tampung[s]){ if(o.id>tampung[s].id) tampung[s]=o; return }
    tampung[s]=o; setTimeout(()=>{const t=tampung[s]; delete tampung[s]; teruskan(t,true)},1200);
  };
  for(const k of klien){
    k.on("error",()=>{}); k.on("close",()=>saatStatus?.(jumlah())); k.on("connect",()=>saatStatus?.(jumlah()));
    k.on("message",(t,isi,p)=>{const s=k.peta?.[t]; if(s) terima(s,new Uint8Array(isi),p.retain)});
  }
  return {
    jumlah,
    async dengar(s,fn){ pendengar[s]=fn; const t=await topik(s); for(const k of klien){(k.peta??={})[t]=s; k.subscribe(t,{qos:1},()=>{})} },
    // hasil: true kalau minimal satu jalur menerima
    async kirim(s,o,simpan){
      const iv=crypto.getRandomValues(new Uint8Array(12)), c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await kunci,te.encode(JSON.stringify(o))));
      const b=new Uint8Array(12+c.length); b.set(iv); b.set(c,12); const t=await topik(s);
      return Promise.race([Promise.any(klien.map(k=>new Promise((ya,tidak)=>k.publish(t,mqtt.Buffer?mqtt.Buffer.from(b):b,{qos:1,retain:!!simpan},e=>e?tidak(e):ya(true))))).catch(()=>false),
        new Promise(r=>setTimeout(()=>r(false),9000))]);
    },
    tutup(){ klien.forEach(k=>k.end(true)) }
  };
}

const {spawn}=require('node:child_process');
const path=require('node:path');
const base='http://127.0.0.1:'+(process.env.LORECARD_PORT||4789);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function running(){
 try {const r=await fetch(base+'/api/status',{signal:AbortSignal.timeout(4500)});const s=await r.json();return typeof s.ready==='boolean' && typeof s.model==='string';}catch{return false;}
}
async function start(){
 try{await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(1500)});}
 catch{
  const ollama=process.env.LOCALAPPDATA?path.join(process.env.LOCALAPPDATA,'Programs','Ollama','ollama.exe'):'ollama';
  const child=spawn(ollama,['serve'],{stdio:'ignore',windowsHide:true});child.on('error',()=>console.log('需要 AI 時，請先開啟 Ollama。'));child.unref();
 }
 if(!await running()){
   require('./server.cjs');
   for(let i=0;i<12&&!await running();i++)await delay(250);
   if(!await running())throw Error('無法啟動 Lorecard，請檢查連接埠。');
 }
 console.log('Lorecard 已就緒。保留此視窗以使用本機網站。\n'+base);
 if(process.platform==='win32'){
   const open=spawn('explorer.exe',[base],{windowsHide:true,stdio:'ignore'});open.on('error',()=>console.log('請在瀏覽器開啟上列網址。'));open.unref();
 }
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
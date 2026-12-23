const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const port = Number(process.env.LORECARD_PORT || 4789);
const origin = 'http://127.0.0.1:' + port;
const ollama = 'http://127.0.0.1:11434';
const model = process.env.LORECARD_MODEL || 'qwen3.5:4b';
const keys = ['name','alias','role','world','species','age','identity','background','relations','goal','voice','example','traits','tags','mbti'];
const properties = Object.fromEntries(keys.map(k => [k, {type:'string'}]));
properties.big = {type:'array',items:{type:'integer',minimum:0,maximum:100},minItems:5,maxItems:5};
const schema = {type:'object',properties,required:[...keys,'big'],additionalProperties:false};
const system = '你是繁體中文的角色設計師。按使用者的角色構想填寫一張原創角色卡。角色的選擇、動機、社會關係與口吻要互相呼應。用精簡自然的繁體中文。name 中文角色名，alias 英文代號，role 職業，world 世界觀，species 種族，age 年齡，identity 身分，background 經歷兩三句，relations 具名的關係，goal 目標與內在矛盾，voice 說話習慣，example 一句角色台詞。traits 與 tags 各用頓號隔開的三個短語。mbti 為合法四字母類型。big 是依開放性、嚴謹自律性、外向性、親和性、情緒不穩定性排列的五個 0 至 100 整數。依結構回傳 JSON。';
const staticFiles = new Map(Object.entries({'/':'index.html','/index.html':'index.html','/config.js':'config.js','/app.js':'app.js','/model.js':'model.js','/style.css':'style.css','/assets/surveyor.webp':'assets/surveyor.webp','/assets/mechanic.webp':'assets/mechanic.webp','/assets/radio.webp':'assets/radio.webp','/assets/lorecard.svg':'assets/lorecard.svg'}));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml'};
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
const server = http.createServer(async (req,res) => {
  if (req.headers.host !== '127.0.0.1:' + port && req.headers.host !== 'localhost:' + port) return json(res,403,{error:'請使用本機網址。'});
  const route = req.url.split('?')[0];
  if (req.method === 'GET' && route === '/api/status') {
    try {
      const r = await fetch(ollama+'/api/tags',{signal:AbortSignal.timeout(3000)});
      const data = await r.json();
      return json(res,200,{ready:data.models?.some(m=>m.name===model),model});
    } catch { return json(res,200,{ready:false,model}); }
  }
  if (req.method === 'POST' && route === '/api/generate') {
    if ((req.headers.origin && ![origin,'http://localhost:'+port].includes(req.headers.origin)) || !req.headers['content-type']?.startsWith('application/json')) return json(res,403,{error:'請從 Lorecard 編輯器送出。'});
    const stop = new AbortController();
    res.on('close',()=>stop.abort());
    try {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total>32000) return json(res,413,{error:'構想過長，請縮短後重試。'});
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      let idea;
      try {idea=JSON.parse(raw).idea;} catch {return json(res,400,{error:'角色構想格式錯誤。'});}
      if (typeof idea!=='string' || !idea.trim() || idea.length>4000) return json(res,400,{error:'請輸入 1 至 4000 字的角色構想。'});
      const r=await fetch(ollama+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([stop.signal,AbortSignal.timeout(300000)]),body:JSON.stringify({model,think:false,stream:false,format:schema,options:{temperature:0.72,num_ctx:4096,num_predict:1300},messages:[{role:'system',content:system},{role:'user',content:idea}]})});
      if (!r.ok) throw new Error('model');
      const data=await r.json();
      const draft=JSON.parse(data.message.content);
      if(keys.some(k=>typeof draft[k]!=='string') || !draft.name.trim() || !Array.isArray(draft.big) || draft.big.length!==5) throw new Error('format');
      return json(res,200,{draft});
    } catch {if(!res.destroyed) return json(res,503,{error:'生成未完成。請確認 Ollama 已啟動並已安裝 '+model+'，再試一次。你的構想已保留。'});}
    return;
  }
  if (req.method!=='GET' || !staticFiles.has(route)) return json(res,404,{error:'找不到頁面。'});
  try {
    const file=staticFiles.get(route);
    const bytes=await fs.readFile(path.join(__dirname,file));
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
    res.end(bytes);
  } catch {json(res,404,{error:'找不到檔案。'});}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Lorecard 連接埠已被使用。':e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('Lorecard '+origin));

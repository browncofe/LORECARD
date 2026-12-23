'use strict';
const Lore = (() => {
  const dimensions = [
    ['經驗開放性','沿用熟悉的方法','提出新假設，嘗試陌生路線'],
    ['嚴謹自律性','臨場調整做法','先列步驟，再逐項確認'],
    ['外向性','先觀察，等對方開口','主動攀談，透過交流整理想法'],
    ['親和性','直接質疑不同意的觀點','先理解對方，再協調分歧'],
    ['情緒不穩定性','受壓時保持平穩','察覺風險時容易緊張，反覆確認']
  ];
  const pairs = [
    [['I','內傾','先觀察，再回應'],['E','外傾','主動開啟話題']],
    [['S','實感','從事實與細節切入'],['N','直覺','留意線索背後的可能性']],
    [['T','思考','以因果與證據做選擇'],['F','情感','衡量決定對他人的影響']],
    [['J','判斷','先訂計畫再行動'],['P','感知','為新發現保留彈性']]
  ];
  const fields={name:'角色名稱',alias:'英文代號',role:'職業',identity:'身分',age:'年齡',species:'種族',world:'世界觀',background:'角色背景',relations:'社會關係',goal:'目標與矛盾',traits:'行為特質',voice:'說話方式',example:'台詞範例',tags:'自訂標籤'};
  const art=['surveyor','mechanic','radio'];
  const empty=()=>({...Object.fromEntries(Object.keys(fields).map(k=>[k,''])),mode:'mbti',mbti:'ISFJ',big:[45,65,35,65,50],portrait:'',image:'',id:crypto.randomUUID(),updated:Date.now(),sample:false,isPublic:false,userId:'',authorName:''});
  const examples=[
    {name:'岑霧',alias:'MIST',role:'遺址測繪員',world:'被海霧包圍的舊港區',background:'舊港的地圖上，有一條只有退潮時才出現的街。岑霧每週都回去測量，等一個從未按時歸隊的人。',relations:'與前領航員徐岸共享一本測量日誌。',goal:'想補完失蹤隊友的最後一條路線，卻遲遲不肯交出原圖。',voice:'句子短，習慣用方位和距離描述感受。',example:'往東三步。你聽，橋底還有回聲。',traits:'先觀察再行動、記得每一處地標',tags:'冷靜、觀察敏銳、舊港',mbti:'INTJ',big:[82,88,23,42,38],portrait:'surveyor',age:'27',species:'人類',identity:'舊港測繪隊前成員'},
    {name:'洛岐',alias:'ROOK',role:'流動機械師',world:'以貨運軌道連結的內陸城鎮',background:'洛岐把退役貨車改成一間修理鋪。每修好一件東西，他就把主人說過的一句話刻在工作檯底下。',relations:'在老車掌溫妮的車庫寄放零件。',goal:'替故鄉修復停擺的纜車，又擔心回去後無法再次出發。',voice:'常借零件做比喻，說話帶點乾幽默。',example:'先別急著換。壞掉的通常是我們對它的猜測。',traits:'拆解問題、臨場應變',tags:'務實、機械、旅人',mode:'big',mbti:'ISTP',big:[72,44,35,42,24],portrait:'mechanic',age:'34',species:'人類',identity:'自由維修技師'},
    {name:'禾音',alias:'ECHO',role:'荒原通訊員',world:'信號隨風沙漂移的北境',background:'在每晚停電前的九分鐘，禾音會播出一封無人認領的信。某天夜裡，收音機用她自己的聲音回了信。',relations:'與北線值班員交換失聯村落的頻率。',goal:'找出回信的來源，也想保住聽眾唯一安穩的節目。',voice:'語調輕，會停一下，給對方回答的空間。',example:'我還在這個頻率上。慢慢說，我聽得見。',traits:'耐心傾聽、容易共感',tags:'溫和、通訊、守夜人',mbti:'INFP',big:[86,49,28,84,62],portrait:'radio',age:'25',species:'人類',identity:'民間電台夜班主持'}
  ];
  function normalize(input,{transfer=false}={}) {
    if(!input || typeof input!=='object' || typeof input.name!=='string' || !input.name.trim())throw Error('角色資料需要有效的角色名稱。');
    const c=empty();
    for(const key of Object.keys(fields)) if(input[key]!=null) {
      if(typeof input[key]!=='string'||input[key].length>(key==='name'?100:6000))throw Error('「'+fields[key]+'」的格式或長度不正確。');
      c[key]=input[key].trim();
    }
    if(input.mode && !['mbti','big'].includes(input.mode))throw Error('不支援的人格模式。');
    c.mode=input.mode||'mbti';
    if(input.mbti && !/^[EI][SN][TF][JP]$/.test(input.mbti))throw Error('MBTI 格式不正確。');
    c.mbti=input.mbti||c.mbti;
    if(input.big!=null){
      if(!Array.isArray(input.big)||input.big.length!==5||input.big.some(v=>!Number.isInteger(v)||v<0||v>100))throw Error('大五人格需要五個 0 至 100 的整數。');
      c.big=input.big.slice();
    }
    c.portrait=art.includes(input.portrait)?input.portrait:'';
    if(input.image){if(typeof input.image!=='string'||input.image.length>350000||!/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(input.image))throw Error('頭像格式無法讀取。');c.image=input.image;}
    if(!transfer && typeof input.id==='string')c.id=input.id;
    if(!transfer && Number.isFinite(input.updated))c.updated=input.updated;
    c.sample=!transfer && input.sample===true;
    c.isPublic=!transfer && input.isPublic===true;
    if(!transfer && typeof input.userId==='string')c.userId=input.userId;
    if(!transfer && typeof input.authorName==='string')c.authorName=input.authorName;
    return c;
  }
  const record=c=>({format:'lorecard',version:1,character:Object.fromEntries([...Object.keys(fields),'mode','mbti','big','portrait','image'].map(k=>[k,c[k]]))});
  function imported(raw){
    let obj;
    try{obj=JSON.parse(raw.trim().replace(/^\uFEFF/,''));}catch{throw Error('無法讀取 JSON，請使用分享視窗匯出的角色檔。');}
    if(obj.format!=='lorecard'||obj.version!==1)throw Error('請使用 Lorecard 第 1 版角色 JSON。');
    return normalize(obj.character,{transfer:true});
  }
  function prompt(c) {
    const lines=(ks)=>ks.filter(k=>c[k]).map(k=>'- '+fields[k]+'：'+c[k]).join('\n');
    const personality=c.mode==='big'?dimensions.map(([label,low,high],i)=>'- '+label+' '+c.big[i]+'/100：'+(c.big[i]<40?low:c.big[i]>60?high:'依情境在「'+low+'」與「'+high+'」之間調整')).join('\n'):'MBTI '+c.mbti+'\n'+pairs.map((p,i)=>p.find(a=>a[0]===c.mbti[i])).map(a=>'- '+a[1]+'：'+a[2]).join('\n');
    return ['# 角色扮演指令','請以「'+c.name+'」的第一人稱與我交談，從角色已知的事實、動機與當前情境做出選擇。','## 身分與世界\n'+lines(['name','alias','role','identity','age','species','world']),lines(['background','relations','goal'])&&'## 經歷與動機\n'+lines(['background','relations','goal']),'## 人格與反應\n'+personality,lines(['traits','tags','voice','example'])&&'## 行為與語言\n'+lines(['traits','tags','voice','example']),'## 對話方式\n透過措辭與行動呈現人格。台詞範例供參考，請依對話自然變化；遇到背景沒有交代的情況，依角色觀點表達不確定。保留對話者自行決定行動的空間。'].filter(Boolean).join('\n\n');
  }
  const aiDraftKeys=['name','alias','role','world','species','age','identity','background','relations','goal','voice','example','traits','tags','mbti'];
  const aiSystemPrompt='你是繁體中文的角色設計師。按使用者的角色構想填寫一張原創角色卡。角色的選擇、動機、社會關係與口吻要互相呼應。用精簡自然的繁體中文。name 中文角色名，alias 英文代號，role 職業，world 世界觀，species 種族，age 年齡，identity 身分，background 經歷兩三句，relations 具名的關係，goal 目標與內在矛盾，voice 說話習慣，example 一句角色台詞。traits 與 tags 各用頓號隔開的三個短語。mbti 為合法四字母類型（如 INTJ）。big 是依開放性、嚴謹自律性、外向性、親和性、情緒不穩定性排列的五個 0 至 100 整數。依結構回傳 JSON。';
  const geminiSchema={
    type:'OBJECT',
    properties:{
      ...Object.fromEntries(aiDraftKeys.map(k=>[k,{type:'STRING'}])),
      big:{type:'ARRAY',items:{type:'INTEGER'}}
    },
    required:[...aiDraftKeys,'big']
  };
  function coerceDraft(raw){
    if(Array.isArray(raw))raw=raw[0];
    if(raw&&typeof raw==='object'&&(raw.draft||raw.character))raw=raw.draft||raw.character;
    if(!raw||typeof raw!=='object')throw Error('AI 回傳格式無法解析。');
    const out={};
    for(const k of aiDraftKeys){
      const val=raw[k];
      const str=val==null?'':Array.isArray(val)?val.map(v=>String(v??'').trim()).filter(Boolean).join('、'):String(val);
      out[k]=str.trim().slice(0,k==='name'?100:6000);
    }
    if(!out.name)throw Error('AI 未能產生有效的角色名稱，請再試一次。');
    const mbtiMatch=out.mbti.match(/[EI][SN][TF][JP]/i);
    out.mbti=mbtiMatch?mbtiMatch[0].toUpperCase():'ISFJ';
    const arr=Array.isArray(raw.big)?raw.big:[];
    out.big=Array.from({length:5},(_,i)=>{
      const n=Math.round(Number(arr[i]));
      return Number.isFinite(n)?Math.max(0,Math.min(100,n)):50;
    });
    return out;
  }
  function fromRow(row){
    const updated=row.updated_at?Date.parse(row.updated_at):Date.now();
    return normalize({
      ...row,
      isPublic:row.is_public===true,
      userId:row.user_id||'',
      authorName:row.author_name||'',
      updated:Number.isFinite(updated)?updated:Date.now(),
      sample:false
    });
  }
  function toRow(c,userId,authorName){
    const row={id:c.id,user_id:userId,author_name:authorName||'',mode:c.mode,mbti:c.mbti,big:c.big.slice(),portrait:c.portrait||'',image:c.image||'',is_public:Boolean(c.isPublic)};
    for(const k of Object.keys(fields))row[k]=c[k]||'';
    return row;
  }
  function resonance(base,target){
    const bBig=Array.isArray(base?.big)&&base.big.length===5?base.big:[50,50,50,50,50];
    const tBig=Array.isArray(target?.big)&&target.big.length===5?target.big:[50,50,50,50,50];
    const dist=Math.sqrt(bBig.reduce((acc,v,i)=>acc+Math.pow(v-tBig[i],2),0));
    const bigScore=Math.max(0,Math.min(100,Math.round((1-dist/Math.sqrt(50000))*100)));
    const bM=base?.mbti||'ISFJ',tM=target?.mbti||'ISFJ';
    let match=0;
    for(let i=0;i<4;i++)if(bM[i]===tM[i])match++;
    const mbtiScore=match*25;
    const tok=c=>new Set([c?.tags,c?.traits,c?.world].join(',').split(/[,，、\s/]+/).map(s=>s.trim().toLowerCase()).filter(s=>s.length>0));
    const aSet=tok(base),bSet=tok(target);
    const shared=[...aSet].filter(x=>bSet.has(x));
    const unionSize=new Set([...aSet,...bSet]).size;
    const tagScore=unionSize?Math.round((shared.length/unionSize)*100):0;
    const score=unionSize?Math.round(bigScore*0.55+mbtiScore*0.25+tagScore*0.2):Math.round(bigScore*0.68+mbtiScore*0.32);
    return {score,bigScore,mbtiScore,tagScore,sharedTags:shared};
  }
  return {dimensions,pairs,fields,art,empty,normalize,record,imported,prompt,examples,aiDraftKeys,aiSystemPrompt,geminiSchema,coerceDraft,fromRow,toRow,resonance};
})();

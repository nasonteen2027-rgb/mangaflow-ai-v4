const json = (body,status=200)=>new Response(JSON.stringify(body),{
  status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
});
function publicHttps(value){
  let u;try{u=new URL(value)}catch{return false}
  return u.protocol==="https:" && !["localhost","127.0.0.1","::1"].includes(u.hostname);
}
export default async (req)=>{
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  try{
    const key=Netlify.env.get("GEMINI_API_KEY");
    if(!key)return json({error:"ยังไม่พบ GEMINI_API_KEY ใน Netlify Environment variables"},500);
    const {imageUrl,referer}=await req.json();
    if(!publicHttps(imageUrl))return json({error:"URL ภาพไม่ถูกต้อง"},400);
    let ref="https://comix.st/";
    try{const r=new URL(referer);if(r.hostname==="comix.st"||r.hostname==="www.comix.st")ref=r.href}catch{}
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    let imageResponse;
    try{
      imageResponse=await fetch(imageUrl,{headers:{
        "User-Agent":"Mozilla/5.0 (compatible; MangaFlowAI/0.4; personal-reader)",
        "Referer":ref,
        "Accept":"image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
      },signal:controller.signal});
    }finally{clearTimeout(timer)}
    if(!imageResponse.ok)return json({error:`โหลดภาพไม่สำเร็จ (HTTP ${imageResponse.status})`},502);
    const mime=(imageResponse.headers.get("content-type")||"").split(";")[0].toLowerCase();
    if(!["image/jpeg","image/png","image/webp"].includes(mime))return json({error:"ไฟล์ที่ได้ไม่ใช่ภาพ JPG, PNG หรือ WEBP"},415);
    const bytes=new Uint8Array(await imageResponse.arrayBuffer());
    if(bytes.byteLength>6*1024*1024)return json({error:"ภาพใหญ่เกิน 6 MB"},413);
    let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    const imageBase64=btoa(binary);
    const prompt=`อ่านข้อความในภาพมังฮวาทั้งหมด แล้วแปลเป็นภาษาไทยอย่างเป็นธรรมชาติ รักษาน้ำเสียงและลำดับการอ่าน ตอบเป็น JSON object ตาม schema นี้เท่านั้น: {"items":[{"original":"ข้อความต้นฉบับ","thai":"คำแปลไทย","box":[x,y,width,height]}]}. box คือกรอบสี่เหลี่ยมของข้อความในภาพ หน่วยเป็น 0 ถึง 1000 โดย x,y คือมุมซ้ายบน และ width,height คือขนาดกรอบ ให้กรอบครอบบริเวณข้อความหรือบอลลูนที่เกี่ยวข้องโดยประมาณ เรียงตามลำดับอ่าน หากไม่มีข้อความให้ items เป็น []. ห้ามแต่งข้อความที่อ่านไม่ออก`;
    const gemini=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",{
      method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({
        contents:[{parts:[{text:prompt},{inline_data:{mime_type:mime,data:imageBase64}}]}],
        generationConfig:{temperature:0.2,responseMimeType:"application/json"}
      })
    });
    const result=await gemini.json();
    if(!gemini.ok)return json({error:result?.error?.message||"Gemini API error"},502);
    const raw=(result.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("");
    let parsed;try{parsed=JSON.parse(raw)}catch{return json({error:"Gemini ส่งผลลัพธ์ที่อ่านรูปแบบไม่ได้ กรุณาลองใหม่"},502)}
    const items=Array.isArray(parsed.items)?parsed.items.map(x=>({
      original:String(x.original||""),
      thai:String(x.thai||""),
      box:Array.isArray(x.box)&&x.box.length===4?x.box.map(n=>Math.max(0,Math.min(1000,Number(n)||0))):[350,350,300,120]
    })): [];
    return json({items});
  }catch(e){
    return json({error:e.name==="AbortError"?"หมดเวลารอโหลดภาพ":(e.message||"Unexpected error")},500);
  }
};
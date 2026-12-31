const json = (body, status=200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
function decode(s) {
  return s.replace(/&amp;/g,"&").replace(/&#x2F;/gi,"/").replace(/&quot;/g,'"')
    .replace(/\\u0026/g,"&").replace(/\\u003d/g,"=").replace(/\\\//g,"/");
}
function validPublicUrl(value) {
  let u; try { u = new URL(value); } catch { return false; }
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "::1") return false;
  return true;
}
function extractImages(html, base) {
  const found = new Set();
  const attrNames = ["src","data-src","data-original","data-lazy-src","data-url","data-image","data-cfsrc"];
  const tagRe = /<(?:img|source)\b[^>]*>/gi;
  for (const tag of html.match(tagRe) || []) {
    for (const name of attrNames) {
      const re = new RegExp("\\b"+name+"\\s*=\\s*['\\\"]([^'\\\"]+)['\\\"]","i");
      const m = tag.match(re); if (m) add(m[1]);
    }
    const ss = tag.match(/\bsrcset\s*=\s*['"]([^'"]+)['"]/i);
    if (ss) for (const part of ss[1].split(",")) add(part.trim().split(/\s+/)[0]);
  }
  // Common JSON fields used by chapter readers
  const patterns = [
    /"(?:url|src|image|imageUrl|image_url|original|content)"\s*:\s*"([^"]+\.(?:jpe?g|png|webp)(?:\?[^"]*)?)"/gi,
    /https?:\\?\/\\?\/[^"'\\\s<>]+?\.(?:jpe?g|png|webp)(?:\?[^"'\\\s<>]*)?/gi
  ];
  for (const re of patterns) for (const m of html.matchAll(re)) add(m[1] || m[0]);
  function add(raw) {
    if (!raw || /^(data:|blob:|javascript:)/i.test(raw)) return;
    raw = decode(raw.trim());
    try {
      const u = new URL(raw, base);
      if (!validPublicUrl(u.href)) return;
      if (!/\.(jpe?g|png|webp)(?:$|\?)/i.test(u.href)) return;
      if (/logo|avatar|icon|banner|cover|thumb/i.test(u.pathname)) return;
      found.add(u.href);
    } catch {}
  }
  return [...found].slice(0, 60);
}
export default async (req) => {
  if (req.method !== "POST") return json({error:"Method not allowed"},405);
  try {
    const {url} = await req.json();
    let u; try { u = new URL(url); } catch { return json({error:"URL ไม่ถูกต้อง"},400); }
    if (u.protocol !== "https:" || !["comix.st","www.comix.st"].includes(u.hostname.toLowerCase()))
      return json({error:"เวอร์ชันทดสอบนี้อนุญาตเฉพาะลิงก์ HTTPS จาก comix.st"},400);
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),12000);
    let response;
    try {
      response = await fetch(u.href,{headers:{
        "User-Agent":"Mozilla/5.0 (compatible; MangaFlowAI/0.4; personal-reader)",
        "Accept":"text/html,application/xhtml+xml",
        "Accept-Language":"en-US,en;q=0.8"
      },signal:controller.signal,redirect:"follow"});
    } finally { clearTimeout(timer); }
    if (!response.ok) return json({error:`Comix.st ตอบกลับ HTTP ${response.status} ระบบจึงอ่านหน้าตอนไม่ได้`},502);
    const type=response.headers.get("content-type")||"";
    if (!type.includes("text/html")) return json({error:"หน้าที่ได้รับไม่ใช่ HTML ของหน้าตอน"},502);
    const html=await response.text();
    const images=extractImages(html,response.url||u.href);
    if (!images.length) return json({error:"Comix.st ไม่ได้เปิดเผย URL ภาพใน HTML ที่ระบบเข้าถึงได้ อาจต้องใช้ JavaScript หรือมีข้อจำกัดการเข้าถึง"},422);
    return json({images,source:"comix.st"});
  } catch(e) {
    return json({error:e.name==="AbortError"?"หมดเวลารอคำตอบจาก Comix.st":(e.message||"ไม่สามารถอ่านหน้าตอนได้")},502);
  }
};

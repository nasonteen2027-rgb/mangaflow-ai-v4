MangaFlow AI v4 — Comix.st test build

สิ่งที่เวอร์ชันนี้เพิ่ม
- หน้าเว็บรับ URL ของตอน Comix.st
- Netlify Function ชื่อ chapter ดึง HTML ของหน้าตอนและค้นหา URL รูปภาพที่หน้าเว็บเปิดเผย
- Netlify Function ชื่อ translate โหลดภาพและส่งให้ Gemini 2.5 Flash อ่าน/แปล
- แสดงคำแปลพร้อมกรอบทับตำแหน่งข้อความโดยประมาณ

ข้อกำหนด
- ต้องตั้ง Environment Variable ชื่อ GEMINI_API_KEY ใน Netlify
- ต้อง deploy ผ่าน Git integration หรือ Netlify CLI เพื่อให้ Netlify build/deploy Functions
- การลาก ZIP ไป Netlify Drop แบบเว็บ static อาจไม่ deploy Functions จึงไม่เพียงพอ

ติดตั้งผ่าน GitHub + Netlify (ทำครั้งเดียว)
1. สร้าง GitHub repository ใหม่ ตั้งชื่อ mangaflow-ai-v4
2. แตก ZIP นี้ แล้วอัปโหลดไฟล์และโฟลเดอร์ทั้งหมดขึ้น repository โดยให้ netlify.toml อยู่ที่ root
3. ใน Netlify เปิดโปรเจกต์ jocular-haupia-90d539 แล้วเลือก Add new project / Import an existing project
4. เลือก GitHub repository mangaflow-ai-v4
5. Build command: echo MangaFlow AI v4 ready
   Publish directory: public
6. กด Deploy
7. ตรวจ Environment variables ว่ามี GEMINI_API_KEY สำหรับ Production/Live แล้ว จากนั้น Trigger deploy อีกครั้งถ้าเพิ่งเพิ่ม secret

ข้อจำกัดที่ต้องทดสอบกับเว็บไซต์จริง
- ตัวดึงภาพรุ่นนี้เป็น adapter ทดลองสำหรับ HTML ของ comix.st ที่เข้าถึงได้สาธารณะ
- หาก Comix.st โหลดภาพผ่าน JavaScript/API, ต้อง login, หรือปฏิเสธคำขอจาก Netlify ระบบจะแจ้งว่าไม่สามารถดึงภาพได้ และต้องพัฒนา adapter ให้ตรงกับโครงสร้างที่เว็บเปิดเผยโดยไม่หลบเลี่ยงระบบป้องกัน
- การวางข้อความไทยเป็นกรอบทับแบบประมาณ ยังไม่ใช่ inpainting คุณภาพสูง และตำแหน่งที่ AI ประเมินอาจคลาดเคลื่อน
- ยังไม่ใช่ตัวแปลทุกเว็บไซต์; เวอร์ชันนี้จำกัด URL ตอนเป็น comix.st เพื่อทดสอบก่อน

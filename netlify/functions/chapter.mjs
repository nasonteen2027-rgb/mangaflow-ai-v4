
const API = "https://api.mangadex.org";
const MAX_PAGES = 120;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

function getChapterId(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error("ลิงก์ไม่ถูกต้อง");
  }

  if (
    url.protocol !== "https:" ||
    !["mangadex.org", "www.mangadex.org"].includes(
      url.hostname.toLowerCase()
    )
  ) {
    throw new Error(
      "เวอร์ชันนี้รองรับเฉพาะลิงก์ตอนจาก MangaDex"
    );
  }

  const match = url.pathname.match(
    /^\/chapter\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i
  );

  if (!match) {
    throw new Error(
      "ไม่พบรหัสตอนในลิงก์ กรุณาใช้ลิงก์รูปแบบ mangadex.org/chapter/..."
    );
  }

  return match[1];
}

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "MangaFlowAI/1.0"
      },
      signal: controller.signal,
      redirect: "follow"
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("ไม่พบตอนนี้ใน MangaDex");
      }

      if (response.status === 429) {
        throw new Error(
          "MangaDex จำกัดจำนวนคำขอ กรุณารอสักครู่แล้วลองใหม่"
        );
      }

      throw new Error(
        `MangaDex API ตอบกลับ HTTP ${response.status}`
      );
    }

    return await response.json();

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("หมดเวลารอ MangaDex ตอบกลับ");
    }

    throw error;

  } finally {
    clearTimeout(timer);
  }
}

function makeImageUrls(data) {
  const base = new URL(data.baseUrl);

  if (
    base.protocol !== "https:" ||
    base.hostname.toLowerCase() !== "uploads.mangadex.org"
  ) {
    throw new Error(
      "เซิร์ฟเวอร์ภาพไม่ใช่โดเมนที่อนุญาตของ MangaDex"
    );
  }

  const chapter = data.chapter;

  if (
    !chapter ||
    typeof chapter.hash !== "string" ||
    !/^[a-f0-9]+$/i.test(chapter.hash)
  ) {
    throw new Error("ข้อมูลรหัสภาพของตอนนี้ไม่ถูกต้อง");
  }

  const files = Array.isArray(chapter.data)
    ? chapter.data
    : [];

  if (!files.length) {
    throw new Error("MangaDex ไม่พบไฟล์ภาพของตอนนี้");
  }

  return files
    .slice(0, MAX_PAGES)
    .filter(
      name =>
        typeof name === "string" &&
        /^[a-zA-Z0-9._-]+$/.test(name)
    )
    .map(name =>
      `${base.origin}/data/${chapter.hash}/${encodeURIComponent(name)}`
    );
}

export default async function handler(req) {
  if (req.method !== "POST") {
    return json(
      { error: "Method not allowed" },
      405
    );
  }

  try {
    const body = await req.json();
    const chapterId = getChapterId(body.url);

    const result = await fetchJson(
      `${API}/at-home/server/${chapterId}`
    );

    if (
      result.result !== "ok" ||
      !result.baseUrl ||
      !result.chapter
    ) {
      throw new Error(
        result.errors?.[0]?.detail ||
        "MangaDex ไม่สามารถส่งข้อมูลภาพของตอนนี้ได้"
      );
    }

    const images = makeImageUrls(result);

    if (!images.length) {
      throw new Error("ไม่พบภาพที่สามารถแสดงได้");
    }

    return json({
      images,
      source: "mangadex",
      count: images.length
    });

  } catch (error) {
    return json(
      {
        error: error.message ||
          "เกิดข้อผิดพลาดในการดึงภาพ"
      },
      502
    );
  }
}

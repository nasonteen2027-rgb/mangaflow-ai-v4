
function makeImageUrls(data) {
  let base;

  try {
    base = new URL(data.baseUrl);
  } catch {
    throw new Error("ที่อยู่เซิร์ฟเวอร์ภาพไม่ถูกต้อง");
  }

  const host = base.hostname.toLowerCase();

  const allowed =
    base.protocol === "https:" &&
    !base.username &&
    !base.password &&
    (
      host === "uploads.mangadex.org" ||
      host.endsWith(".mangadex.network")
    );

  if (!allowed) {
    throw new Error(
      "เซิร์ฟเวอร์ภาพไม่ใช่โดเมนที่อนุญาตของ MangaDex"
    );
  }

  const chapter = data.chapter;

  if (
    !chapter ||
    typeof chapter.hash !== "string" ||
    !/^[a-f0-9]{32}$/i.test(chapter.hash)
  ) {
    throw new Error("ข้อมูลรหัสภาพของตอนไม่ถูกต้อง");
  }

  const files = Array.isArray(chapter.data)
    ? chapter.data
    : [];

  if (!files.length) {
    throw new Error("ไม่พบไฟล์ภาพของตอนนี้");
  }

  const basePath = base.href.replace(/\/+$/, "");

  return files
    .slice(0, MAX_PAGES)
    .filter(
      name =>
        typeof name === "string" &&
        /^[a-zA-Z0-9._-]+$/.test(name)
    )
    .map(name =>
      `${basePath}/data/${chapter.hash}/${encodeURIComponent(name)}`
    );
}

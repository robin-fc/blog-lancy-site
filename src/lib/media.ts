export type MediaAlignment = "left" | "center" | "right";
export type VideoAttributes = { src: string; mediaId: string; title: string; fileName: string };
export const IMAGE_MAX_BYTES = 1024 * 1024;
export const VIDEO_MAX_BYTES = 30 * 1024 * 1024;
function createMediaId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
export const isMediaId = (value: string) => /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export const mediaWidth = (value: unknown): number => [50, 75, 100].includes(Number(value)) ? Number(value) : 100;
export const mediaAlign = (value: unknown): MediaAlignment => ["left", "center", "right"].includes(String(value)) ? value as MediaAlignment : "center";

export function validateMediaUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return "请使用不含帐号密码的 HTTPS 地址";
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || host.includes(":") || host.endsWith(".local") || host.endsWith(".internal") || /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host)) return "素材地址不能指向本机或私有网络";
    return "";
  } catch { return "请输入完整的 HTTPS 素材地址"; }
}
export function isDirectVideo(src: string): boolean {
  if (validateMediaUrl(src)) return false;
  return /\.(mp4|webm|ogg)$/i.test(new URL(src).pathname);
}
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("文件读取失败，请重新选择"));
    reader.readAsDataURL(blob);
  });
}
export async function prepareImage(file: File): Promise<string> {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("图片须大于 0 且不超过 10 MB");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = String.fromCharCode(...bytes);
  const png = bytes[0] === 137 && ascii.slice(1, 4) === "PNG";
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const gif = /^GIF8[79]a/.test(ascii);
  const webp = ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  if (!png && !jpeg && !gif && !webp) throw new Error("仅支持真实的 PNG、JPEG、GIF、WebP 图片，不接收 SVG 或伪装文件");
  const image = new Image();
  const localUrl = URL.createObjectURL(file);
  image.src = localUrl;
  try {
    await image.decode();
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40000000) throw new Error("图片像素过大，请缩小后再选择");
    const type = png ? "image/png" : jpeg ? "image/jpeg" : gif ? "image/gif" : "image/webp";
    if (file.size <= IMAGE_MAX_BYTES) return blobToDataUrl(new Blob([file], { type }));
    if (gif) throw new Error("为保留动图，GIF 不自动压缩；请选择不超过 1 MB 的文件");
    for (const edge of [1600, 1200, 900]) {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("浏览器无法处理图片，请换用不超过 1 MB 的图片");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const output = canvas.toDataURL(png ? "image/png" : "image/jpeg", .82);
      if (output.length * .75 <= IMAGE_MAX_BYTES) return output;
    }
    throw new Error("压缩后仍超过 1 MB，请缩小图片后重试");
  } catch (error) {
    throw new Error(error instanceof Error && !["EncodingError", "InvalidStateError"].includes(error.name) ? error.message : "图片损坏或无法解码，请重新选择");
  } finally { URL.revokeObjectURL(localUrl); }
}

export type StoredVideo = { id: string; name: string; type: string; blob: Blob };
function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("moko-local-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("videos", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("本机视频存储不可用，请使用视频链接或检查浏览器存储权限"));
    request.onblocked = () => reject(new Error("视频存储被其他页面占用，请关闭其他墨刻页面后重试"));
  });
}
export async function saveLocalVideo(file: File): Promise<StoredVideo> {
  if (!file.size || file.size > VIDEO_MAX_BYTES) throw new Error("本地视频须大于 0 且不超过 30 MB；更大文件请先压缩或直接在公众号后台上传");
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const isMp4 = String.fromCharCode(...header.slice(4, 8)) === "ftyp";
  const isWebm = header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  if (!isMp4 && !isWebm) throw new Error("请选择真实的 MP4 或 WebM 视频文件");
  const item = { id: createMediaId(), name: file.name.slice(0, 200), type: isMp4 ? "video/mp4" : "video/webm", blob: new Blob([file], { type: isMp4 ? "video/mp4" : "video/webm" }) };
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("videos", "readwrite");
      tx.objectStore("videos").put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(new Error("视频未保存：本机存储空间不足或不可用，请换用链接"));
    });
    return item;
  } finally { db.close(); }
}
export async function getLocalVideo(id: string): Promise<StoredVideo | undefined> {
  if (!isMediaId(id)) return undefined;
  const db = await openMediaDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("videos", "readonly").objectStore("videos").get(id);
      request.onsuccess = () => resolve(request.result as StoredVideo | undefined);
      request.onerror = () => reject(new Error("视频读取失败，请重新选择原文件"));
    });
  } finally { db.close(); }
}

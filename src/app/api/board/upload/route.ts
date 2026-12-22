import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

import { extractErrorMessage } from "@/lib/domain/api-errors";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { inspectVideoHeader } from "@/lib/server/video-metadata";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const ALLOWED_VIDEO_TYPES = new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime",
]);
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_DURATION_SECONDS = 30.6;

const EXTENSION_BY_TYPE = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["video/webm", "webm"],
  ["video/mp4", "mp4"],
  ["video/quicktime", "mp4"],
  ["audio/webm", "webm"],
  ["audio/mp4", "m4a"],
  ["audio/ogg", "ogg"],
  ["audio/mpeg", "mp3"],
]);

function normalizeMime(rawType: string): string {
  return rawType.split(";")[0]?.trim().toLowerCase() ?? "";
}

async function hasValidSignature(file: File, mime: string): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...header.slice(start, start + length));
  const startsWith = (...bytes: number[]) =>
    bytes.every((byte, index) => header[index] === byte);

  switch (mime) {
    case "image/jpeg":
      return startsWith(0xff, 0xd8, 0xff);
    case "image/png":
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/gif":
      return ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP";
    case "video/mp4":
    case "video/quicktime":
    case "audio/mp4":
      return ["ftyp", "moov", "mdat", "wide", "free"].includes(ascii(4, 4));
    case "video/webm":
    case "audio/webm":
      return startsWith(0x1a, 0x45, 0xdf, 0xa3);
    case "audio/ogg":
      return ascii(0, 4) === "OggS";
    case "audio/mpeg":
      return ascii(0, 3) === "ID3" || (header[0] === 0xff && (header[1] & 0xe0) === 0xe0);
    default:
      return false;
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Medya yüklemek için lütfen giriş yapın." }, { status: 401 });
    }

    if (profile.account_status === "closed" || profile.account_status === "suspended") {
      return NextResponse.json({ error: "Kısıtlanmış hesaplar medya yükleyemez." }, { status: 403 });
    }

    const rateLimit = await checkRateLimitAsync(`board-upload:${profile.id}`, 30, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık dosya yüklendi. Lütfen biraz bekleyin." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Yüklenecek dosya bulunamadı." }, { status: 400 });
    }

    const mime = normalizeMime(file.type);
    const isImage = ALLOWED_IMAGE_TYPES.has(mime);
    const isVideo = ALLOWED_VIDEO_TYPES.has(mime);
    const isAudio = ALLOWED_AUDIO_TYPES.has(mime);

    if (!isImage && !isVideo && !isAudio) {
      return NextResponse.json(
        { error: "Desteklenen türler: JPG, PNG, WEBP, GIF görsel; WEBM/MP4 kısa video; WEBM/MP3/OGG/M4A ses." },
        { status: 400 },
      );
    }

    if ((isVideo || isAudio) && (profile.role !== "teacher" || !profile.is_verified)) {
      return NextResponse.json(
        { error: "Videolu veya sesli çözüm yalnızca onaylı öğretmenler tarafından yüklenebilir." },
        { status: 403 },
      );
    }

    if (isImage && file.size > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: "Soru görseli en fazla 5 MB olabilir." }, { status: 400 });
    }
    if (isVideo && file.size > MAX_VIDEO_SIZE_BYTES) {
      return NextResponse.json({ error: "Tahta çözüm videosu en fazla 25 MB olabilir." }, { status: 400 });
    }
    if (isAudio && file.size > MAX_AUDIO_SIZE_BYTES) {
      return NextResponse.json({ error: "Sesli anlatım dosyası en fazla 10 MB olabilir." }, { status: 400 });
    }

    if (!(await hasValidSignature(file, mime))) {
      return NextResponse.json({ error: "Dosya içeriği bildirilen medya türüyle eşleşmiyor." }, { status: 400 });
    }

    if (isVideo) {
      const headChunk = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
      let inspection = inspectVideoHeader(headChunk);
      if (inspection.validContainer && inspection.container === "mp4" && inspection.durationSeconds === null && file.size > 65536) {
        const tailChunk = new Uint8Array(await file.slice(Math.max(0, file.size - 65536)).arrayBuffer());
        inspection = inspectVideoHeader(headChunk, tailChunk);
      }
      if (!inspection.validContainer) {
        return NextResponse.json({ error: "Geçerli bir kısa video dosyası değil." }, { status: 400 });
      }
      if (inspection.durationSeconds !== null && inspection.durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
        return NextResponse.json(
          { error: "Tahta çözüm videosu en fazla 30 saniye olabilir." },
          { status: 400 },
        );
      }
    }

    const extension = EXTENSION_BY_TYPE.get(mime) ?? "bin";
    const storageContentType = mime === "video/quicktime" ? "video/mp4" : mime;
    const objectPath = `board-qa/${profile.id}/${randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage.from("social-media").upload(objectPath, file, {
      contentType: storageContentType,
      upsert: false,
    });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message ?? "Medya yüklenemedi." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      data: {
        mediaUrl: `/api/social/media?path=${encodeURIComponent(objectPath)}`,
        mediaType: isVideo ? "video" : isAudio ? "audio" : "image",
        objectPath,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: extractErrorMessage(error, "Medya yüklenemedi.") },
      { status: 400 },
    );
  }
}

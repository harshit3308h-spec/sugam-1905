import { createClient } from "jsr:@supabase/supabase-js@2";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://harshit3308h-spec.github.io",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173",
];

export const MEDIA_BUCKET = "complaint-media";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const TICKET_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export const CATEGORY_SLA_DAYS: Record<string, number> = {
  electricity: 2,
  water: 2,
  roads: 7,
  revenue: 15,
  ration: 7,
  pension: 15,
  health: 3,
  police: 3,
  other: 7,
};

export const CATEGORY_META: Record<
  string,
  { label: string; department: string; hindiDepartment: string }
> = {
  electricity: {
    label: "Electricity & Power Supply (UPCL)",
    department: "Uttarakhand Power Corporation Ltd.",
    hindiDepartment: "उत्तराखंड पावर कॉरपोरेशन लिमिटेड (UPCL)",
  },
  water: {
    label: "Drinking Water & Pipeline (Jal Sansthan)",
    department: "Uttarakhand Jal Sansthan",
    hindiDepartment: "उत्तराखंड जल संस्थान",
  },
  roads: {
    label: "Hill Roads, Landslides & PWD",
    department: "Public Works Department (PWD)",
    hindiDepartment: "लोक निर्माण विभाग (PWD)",
  },
  revenue: {
    label: "Revenue, Bhulekh & Certificates",
    department: "Revenue Department / Apuni Sarkar",
    hindiDepartment: "राजस्व विभाग / अपनी सरकार",
  },
  ration: {
    label: "Ration Card & Food Supply (FCS)",
    department: "Food, Civil Supplies & Consumer Affairs",
    hindiDepartment: "खाद्य, नागरिक आपूर्ति एवं उपभोक्ता मामले विभाग",
  },
  pension: {
    label: "Social Welfare & Pensions (SSP)",
    department: "Social Welfare Department",
    hindiDepartment: "समाज कल्याण विभाग",
  },
  health: {
    label: "Healthcare & Ayushman Card",
    department: "Medical Health & Family Welfare",
    hindiDepartment: "चिकित्सा स्वास्थ्य एवं परिवार कल्याण विभाग",
  },
  police: {
    label: "Public Safety & Police Assistance",
    department: "Uttarakhand Police",
    hindiDepartment: "उत्तराखंड पुलिस",
  },
  other: {
    label: "Other Citizen Help (CM Helpline 1905)",
    department: "CM Helpline 1905 Assistance Desk",
    hindiDepartment: "सीएम हेल्पलाइन 1905 सहायता डेस्क",
  },
};

export const VALID_DISTRICTS = new Set([
  "Almora",
  "Bageshwar",
  "Chamoli",
  "Champawat",
  "Dehradun",
  "Haridwar",
  "Nainital",
  "Pauri Garhwal",
  "Pithoragarh",
  "Rudraprayag",
  "Tehri Garhwal",
  "Udham Singh Nagar",
  "Uttarkashi",
]);

export const DISTRICT_HINDI: Record<string, string> = {
  Almora: "अल्मोड़ा",
  Bageshwar: "बागेश्वर",
  Chamoli: "चमोली",
  Champawat: "चम्पावत",
  Dehradun: "देहरादून",
  Haridwar: "हरिद्वार",
  Nainital: "नैनीताल",
  "Pauri Garhwal": "पौड़ी गढ़वाल",
  Pithoragarh: "पिथौरागढ़",
  Rudraprayag: "रुद्रप्रयाग",
  "Tehri Garhwal": "टिहरी गढ़वाल",
  "Udham Singh Nagar": "ऊधम सिंह नगर",
  Uttarkashi: "उत्तरकाशी",
};

export const VALID_VOICE_LANGS = new Set(["en", "hi", "gar", "kum", "jau"]);
export const VALID_URGENCIES = new Set(["one", "many", "urgent"]);

export const ALLOWED_MEDIA_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
]);

function getAllowedOrigins(): Set<string> {
  const extra = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = getAllowedOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
  extraHeaders: Record<string, string> = {}
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}

export function createAdminClient() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function sanitizeText(raw: unknown, maxLen: number, allowNewlines = false): string {
  const str = String(raw ?? "");
  // Strip null bytes and disallowed ASCII control chars (optionally preserving \n and \r\t).
  const cleaned = allowNewlines
    ? str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : str.replace(/[\u0000-\u001F\u007F]/g, " ");
  return cleaned.trim().slice(0, maxLen);
}

export function sanitizeFilename(raw: unknown, fallback: string): string {
  const str = String(raw ?? "")
    // Strip path separators, ASCII controls, and Unicode bidi override/isolate characters.
    .replace(/[\\/\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  if (!str || str === "." || str === "..") return fallback;
  return str;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export async function hashClientIp(req: Request): Promise<string> {
  const cfIp = req.headers.get("cf-connecting-ip");
  const realIp = req.headers.get("x-real-ip");
  const xff = req.headers.get("x-forwarded-for");
  // Prefer proxy-overwritten headers; if falling back to X-Forwarded-For, take the rightmost hop.
  const xffHops = xff ? xff.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const rawIp = (cfIp || realIp || xffHops[xffHops.length - 1] || "unknown").trim();
  const secret = (Deno.env.get("IP_HASH_SECRET") ?? "").trim();
  const enc = new TextEncoder();
  let digestBuffer: ArrayBuffer;
  if (secret) {
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    digestBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(rawIp));
  } else {
    digestBuffer = await crypto.subtle.digest("SHA-256", enc.encode(`sugam-1905-ip:${rawIp}`));
  }
  return Array.from(new Uint8Array(digestBuffer))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function checkRateLimit(
  supabaseAdmin: ReturnType<typeof createClient>,
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
  const { data, error } = await supabaseAdmin.rpc("consume_rate_limit", {
    p_key: key,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });
  if (error || !Array.isArray(data) || data.length === 0) {
    // Fail open only if RPC unexpectedly errors? Safer to fail closed on write endpoints,
    // signaled via allowed=true false check? Better: fail closed for security.
    return { allowed: false, remaining: 0, retryAfterSec: 60 };
  }
  const row = data[0] as {
    allowed?: boolean;
    remaining?: number;
    retry_after_sec?: number;
  };
  return {
    allowed: Boolean(row.allowed),
    remaining: Number(row.remaining ?? 0),
    retryAfterSec: Number(row.retry_after_sec ?? 0),
  };
}

export function generateTicketId(prefix = ""): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let token = "";
  for (let i = 0; i < bytes.length; i += 1) {
    token += TICKET_ALPHABET[bytes[i] % TICKET_ALPHABET.length];
  }
  const year = new Date().getUTCFullYear();
  return `UK-1905-${year}-${prefix}${token}`;
}

export function maskMobile(raw = "") {
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••••";
  return `+91 ••••• •${digits.slice(-4)}`;
}

export function extFromMime(mimeType = "", fallback = "bin") {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes("webm")) return "webm";
  if (lower.includes("mp4") || lower.includes("m4a")) return "mp4";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("wav")) return "wav";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "jpg";
  if (lower.includes("png")) return "png";
  if (lower.includes("webp")) return "webp";
  if (lower.includes("pdf")) return "pdf";
  return fallback;
}

export function normalizeMime(rawMime = ""): string {
  const base = String(rawMime || "").split(";")[0].trim().toLowerCase();
  if (base === "image/jpg") return "image/jpeg";
  if (base === "audio/x-wav" || base === "audio/wave") return "audio/wav";
  if (base === "audio/m4a" || base === "audio/x-m4a" || base === "video/mp4") return "audio/mp4";
  return base;
}

function startsWithBytes(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

export function matchesMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  switch (mime) {
    case "image/jpeg":
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return (
        startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      );
    case "application/pdf":
      return startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "audio/webm":
      return startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case "audio/ogg":
      return startsWithBytes(bytes, [0x4f, 0x67, 0x67, 0x53]);
    case "audio/wav":
      return (
        startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        startsWithBytes(bytes, [0x57, 0x41, 0x56, 0x45], 8)
      );
    case "audio/mp4": {
      if (!startsWithBytes(bytes, [0x66, 0x74, 0x79, 0x70], 4)) return false;
      const majorBrand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      const allowedBrands = new Set([
        "M4A ",
        "M4B ",
        "M4P ",
        "mp41",
        "mp42",
        "isom",
        "iso2",
        "iso4",
        "iso5",
        "iso6",
        "dash",
        "qt  ",
        "3gp4",
        "3gp5",
        "3gp6",
        "3g2a",
        "F4A ",
        "F4B ",
        "MSNV",
      ]);
      return allowedBrands.has(majorBrand);
    }
    default:
      return false;
  }
}

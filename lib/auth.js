import { createHash, timingSafeEqual } from "node:crypto";

// Every API route is protected by one passcode, set as DESK_PASSCODE in Vercel.
// Returns true when the request may continue; otherwise it has already answered.
export function checkPasscode(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Use POST." });
    return false;
  }
  const expected = process.env.DESK_PASSCODE;
  if (!expected) {
    res.status(503).json({ error: "AI is not set up yet. Add DESK_PASSCODE in your Vercel project settings, then redeploy." });
    return false;
  }
  const given = String(req.headers["x-desk-passcode"] || "");
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  if (!timingSafeEqual(a, b)) {
    res.status(401).json({ error: "Wrong passcode. Check it in Settings." });
    return false;
  }
  return true;
}

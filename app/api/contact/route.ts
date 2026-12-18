import { NextResponse } from "next/server";

const ALLOWED_TOPICS = new Set([
  "Student Feedback",
  "Institute Onboarding",
  "Bug Report",
  "General Question",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;

  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  // Honeypot trap: silently accept if filled by basic bots
  const website = typeof body.website === "string" ? body.website.trim() : "";
  if (website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const name = typeof body.name === "string" ? singleLine(body.name) : "";
  const email = typeof body.email === "string" ? singleLine(body.email) : "";
  const rawTopic =
    typeof body.topic === "string" ? singleLine(body.topic) : "General Question";
  const topic = ALLOWED_TOPICS.has(rawTopic) ? rawTopic : "General Question";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (name.length < 2 || name.length > 100) {
    return NextResponse.json(
      { error: "Please enter your name (2–100 characters)." },
      { status: 400 },
    );
  }

  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  if (message.length < 5 || message.length > 3000) {
    return NextResponse.json(
      { error: "Please enter a message (5–3000 characters)." },
      { status: 400 },
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  const toEmail = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !fromEmail || !toEmail) {
    console.error("[/api/contact] Missing env vars:", {
      hasResendApiKey: Boolean(apiKey),
      hasResendFromEmail: Boolean(fromEmail),
      hasContactToEmail: Boolean(toEmail),
    });
    return NextResponse.json(
      { error: "Contact service is not configured right now." },
      { status: 500 },
    );
  }

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeTopic = escapeHtml(topic);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");
  const timestamp = new Date().toISOString();

  const textBody = [
    `New StudyOS Contact Message`,
    `---------------------------`,
    `Topic: ${topic}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Time (UTC): ${timestamp}`,
    ``,
    message,
  ].join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #050508; color: #f4f4f5; padding: 32px;">
      <div style="max-width: 560px; margin: 0 auto; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; background: #0b0b12; padding: 28px;">
        <p style="margin: 0 0 8px; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: #c4b5fd;">
          StudyOS · ${safeTopic}
        </p>
        <h2 style="margin: 0 0 20px; font-size: 22px; font-weight: 600; color: #ffffff;">
          New message from ${safeName}
        </h2>
        <div style="border-top: 1px solid rgba(255,255,255,0.08); border-bottom: 1px solid rgba(255,255,255,0.08); padding: 14px 0; margin-bottom: 20px; font-size: 13px; color: #d4d4d8;">
          <p style="margin: 0 0 6px;"><strong style="color:#a1a1aa;">Reply to:</strong> ${safeEmail}</p>
          <p style="margin: 0;"><strong style="color:#a1a1aa;">Submitted:</strong> ${timestamp}</p>
        </div>
        <p style="margin: 0; font-size: 14px; line-height: 1.65; color: #e4e4e7;">
          ${safeMessage}
        </p>
      </div>
    </div>
  `.trim();

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `[StudyOS · ${topic}] ${name}`,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!resendResponse.ok) {
      const errorDetails = await resendResponse.text();
      console.error(
        "[/api/contact] Resend API error:",
        resendResponse.status,
        errorDetails,
      );
      return NextResponse.json(
        { error: "Unable to send your message right now. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[/api/contact] Unexpected error:", err);
    return NextResponse.json(
      { error: "Network error while sending message. Please try again." },
      { status: 500 },
    );
  }
}
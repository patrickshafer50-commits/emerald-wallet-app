// Cloudflare Pages Function: functions/api/message.js
// Sends support requests to the site's support inbox using Resend.
// Configure RESEND_API_KEY and EMAIL_FROM as Cloudflare Pages environment variables.

const SUPPORT_INBOX = "patrickshafer50@gmail.com";
const MAX_MESSAGE_LENGTH = 3000;
const ALLOWED_WALLETS = new Set([
  "MetaMask", "Trust Wallet", "Coinbase Wallet", "Phantom", "WalletConnect",
  "Binance Web3 Wallet", "OKX Wallet", "Other / Not listed", "I don't use a wallet"
]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY) return json({ error: "Support email is not configured yet. Please try again later." }, 503);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Please submit a valid support request." }, 400); }

  // Honeypot: silently accept automated spam without sending an email.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ message: "Your support request was submitted." });
  }

  const service = typeof body.service === "string" ? body.service.trim() : "";
  const wallet = typeof body.wallet === "string" ? body.wallet.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!service || service.length > 100) return json({ error: "Please select a service and try again." }, 400);
  if (!ALLOWED_WALLETS.has(wallet)) return json({ error: "Please select a valid wallet option." }, 400);
  if (message.length < 5 || message.length > MAX_MESSAGE_LENGTH) {
    return json({ error: "Please enter a message between 5 and 3,000 characters." }, 400);
  }

  const from = env.EMAIL_FROM || "Already Solve Support <onboarding@resend.dev>";
  const text = [
    "A new support request was submitted through Already Solve.", "",
    `Service: ${service}`,
    `Wallet selection: ${wallet}`, "",
    "Message:", message, "",
    "Security reminder: Do not request or accept recovery phrases, private keys, passwords, or one-time codes."
  ].join("\n");

  let resendResponse;
  try {
    resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "authorization": `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [SUPPORT_INBOX], subject: `Support request: ${service}`, text })
    });
  } catch {
    return json({ error: "We couldn't reach the email service. Please try again shortly." }, 502);
  }

  if (!resendResponse.ok) {   const errorDetails = await resendResponse.text();   console.error("Resend delivery error:", resendResponse.status, errorDetails);    return json({     error: "Email delivery failed. Please try again later."   }, 502); }
  return json({ message: "Your support request was emailed successfully. Thank you." });
}

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { "allow": "POST" } });
  }
  return onRequestPost(context);
}

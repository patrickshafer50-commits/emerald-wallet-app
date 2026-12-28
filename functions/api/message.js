
// Cloudflare Pages Function: functions/api/message.js
// Sends website support requests directly to Telegram.
// Required Cloudflare secrets:
// TELEGRAM_BOT_TOKEN
// TELEGRAM_CHAT_ID

const MAX_MESSAGE_LENGTH = 3000;

const ALLOWED_WALLETS = new Set([
  "MetaMask",
  "Trust Wallet",
  "Coinbase Wallet",
  "Phantom",
  "WalletConnect",
  "Binance Web3 Wallet",
  "OKX Wallet",
  "Other / Not listed",
  "I don't use a wallet"
]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return json({
      error: "Support messaging is not configured yet. Please try again later."
    }, 503);
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return json({
      error: "Please submit a valid support request."
    }, 400);
  }

  // Honeypot spam protection
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({
      message: "Your support request was submitted."
    });
  }

  const service =
    typeof body.service === "string" ? body.service.trim() : "";

  const wallet =
    typeof body.wallet === "string" ? body.wallet.trim() : "";

  const message =
    typeof body.message === "string" ? body.message.trim() : "";

  if (!service || service.length > 100) {
    return json({
      error: "Please select a service and try again."
    }, 400);
  }

  if (!ALLOWED_WALLETS.has(wallet)) {
    return json({
      error: "Please select a valid wallet option."
    }, 400);
  }

  if (message.length < 5 || message.length > MAX_MESSAGE_LENGTH) {
    return json({
      error: "Please enter a message between 5 and 3,000 characters."
    }, 400);
  }

  const telegramMessage = [
    "NEW SUPPORT REQUEST",
    "",
    "Website: Already Solve",
    `Service: ${service}`,
    `Wallet selection: ${wallet}`,
    "",
    "Customer message:",
    message,
    "",
    "Security reminder: Never request or accept recovery phrases, private keys, passwords, or one-time codes."
  ].join("\n");

  try {
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text: telegramMessage,
          disable_web_page_preview: true
        })
      }
    );

    const result = await telegramResponse.json();

    if (!telegramResponse.ok || !result.ok) {
      console.error(
        "Telegram delivery failed:",
        telegramResponse.status,
        result.description || "Unknown Telegram error"
      );

      return json({
        error: "Your support request could not be delivered. Please try again later."
      }, 502);
    }

    return json({
      message: "Your support request was submitted successfully. Thank you."
    });

  } catch (error) {
    console.error("Telegram connection error.");

    return json({
      error: "We couldn't reach the support service. Please try again shortly."
    }, 502);
  }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { "allow": "POST" }
    });
  }

  return onRequestPost(context);
}

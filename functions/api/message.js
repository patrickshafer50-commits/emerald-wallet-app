export async function onRequestPost({ request, env }) {
  const allowed = ["MetaMask", "Leap Wallet", "WalletConnect", "Hardware Wallet"];

  try {
    const body = await request.json();
    const { wallet, message, website } = body || {};

    // Honeypot: silently accept automated spam without sending email.
    if (website) return Response.json({ success: true });

    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      return Response.json(
        { error: "Email service is not configured. Please contact support." },
        { status: 500 }
      );
    }

    if (!allowed.includes(wallet)) {
      return Response.json({ error: "Invalid wallet selection." }, { status: 400 });
    }

    if (typeof message !== "string" || message.trim().length < 5 || message.trim().length > 3000) {
      return Response.json({ error: "Please enter a message between 5 and 3000 characters." }, { status: 400 });
    }

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: ["patrickshafer50@gmail.com"],
        subject: `Wallet support message - ${wallet}`,
        text: `Selected wallet: ${wallet}\n\nMessage:\n${message.trim()}\n\nSubmitted: ${new Date().toISOString()}`
      })
    });

    const responseText = await resendResponse.text();
    let result = {};
    try { result = responseText ? JSON.parse(responseText) : {}; } catch {}

    if (!resendResponse.ok) {
      // Keep provider/account details out of the public page.
      // The actual rejection remains visible in the Resend dashboard.
      console.error("Resend rejected message:", resendResponse.status, result);
      return Response.json(
        { error: "Your message could not be sent right now. Please try again later." },
        { status: 502 }
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      { error: "Unable to process your message. Please try again." },
      { status: 400 }
    );
  }
}

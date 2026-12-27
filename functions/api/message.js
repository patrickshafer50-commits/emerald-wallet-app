
export async function onRequestPost({ request, env }) {
  const allowed = [
    "MetaMask",
    "Leap Wallet",
    "WalletConnect",
    "Hardware Wallet"
  ];

  try {
    const body = await request.json();
    const { wallet, message, website } = body || {};

    // Ignore automated spam submissions
    if (website) {
      return Response.json({ success: true });
    }

    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      return Response.json(
        { error: "Email service is not configured." },
        { status: 500 }
      );
    }

    if (!allowed.includes(wallet)) {
      return Response.json(
        { error: "Invalid wallet selection." },
        { status: 400 }
      );
    }

    if (
      typeof message !== "string" ||
      message.trim().length < 5 ||
      message.trim().length > 3000
    ) {
      return Response.json(
        { error: "Please enter a valid message." },
        { status: 400 }
      );
    }

    const emailResponse = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: ["Patrickshafer50@gmail.com"],
          subject: `Wallet support message - ${wallet}`,
          text: `Selected wallet: ${wallet}

Message:
${message.trim()}

Submitted: ${new Date().toISOString()}`
        })
      }
    );

    const responseText = await emailResponse.text();
    let result = {};

    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch {}

    if (!emailResponse.ok) {
      return Response.json(
        {
          error: result.message ||
            "Email delivery failed. Please try again."
        },
        { status: 502 }
      );
    }

    return Response.json({ success: true });

  } catch (error) {
    return Response.json(
      { error: "Unable to process your message." },
      { status: 400 }
    );
  }
}

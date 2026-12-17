
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function getPath(url) {
  return new URL(url).pathname.replace(/\/+$/, "") || "/";
}

async function openAI(env, endpoint, body) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY não configurada no Cloudflare.");
  }

  const response = await fetch(
    `https://api.openai.com/v1/${endpoint}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Erro na API OpenAI.");
  }

  return data;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    const path = getPath(request.url);

    if (request.method === "GET" && path === "/health") {
      return json({
        status: "online",
        app: "SPASEX IA",
        server: "Cloudflare Workers",
      });
    }

    if (request.method !== "POST") {
      return json({ error: "Método não permitido." }, 405);
    }

    try {
      const body = await request.json();

      if (path === "/api/chat") {
        if (!body.message && !body.messages) {
          return json({ error: "Mensagem não informada." }, 400);
        }

        const messages = body.messages || [
          {
            role: "user",
            content: String(body.message),
          },
        ];

        const result = await openAI(env, "chat/completions", {
          model: env.OPENAI_MODEL || "gpt-4o-mini",
          messages,
        });

        return json({
          success: true,
          reply: result.choices?.[0]?.message?.content || "",
          data: result,
        });
      }

      if (path === "/api/images/generate") {
        const prompt = body.prompt;

        if (!prompt) {
          return json({ error: "Descreva a imagem desejada." }, 400);
        }

        const result = await openAI(env, "images/generations", {
          model: "gpt-image-1",
          prompt: String(prompt),
          size: body.size || "1024x1024",
        });

        return json({
          success: true,
          images: result.data || [],
          data: result,
        });
      }

      if (path === "/api/videos/generate") {
        if (!env.AGNES_API_URL || !env.AGNES_API_KEY) {
          return json({
            success: false,
            error: "Configure AGNES_API_URL e AGNES_API_KEY no Cloudflare.",
          }, 503);
        }

        const response = await fetch(env.AGNES_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.AGNES_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });

        const result = await response.json();

        return json(result, response.status);
      }

      return json({ error: "Rota não encontrada." }, 404);

    } catch (error) {
      return json({
        success: false,
        error: error.message || "Erro interno no servidor.",
      }, 500);
    }
  },
};
    

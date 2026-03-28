import OpenAI from "openai";

function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set in environment variables.");
  }
  return new OpenAI({ apiKey });
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

/**
 * Send a prompt to OpenAI and return the text response.
 */
export async function chat(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const client = getClient();
  const {
    model = "gpt-4o-mini",
    temperature = 0.7,
    maxTokens = 1024,
    systemPrompt = "You are Agent40, a helpful AI assistant.",
  } = options;

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  const response = await client.chat.completions.create({
    model,
    temperature,
    max_tokens: maxTokens,
    messages,
  });

  const text = response.choices[0]?.message?.content;
  if (!text) {
    throw new Error("OpenAI returned an empty response.");
  }
  return text;
}

/**
 * Send a screenshot (base64 JPEG) + text prompt to GPT-4o Vision.
 * Returns the raw text response — caller should parse JSON if needed.
 */
export async function visionChat(
  screenshotBase64: string,
  userPrompt: string,
  systemPrompt: string,
  maxTokens = 600
): Promise<string> {
  const client = getClient();
  const response = await client.chat.completions.create({
    model: "gpt-4o",
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:image/jpeg;base64,${screenshotBase64}`, detail: "high" },
          },
          { type: "text", text: userPrompt },
        ],
      },
    ],
  });
  return response.choices[0]?.message?.content ?? "";
}

/**
 * Send a multi-turn conversation to OpenAI and return the assistant reply.
 */
export async function chatWithHistory(
  messages: ChatMessage[],
  options: ChatOptions = {}
): Promise<string> {
  const client = getClient();
  const { model = "gpt-4o-mini", temperature = 0.7, maxTokens = 1024 } = options;

  const response = await client.chat.completions.create({
    model,
    temperature,
    max_tokens: maxTokens,
    messages,
  });

  const text = response.choices[0]?.message?.content;
  if (!text) {
    throw new Error("OpenAI returned an empty response.");
  }
  return text;
}

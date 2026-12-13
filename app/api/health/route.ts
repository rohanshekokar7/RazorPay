import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function isOllamaReachable(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/tags`, {
      method: 'GET',
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    await prisma.product.count();

    const providerSetting = process.env.LLM_PROVIDER || (process.env.OLLAMA_MODEL ? 'ollama' : 'groq');
    const ollamaUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    const ollamaOnline =
      providerSetting === 'ollama' || providerSetting === 'hybrid'
        ? await isOllamaReachable(ollamaUrl)
        : false;
    const groqConfigured = Boolean(process.env.GROQ_API_KEY);

    const aiConfigured = ollamaOnline || groqConfigured;

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      aiConfigured,
      provider:
        providerSetting === 'hybrid'
          ? groqConfigured
            ? 'hybrid(groq+ollama)'
            : ollamaOnline
              ? 'ollama'
              : 'none'
          : ollamaOnline
            ? 'ollama'
            : groqConfigured
              ? 'groq'
              : 'none',
      status: aiConfigured ? 'online' : 'offline',
    });
  } catch (error) {
    console.error('Health check failed:', error);
    return NextResponse.json(
      {
        ok: false,
        dbConnected: false,
        aiConfigured: false,
        status: 'offline',
      },
      { status: 500 }
    );
  }
}

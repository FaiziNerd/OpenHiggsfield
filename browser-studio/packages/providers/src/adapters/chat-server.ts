/** Any server that speaks the common chat format: Ollama, LM Studio, llama.cpp, vLLM. Used by the agent and the script helpers. */
import { PlainError, type ChatMessage, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { callJson } from '../http.ts';

const NAME = 'Your chat server';
const base = (c: ProviderContext) => c.url.trim().replace(/\/+$/, '');
const auth = (c: ProviderContext): Record<string, string> => (c.key ? { authorization: `Bearer ${c.key}` } : {});
export const chatServer: Provider = {
  id: 'chat-server', name: 'Local chat model', about: 'Ollama, LM Studio or another local server for the agent and for writing scripts.', needs: 'url', local: true, inBrowser: true, defaultUrl: 'http://127.0.0.1:11434/v1', makes: ['text'],
  async models(c, onTextModels) {
    const { data } = await callJson(NAME, `${base(c)}/models`, c, { headers: auth(c) });
    if (Array.isArray(data)) onTextModels?.(data.flatMap((m) => typeof m?.id === 'string' && m.id ? [m.id] : []));
    return [];
  },
  generate: async () => { throw new PlainError('This source writes text only.'); },
  async chat(messages, tools, model, c): Promise<ChatMessage> {
    let name = model; if (!name) { const { data } = await callJson(NAME, `${base(c)}/models`, c, { headers: auth(c) }); name = data?.[0]?.id; if (!name) throw new PlainError('Your chat server has no model yet. With Ollama, run: ollama pull qwen3'); }
    const answer = await callJson(NAME, `${base(c)}/chat/completions`, c, { headers: auth(c), json: { model: name, messages, stream: false, ...(tools.length ? { tools: tools.map((t) => ({ type: 'function', function: t })) } : {}) } });
    const message = answer.choices?.[0]?.message; if (!message) throw new PlainError(`${NAME} sent an empty answer.`);
    return { role: 'assistant', content: message.content ?? '', ...(message.tool_calls?.length ? { tool_calls: message.tool_calls } : {}) };
  },
};

import { Button, toast } from '@openhiggsfield/ui';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import type { PageProps } from '../../features.ts';
import { AskFirst } from '../../kit/approval.tsx';
import { useLive } from '../../kit/live.ts';
import { connection } from '../../kit/mcp.ts';
import './mcp.css';

function Code({ text, label }: { text: string; label: string }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast('Copied.'); }
    catch { toast('Copy the text by hand.', { bad: true }); }
  };
  return <div className="mcp-code"><div className="row between"><h2>{label}</h2><Button size="small" aria-label={'Copy ' + label} onClick={() => void copy()}><Copy size={13} />Copy</Button></div><pre tabIndex={0}>{text}</pre></div>;
}
const clients = ['Claude Desktop', 'ChatGPT Desktop', 'Cursor', 'Codex'] as const;
export default function Mcp(_: PageProps) {
  const settings = useLive(connection); const [client, setClient] = useState<typeof clients[number]>('Claude Desktop');
  const { command, script, token, port } = settings ?? {};
  const url = `http://127.0.0.1:${port}/mcp`;
  const stdio = { command, args: [script], env: { STUDIO_HELPER_TOKEN: token, STUDIO_HELPER_PORT: port } };
  const json = (config: object) => JSON.stringify({ mcpServers: { openhiggsfield: config } }, null, 2);
  const ways = {
    'Claude Desktop': ['In Settings, open Developer and edit the config. Merge this entry and restart Claude.', json(stdio)],
    'ChatGPT Desktop': ['Use mcp.json in a local desktop plugin. This needs local plugin support. A web connector cannot reach this computer. Keep the token private.', json({ type: 'stdio', ...stdio })],
    Cursor: ['Merge this entry into your personal ~/.cursor/mcp.json file.', json({ url, headers: { Authorization: 'Bearer ' + token } })],
    Codex: ['Add this to your personal ~/.codex/config.toml file.', `[mcp_servers.openhiggsfield]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer ${token}" }`],
  } as const;
  return <div className="page page-narrow mcp stack">
    <h1 className="display page-title">Local MCP server</h1>
    <p className="dim">An assistant can read your library, edit films and make pictures or clips. Keep this tab open. Calls go to the last tab connected. Replicate needs a key on the helper, so these tools cannot use it.</p>
    <section className="panel stack"><AskFirst caller="MCP" />
      <p role="status">{settings ? 'Connected to the local helper.' : 'No connection yet. Run npm start and open the page it shows.'}</p></section>
    {settings && <><p className="dim">Only give these settings to trusted apps. Copy them again after restarting the helper.</p>
      <section className="panel stack">
        <div className="row wrap" role="group" aria-label="App">{clients.map((c) => <Button key={c} size="small" tone={client === c ? 'lime' : 'soft'} aria-pressed={client === c} onClick={() => setClient(c)}>{c}</Button>)}</div>
        <p>{ways[client][0]}</p><Code label={client + ' settings'} text={ways[client][1]} />
      </section>
      <section className="panel stack"><Code label="Streamable HTTP" text={url} /><Code label="Token" text={settings.token} /><p className="dim">Send the token as a Bearer token in the Authorization header.</p></section></>}
  </div>;
}

# Local MCP server

[Open the MCP screen](https://imagine-art.github.io/OpenHiggsfield/#/mcp) · [All tools](README.md)

Connect a trusted desktop assistant to the studio through Model Context Protocol. The assistant can read Library, edit films and request generations.

1. Start the [web helper](../api.md#web-helper) with `npm start` from `browser-studio/`. On the page it opens (`http://localhost:4747/` by default), go to **MCP** and wait for **Connected to the local helper**.
2. Select your client. Copy the displayed settings into its personal configuration. The settings contain a private token. Keep them out of shared files, screenshots and commits.
3. Leave **Ask before each picture or clip** enabled. Try asking the assistant to list available models before requesting a generation. Review provider charges before approving.
4. Keep the studio tab open. The last connected tab handles requests. Copy fresh settings after restarting the helper.

The hosted screen alone cannot supply local credentials. Replicate is unavailable through these assistant tools. For protocol details, see the [API guide](../api.md).

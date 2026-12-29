# Live Canvas

[Open Live Canvas](https://imagine-art.github.io/OpenHiggsfield/#/canvas/room) · [All tools](README.md)

Edit a [Canvas](canvas.md) together. Everyone with the room code on the same connection can change the graph. Editors see each other’s names and pointers. Each editor supplies their own pictures.

1. Choose **Work together** in Canvas. Set a display name and choose **Local tabs** for two tabs using the same browser profile and studio address.
2. Pick a starting canvas or a blank one and choose **Start room**. Under **Invite**, copy the link or code.
3. Keep the first tab open. In the second, follow the link or enter the code and select **Join room**. Move a box or change its prompt to see the change in both tabs.
4. Check the inputs, wiring and provider before running a shared workflow. A provider can receive your media and charge for generation.
5. Each editor who needs a local copy should select **Save & exit**. The room disappears when the last person leaves.

For separate profiles, use **Local relay**. Run `npm run rooms` from `browser-studio` and open the studio over HTTP on localhost. Both editors must reach the same trusted relay on port 1234. See [self-hosting](../self-hosting.md).

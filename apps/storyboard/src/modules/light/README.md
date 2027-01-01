# Light plan

Image and video models light every shot from scratch, so the key light often jumps to another side at a cut. This tab keeps one set of lights in place and works out how each shot sees them.

![Light plan with one warm sun and a cool sky, and the same light seen in three shots](preview.png)

1. Drag the lights on the map, or start from a ready-made setup. Bearings are seen from above: 0° is the front of the set, and 90° is to its right.
2. Set the camera bearing and the way the subject faces for each shot. A shot framed in the Coverage tab starts from that camera angle.
3. Check the row of heads under **Across the cuts**. Exposure is the same for all of them, so a shot that will look too dark does look dark.
4. Add the light line to one action or to all of them. It then goes into the prompt. If you change the lights later, add it again: only the light line is replaced.

A setup stays in force until a later shot starts a new one. Editing it changes every shot that uses it.

The tab warns when the subject becomes at least one stop brighter or darker across a cut, and when a light is likely to be in the picture. It also says when the bright side of the frame changes, which is correct when the camera crosses to the other side.

The head is a simple clay shape. It shows direction, contrast and colour, but not soft shadows, bounce or a real face. Lights are treated as far away, so distance has no effect. Models may still ignore part of the prompt.

The setup is saved in `extras.light` of the project, and each shot's view in `extras.light` of the shot. Nothing is sent anywhere.

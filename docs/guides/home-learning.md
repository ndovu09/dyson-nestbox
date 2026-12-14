# Home learning: live lessons (1.29.0)

On a snow day, during a lockdown, or whenever the class cannot come to school, you can teach the class online from Dyson-Nestbox. There is nothing to install and no outside service: it runs in the browser. Families are already set up, and pupils sign in as they do for home learning.

**In short:** you see every pupil. Pupils see only whoever presents: you, or one pupil you choose. You decide who speaks, who presents and who may join. Nothing is recorded.

## Before the first lesson

- **Admin:** live lessons use the same TURN server as video meetings (`deploy/setup-turn.sh`). Since 1.34.1 they need its TURN relay, not STUN alone: pupils then connect through the relay, so their home internet addresses never reach the teacher's browser. Without it, the class page says so. The feature can be switched off under **Admin → Features → Live lessons**.
- **Admin:** add live lessons to the school's privacy notice and record of processing (the templates in `docs/legal` already include them), and tell families how the school uses them.
- **Pupils need their home sign-in card.** Check that families have it, or print new cards (**Class QR and sign-in cards**).
- **You need a computer with a camera and a good connection.** Your computer sends the lesson to every pupil, so a wired or fibre connection is best. Close other programs. About 10 Mbit/s of upload is enough for a class of 25; the lesson page shows how much you are sending.
- Try it once with a colleague: they join as a helper from **Live lessons → Join as a helper**.

## Starting a lesson

1. Open the class and choose **📡 Live lessons**.
2. Give the lesson a title. Choose **Start now**, or a time and **Plan for later**. Leave **Tell the families** ticked so parents can get their child ready. A planned lesson shows on pupils' and parents' pages on the day.
3. Choose **Start with camera** (or **sound only**). You are live. Pupils appear in the grid as they join.

A planned lesson can be started 10 minutes before its time. Only one lesson can run per class at a time. A lesson you forget to end ends by itself an hour after its planned length, once nobody is in it.

## During the lesson

| You want to… | Do this |
|---|---|
| Show slides, a document or a website | **🖥 Share my screen** (choose a window or tab). **Stop sharing** brings your camera back. |
| Let a pupil answer | Click their tile → **🎤 Let them speak**. Everyone hears them. **Stop them speaking** mutes them again. |
| Let a pupil show their work | Click their tile → **📺 Let them present**. Everyone sees their camera and hears them. **🧑‍🏫 I present** takes it back. |
| Quiet the class | **🔇 Mute everyone** |
| See who wants to speak | Tiles with a raised hand have a yellow border and ✋. **Lower all hands** clears them. |
| Ask a pupil to turn their camera on | Click their tile → **Ask them to turn on their camera**. You cannot turn it on for them. |
| Turn off a camera showing something it should not | Click their tile → **Turn their camera off** |
| Stop latecomers joining | **🔓 Close to new pupils**. Pupils who were already in the lesson can still rejoin after a lost connection. |
| Take a pupil out | Click their tile → **Take them out of the lesson**. They cannot rejoin unless you choose **Let back in**. |
| See who is missing | **Not here yet** under the grid lists pupils who have not joined. |
| Finish | **⏹ End the lesson**: everyone's lesson ends at once. |

Another teacher of the class can **Take over the lesson** from the class page, for example if your connection fails. Pupils then reconnect to them by themselves.

## What pupils see

- A red **Live lesson now – join!** tile on their home page. Before joining they choose **with my camera** or **without my camera**, every time, and see three rules. Their camera is visible only to you. Classmates see only whoever is presenting. Their microphone is off until you let them speak. Nothing is recorded.
- The presenter, big, with their own camera small in the corner.
- **Put my hand up**, **🎤 microphone** (only when you have let them speak), **📷 camera on/off** and **Leave**.

Pupils never see the other pupils' homes, never hear a pupil you have not let speak, and cannot talk to each other privately. Everything they see and hear is sent by your computer.

## After the lesson

**📋 Who joined** on the lesson's card is the register: who joined, and when they were first and last seen. It is kept for 90 days, then deleted with the lesson.

## Privacy and safety

- **Nothing is recorded**, anywhere. The picture and sound go straight between your computer and each pupil's device, encrypted (WebRTC). The school's server only passes on the short connection messages and never sees or stores the picture or sound. With `MEETING_RELAY_ONLY=families`, pupils' connections go through the school's own TURN server, so their home IP address is not shown to your computer either.
- **Camera optional:** a pupil (or their family) chooses each time. Do not insist; ask with the button, or speak to the family.
- **Stored:** the lesson (title, class, times, who ran it) and the register, for 90 days. Removing a pupil is written to the activity log.
- **Your own background:** sit where nothing private shows, and close other tabs before sharing your screen.
- **Safeguarding:** if you see or hear something worrying in a pupil's home, follow the school's safeguarding procedure as you would in class (**Keeping children safe** in the teacher guide).

## For admins: watching the server

Live lessons and parents' evenings are when the most people use Dyson-Nestbox at once. **Admin → Server status** shows the processor, memory, disk space, network traffic, response delay and how many people are signed in, in live lessons and in video meetings. You can view the last hour or the last 24 hours, and it refreshes every 15 seconds. Admins get an email when the disk is nearly full or the server stays overloaded for 10 minutes. The page explains what to do in each case.

The server does little work during a live lesson: the video does not pass through it. The exception is when your TURN server runs on the same machine and relays the video. The network figures then show it, and the advice on the page applies.

## If something goes wrong

| If… | Try this |
|---|---|
| A pupil stays on "Connecting…" | Their network blocks direct connections. Check that the TURN server is set and its ports are open (UDP and TCP 3478, TLS 5349). Ask them to try another network (a phone hotspot) to confirm. |
| Pupils' picture is jerky | Too many pupils for your upload. Ask pupils to turn cameras off, stop sharing a moving screen, or use a wired connection. |
| Nobody hears a pupil you let speak | Their 🎤 button must be on. Their browser must have the microphone allowed. |
| You lost your connection | Open the lesson again (**Go to the lesson**): everyone reconnects. Or a colleague takes it over. |
| The class page has no Live lessons button | The admin has switched the feature off, or there is no TURN relay server yet (STUN alone is not enough since 1.34.1). |

Developers: see [Debugging](../developers/debugging.md), section 6.

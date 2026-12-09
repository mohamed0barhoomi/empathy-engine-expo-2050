# Guided tour plan (6–7 minutes) and defence

The same notes are inside the experience: press **P** for the presenter panel with a
timer, the cue for the current stop, and the prepared answers.

## Before you start

1. Double-click `START.bat` five minutes early. Wait for the welcome screen.
2. Full screen (`F11`). Browser zoom 100%. Plug in the charger (the 3D runs smoother).
3. Menu → Restart, so the story and the poll start clean.
4. Decide who drives and who speaks. One person drives the whole time.
5. Press `P` once to check the timer, then close it or keep it open on the side.

## The tour

| Time | Stop | Do | Say |
|---|---|---|---|
| 0:00–0:30 | **Arrival** | "Enter the town". Scroll slowly down. | "Our domain is human relationships. This is Alder Park, a town a school in 2050 could load so a class can practise being someone else. It is not a video: it is drawn live." |
| 0:30–1:25 | **Today's problem** | Open the evidence. | "One in six school-aged children say they have been cyberbullied: WHO, 279,000 students, 44 countries. In a class of 30 that is five of us. And one in eight say they have done it. Reporting and blocking work after the harm." |
| 1:25–2:05 | **The people** | Hover two people. Click one, read two lines. | "Seven people, one class chat. Maya builds models. Leo wants to be liked. Most of the others are witnesses." Ask: "Maya or Leo first?" |
| 2:05–3:10 | **The photo** | "Live it as Maya". Let the audience choose by hands. | "It starts small: a slip, and a phone. Watch her face and the meters." |
| 3:10–4:15 | **The post** | "Now live the same moment as Leo". | "Same yard, same minute, the other side. Leo does not think he is a bully. One tap sends it to twenty-four people." Show the phone. |
| 4:15–5:05 | **The pile-on** | Play one side quickly. | "School is over. The chat is not. Most people here are witnesses, and one 'take it down' changes the room." |
| 5:05–5:45 | **The next morning** | Play Maya's last choice. | "What happens next depends on who speaks. If she reports it, Leo's morning changes too: it is one shared world." |
| 5:45–6:25 | **The 2050 solution** | Open the panel. | "Green is built, amber is simulated, blue is our 2050 proposal: headset, AI characters that listen, scenarios written with counsellors. One benefit, one risk and its answer, one limit. It does not replace teachers or counsellors." |
| 6:25–6:45 | **Reflection** | Show both endings. Run the poll by hands and tap the counts. | "The same town. Do you see it the same way? If this were your class chat tomorrow, what would you do?" |

If you are late: skip the pile-on (click "The 2050 solution" on the rail). If the 3D
stutters: Menu → reduced motion, and use the rail instead of scrolling.

## Who says what (for a group)

- Speaker 1: arrival, the problem and the evidence.
- Speaker 2: the people and Maya's side.
- Speaker 3: Leo's side and the pile-on.
- Speaker 4: the 2050 solution, risks, limits, and the closing poll.

Everyone should be able to answer any of the questions below.

## Likely questions and answers

**Why does this problem matter?**
WHO/Europe found one in six school-aged children cyberbullied, and rising since 2018.
In UNICEF's poll one in five said they skipped school over it. It happens in every
class, including ours.

**Why is this solution useful?**
Lessons tell you bullying hurts. Here you make the choices and watch a person react.
And you play the sender too, which ordinary lessons never do.

**How does the technology work?**
A browser draws a 3D town in real time with three.js (WebGL). The scroll wheel moves
a camera along a designed route. The story is data: each moment has one fact and two
sides, and both sides read and write the same world state.

**Why two perspectives?**
Most people in a chat are not the target. If we only show the victim, the audience
feels sorry and changes nothing. Playing Leo shows how small the step into harm is,
and how to step back.

**Does it really create empathy?**
Partly, and we say so. A Stanford study (Herrera et al., 2018) found VR
perspective-taking gave longer-lasting attitude change; its topic was homelessness,
not bullying. A review of 43 studies (Martingano et al., 2021) found VR raises the
feeling of empathy more than the skill of understanding. That is why we add
decisions, the second side, and a discussion at the end.

**What are the risks?**
Distress for students who have lived it; oversimplifying; privacy if reactions were
recorded; and schools using it instead of staff. Each has an answer in the solution
panel: content note, pause and exit, an adult present, no data stored, and it is a
tool for a lesson, not a replacement.

**What are the limits of your prototype?**
A stylised town (the people are realistic, the buildings are not); English only;
you type or speak and system voices answer; no headset; the living city's AI conversations need the internet.
And it is not inside one of the four platforms yet.

**Is there real AI in it?**
In the guided story, no: every line is written by us. In the living city, yes: a
language model (run by Groq) writes each inhabitant's reply from their personality,
mood and memory of you. The visitor always decides their own words: the AI never speaks for them. You type, or speak into the microphone (the browser turns it into text for you to check and send); plain system voices read the lines aloud.

**Does bullying "win" in your story?**
No. Harmful choices lower Maya's wellbeing and raise the chat's hostility, and the
ending says so. There is no score to win.

**Did you make up the numbers?**
No. Every figure has its source and a link in the reflection panel: WHO/Europe HBSC
2024, UNICEF 2019, Pew 2022, John et al. 2018. The meters in the story are a
fictional model, not research data.

**Which platform did you use?** *(be honest)*
"We built the experience ourselves in the browser, because none of the four platforms
can do branching dialogue and a shared two-sided story. It is not yet placed inside
one of them." If the group has since placed it in Frame VR or Artsteps, describe
exactly what was done (see `PLATFORMS.md`).

**What would you improve?**
More scenarios written with counsellors, motion-captured characters, a headset
version, other languages, and testing with real classes.

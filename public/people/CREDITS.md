# Credits for the files in this folder

Everything in this folder was converted from the **Microsoft Rocketbox Avatar
Library**, published by Microsoft under the **MIT licence**:
<https://github.com/microsoft/Microsoft-Rocketbox>

Downloaded on 6 December 2026. Nothing else in this project was downloaded: the
town, textures of the town, interface, story and sound were made for it.

## What was taken

**16 avatars** (from `Assets/Avatars/Adults` and `Assets/Avatars/Children`;
for each one the `_facial.fbx` model and its colour and opacity textures):

- Female_Adult_01
- Female_Adult_08
- Female_Adult_09
- Female_Adult_12
- Female_Adult_15
- Female_Adult_17
- Female_Child_01
- Male_Adult_04
- Male_Adult_06
- Male_Adult_08
- Male_Adult_10
- Male_Adult_12
- Male_Adult_14
- Male_Adult_17
- Male_Child_01
- Male_Child_02

**46 motion-capture animations** (from `Assets/Animations`):

f_cell_phone_textmessage, f_gestic_laugh_loud, f_gestic_listen_nervous_01, f_gestic_listen_neutral_01, f_gestic_listen_sad_01, f_gestic_talk_angry_01, f_gestic_talk_nervous_01, f_gestic_talk_neutral_01, f_gestic_talk_sad_01, f_gestic_talk_self-assured_01, f_idle_nervous_03, f_idle_neutral_01, f_idle_touch_hair_01, f_run_neutral_01, f_sit_chair_idle_neutral_01, f_walk_neutral_01, f_walk_slow_01, f_wave_01, m_cell_phone_textmessage, m_crouch_idle, m_gestic_laugh_loud, m_gestic_listen_accept_01, m_gestic_listen_angry_01, m_gestic_listen_deny_01, m_gestic_listen_nervous_01, m_gestic_listen_neutral_01, m_gestic_listen_sad_01, m_gestic_shrug_01, m_gestic_talk_angry_01, m_gestic_talk_cool, m_gestic_talk_nervous_01, m_gestic_talk_neutral_01, m_gestic_talk_relaxed_01, m_gestic_talk_sad_01, m_gestic_thoughtful_01, m_idle_angry_02, m_idle_look_around_01, m_idle_nervous_03, m_idle_neutral_01, m_run_neutral_01, m_sit_chair_idle_nervous_01, m_sit_chair_idle_neutral_01, m_walk_cool_01, m_walk_neutral_01, m_walk_slow_01, m_wave_01

## What was changed

The originals are large FBX and TGA files. `scripts/convert-people.mjs` and
`scripts/convert-textures.py` rewrote them into the compact files here:

- `<Avatar>.json` + `.bin`: mesh, skeleton and 29 of the face shapes
- `<Avatar>_body.webp`, `_head.webp`, `_opacity.webp`: textures reduced to 1024 px
- `anims.json` + `anims.bin`: the clips, body bones only, 30 frames per second

The avatars are scaled in the app to suit each character's age, and their names,
personalities and stories are ours, not Microsoft's.

## Licence (MIT)

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# 画像生成プロンプト

えいごで なぞときの人物と背景を、画像生成AI（ChatGPT、Gemini など）で作るためのプロンプト。

## 生成のしかた

- 絵柄をそろえるため、人物8人は **同じ会話の中で続けて** 生成する。2人目からは「前の画像と同じ絵柄で」と添える。
- 画像はすべて **正方形** で生成する。
- 人物は **白い無地の背景**、胸から上、正面向き。文字は入れない。
- マックスのどろ、ルナのミルク、トムのチョコは、なぞときの手がかりなので必ずはっきり見えるようにする。
- 特定の作品名・作家名・スタジオ名をプロンプトに入れない。

## 置き場所とファイル名

生成した画像（png / jpg / webp のどれでもよい）を、次の名前で1つのフォルダにまとめる。

```
<フォルダ>/people/polly.png  momo.png  sam.png  rose.png  mom.png  max.png  luna.png  tom.png
<フォルダ>/places/sea.png  forest.png  sand.png  cave.png  house.png  room.png
```

取り込みは `python3 eigo-nazotoki/art/import.py <フォルダ>` で行う。

## 人物（共通の指定）

次の文を、各人物のプロンプトの前に付ける。

```
Modern Japanese anime style illustration, clean thin colored lineart, soft cel shading with gentle gradients,
large sparkling eyes, bright cheerful colors, friendly smiling expression, bust shot from chest up,
facing the viewer, centered, plain white background, no text, square image.
```

| ファイル | プロンプト |
|---|---|
| polly | A cheerful 10-year-old girl named Polly who lives in a harbor town. Long orange hair with a pink ribbon, blue eyes, white sailor-style shirt with a navy collar and a small red tie. |
| momo | A friendly 8-year-old boy named Momo who lives in the forest. Spiky black hair, brown eyes, green T-shirt with a small leaf mark. He looks a little hungry but is smiling. |
| sam | A kind 60-year-old man named Mr. Sam at the beach. Bald head with gray hair on the sides and a gray mustache, red shirt with yellow polka dots, smiling with eyes closed happily. |
| rose | A gentle grandmother named Granny Rose. White hair in a bun, round red-framed glasses, green cardigan with buttons, warm smile with eyes closed happily. |
| mom | A kind mother in her thirties. Brown bob haircut, green eyes, blue shirt with a white apron that has a small pink heart on it. |
| max | A sporty 10-year-old boy named Max. Spiky brown hair, lightly tanned skin, navy soccer jersey with the number 10, a clearly visible smudge of mud on his cheek. |
| luna | A sweet 7-year-old girl named Luna. Blonde pigtails with pink hair ties, blue eyes, yellow shirt with a white star, a clearly visible white milk mustache above her lips. |
| tom | A 9-year-old boy named Tom. Short black hair, brown eyes, green polo shirt with a white collar, clearly visible chocolate smears around his mouth, a slightly guilty but cute smile. |

## 背景（共通の指定）

画面の上側に横長で表示し、まん中にキャラクターが立つ。キャラクターの絵（またはデザイン案）を添付して、絵柄を合わせてもらう。

```
Modern Japanese anime style background art matching the attached character illustration:
soft pastel colors, gentle light, clean thin lines, slightly watercolor-like shading.
Landscape 3:2 image. Keep the center area calm and not busy because a character will stand in front of it.
Eye-level view, horizon slightly below the middle. No people, no characters, no text.
```

| ファイル | プロンプト |
|---|---|
| sea | A small sunny harbor on a tropical island: blue sea with sailboats on the left, a stone pier and colorful seaside houses on the right, green hills and white clouds. |
| forest | A bright, friendly forest path with tall green trees, sunlight through the leaves, small flowers and banana plants. |
| sand | A sandy beach with palm trees, gentle waves, seashells on the sand, clear blue sky. |
| cave | Inside a mysterious cave with glowing blue and purple crystals and soft light, a little magical, not scary. |
| house | A warm, cozy home kitchen with a table, cupboards and a window, soft afternoon light. |
| room | A cozy living room with a sofa, cushions, a small table and a window, warm light. |

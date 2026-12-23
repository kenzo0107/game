# 3D モデルのライセンス表記

## public/models/player.glb

Quaternius の次の 2 つ（どちらも [CC0 (Public Domain)](https://creativecommons.org/publicdomain/zero/1.0/)）を組み合わせて作った。

- 体と髪: [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)（Standard 版）の `Superhero_Male_FullBody` と `Hair_SimpleParted`
- モーション: [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)（Standard 版）の `UAL1_Standard.glb`
- 生成スクリプト `tools/build-player-model.mjs` と作り直し方は、削除したサッカー作戦盤に残っている（`git show 20e9141:soccer-tactics-board/docs/3d-model-attribution.md`）

- 使うモーション: Idle / Walk / Jog / Sprint。キックは素材に無いため、`src/kick.ts` のキーポーズで全身のボーンを動かして表す（近いパスはサイドキック、遠いパスとシュートはインステップキック）
- キーパーは立ち姿の代わりに Ready（構え）を使い、シュートを止めるときは Roll で跳びつく
- ボールを奪われた選手は Hit でよろけ、ゴール・ロンド クリアでは JumpStart と JumpLand をつないでジャンプして喜ぶ

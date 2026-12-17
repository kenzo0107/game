# 3D モデルのライセンス表記

## public/models/player.glb

サッカー作戦盤の `soccer-tactics-board/public/models/player.glb` をそのままコピーしたもの。Quaternius の Universal Base Characters と Universal Animation Library（どちらも [CC0 (Public Domain)](https://creativecommons.org/publicdomain/zero/1.0/)）から作っている。出典と作り直し方は `soccer-tactics-board/docs/3d-model-attribution.md` を参照。

- 使うモーション: Idle / Walk / Jog / Sprint。キックは素材に無いため、右脚のボーンをコードで振って表す
- キーパーは立ち姿の代わりに Ready（構え）を使い、シュートを止めるときは Roll で跳びつく
- ボールを奪われた選手は Hit でよろけ、ゴール・ロンド クリアでは JumpStart と JumpLand をつないでジャンプして喜ぶ
- モデルを作り直したら、このディレクトリにもコピーする

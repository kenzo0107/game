// build.sh は three 本体を読むファイルを共有版の材料にし、そこにサブパス読み込みがあると失敗するため、addons の読み込みだけをこのファイルに分ける
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
export * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

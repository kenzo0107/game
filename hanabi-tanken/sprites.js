import { mirror } from '../shared/pixel.js';

export const SPRITES = {
    pon: mirror(['.kk...', 'knnkkk', 'knsnnn', 'knnnnn', 'kntttt', 'kkkktt', 'kkwktt', 'ktkkts', '.ktttk', '..kbbb', '.kbbyy', '..kkkk']),
    slime: mirror(['......', '......', '....kk', '..kkll', '.kllll', '.klwwl', 'klllll', 'klwkll', 'klkkll', 'kellll', 'keelll', '.kkkkk']),
    bat: mirror(['......', 'k..k..', 'kk.kkk', 'kpkppp', 'kppppp', 'kppywp', 'kppykp', 'kpkppp', 'kk.kpw', 'k...kp', '.....k', '......']),
    oni: mirror(['..y...', '.kyk..', '.kykkk', '.kkkkk', 'krrrrr', 'krwwrr', 'krwkrr', 'krrrrr', 'krwkkk', 'krrwrr', '.kyyky', '..kkkk']),
    crate: ['kkkkkkkkkkkk', 'kttttttttttk', 'ktnnnnnnnntk', 'ktnttttttntk', 'ktntnttnttnk', 'ktnttnnttntk', 'ktnttnnttntk', 'ktntnttntntk', 'ktnttttttntk', 'ktnnnnnnnntk', 'kttttttttttk', 'kkkkkkkkkkkk'],
    bomb: ['.......yo...', '......nr....', '.....n......', '...kkkkk....', '..krrwwrk...', '.krrwrrrrk..', '.kyyyyyyyk..', '.krrrrrrrk..', '.kyyyyyyyk..', '..krrrrrk...', '...kkkkk....', '............'],
    fire: mirror(['.....k', '....kr', '..k.kr', '.krkrr', '.krrro', '.krroo', 'krrooy', 'krooyy', 'krooyw', '.kroyw', '..kroy', '...kkk']),
    more: mirror(['kkkkkk', 'kwwwww', 'kwwwkk', 'kwwkrr', 'kwkrrw', 'kwkyyy', 'kwkrrr', 'kwwkrr', 'kwwwkk', 'kwwwww', 'kkkkkk', '......']),
    speed: mirror(['kkkkkk', 'kccccc', 'kccccw', 'kcccww', 'kccwww', 'kcwwcw', 'kccccw', 'kccccw', 'kccccw', 'kccccc', 'kkkkkk', '......']),
    exit: mirror(['..kkkk', '.knnnn', 'knyyyy', 'knyccc', 'knyccw', 'knyccc', 'knyccc', 'knyccc', 'knyccc', 'knyccc', 'knyccc', 'kkkkkk']),
};

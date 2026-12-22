import { mirror } from '../shared/pixel.js';

const cat = (body, shade) => mirror(['.k....', 'k' + body + 'k...', 'k' + body + body + 'kkk', 'k' + body.repeat(5), 'k' + body + 'yy' + body.repeat(2), 'k' + body + 'yk' + body.repeat(2), 'k' + body.repeat(4) + 'm', '.k' + body.repeat(2) + 'kw', '..kkkk', '.k' + body + shade + shade + body, '.k' + body.repeat(4), '..kkkk']);

export const SPRITES = {
    mouse: mirror(['.kkk..', 'kgmmk.', 'kgmmkk', 'kggggg', '.kgggg', '.kgwkg', '.kgkkg', '.kgggg', '..kggm', '..kkgg', '.kgggw', '..kkkk']),
    chase: cat('o', 't'),
    ambush: cat('g', 'w'),
    roam: cat('p', 'm'),
    shy: cat('c', 'w'),
    sleep: mirror(['......', '......', '......', '.kk...', 'kddkkk', 'kddddd', 'kdkkkd', 'kddddd', 'kddddm', 'kddddd', '.kdddd', '..kkkk']),
    cheese: ['............', '.........kk.', '.......kkyk.', '.....kkyyyk.', '...kkyyywyk.', '.kkyyyyyyyk.', 'kyyyooyyyyk.', 'koooooooook.', 'kyywyyyoyyk.', 'kyyyyyoooyk.', 'kkkkkkkkkkk.', '............'],
    leaf: mirror(['.....k', '....kl', '..kkll', '.kllle', '.kllll', 'kllell', 'kllllw', '.klllw', '.kklll', '...kkk', '.....n', '.....n']),
};

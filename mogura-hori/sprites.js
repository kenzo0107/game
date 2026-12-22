import { mirror } from '../shared/pixel.js';

export const SPRITES = {
    mole: mirror(['..kkkk', '.kyyyy', 'kyyyyw', 'knnnnn', 'knnwkn', 'knnkkn', 'knttss', 'mnttmm', 'mnntss', '.knnnn', '.ksskk', '..kk..']),
    worm: mirror(['..k...', '...kkk', '..krrr', '.krrrr', '.krwkr', '.krwkr', '.krrrr', 'kkrkww', 'krrrkk', 'krrrrr', '.kkrrk', '...kk.']),
    digger: mirror(['.g....', '.gkkkk', '.kpppp', 'kppppp', 'kpwwkp', 'kpwkkp', 'gppppp', 'ggpkww', '.gkppk', '.kpppp', '.kppkk', '..kk..']),
    rock: ['....kkkk....', '..kkggggkk..', '.kggwwggggk.', '.kgwwgggggk.', 'kggwggggdggk', 'kgggggggddgk', 'kggdgggggggk', 'kggddgggggdk', 'kgggggggdddk', '.kgggggdddk.', '..kkdddddk..', '....kkkkk...'],
    gem0: mirror(['......', '......', '..kkkk', '.kcccw', 'kcccww', 'kbcccc', '.kbccc', '..kbcc', '...kbc', '....kb', '.....k', '......']),
    gem1: mirror(['......', '......', '..kkkk', '.kmmmw', 'krmmww', 'krmmmm', '.krmmm', '..krmm', '...krm', '....kr', '.....k', '......']),
    gem2: mirror(['......', '......', '..kkkk', '.klllw', 'kellww', 'kellll', '.kelll', '..kell', '...kel', '....ke', '.....k', '......']),
};

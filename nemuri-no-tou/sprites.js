import { mirror } from '../shared/pixel.js';

const person = (hair, cloth, trim) => mirror([`..kkkk`, `.k${hair.repeat(4)}`, `k${hair.repeat(5)}`, `k${hair}${hair}sss`, `k${hair}skss`, `k${hair}skss`, `.kssss`, `.kk${cloth}${cloth}${trim}`, `ks${cloth}${cloth}${cloth}${trim}`, `ks${cloth}${cloth}${cloth}${cloth}`, `.k${trim.repeat(4)}`, `..knnk`]);

export const SPRITES = {
    hero: person('b', 'r', 'y'),
    girl: person('o', 'm', 'w'),
    man: person('n', 'e', 't'),
    elder: mirror(['..kkkk', '.kwwww', 'kwwsss', 'kwssss', 'kwskss', 'kwskss', 'kwwwws', '.kwwww', 'kpkwww', 'kppkww', '.kpppk', '..kkkk']),
    chest: mirror(['......', '......', '.kkkkk', 'knnnnn', 'knttnn', 'kkkkkk', 'kyyyyk', 'knnnky', 'knttkk', 'knnnnn', 'kkkkkk', '......']),
    opened: mirror(['.kkkkk', 'kddddd', 'kddddd', 'kkkkkk', 'kddddd', 'kkkkkk', 'kyyyyy', 'knnnnn', 'knttnn', 'knnnnn', 'kkkkkk', '......']),
    puni: mirror(['......', '......', '.....k', '....kc', '..kkcc', '.kcccw', 'kcccww', 'kccwkc', 'kcckkc', 'kbcccm', 'kbbccc', '.kkkkk']),
    hane: mirror(['k.....', '.k..kk', '..kkyy', 'kkkyyy', 'kwkywk', 'kwkykk', 'kwwkyy', '.kkkkk', '..kyyy', '..kkkk', '...kyy', '....kk']),
    kinoko: mirror(['...kkk', '.kkrrr', 'krrwwr', 'krwwrr', 'krrrrr', 'kkkkkk', '.kssss', '.kskks', '.ksskk', '.kssss', '.ksssm', '..kkkk']),
    crow: mirror(['...k..', '....kk', 'k..kdd', 'kkkddd', 'kddwwd', 'kddwkd', 'kddddo', '.kdddo', '.kdddd', '..kkdd', '...kkk', '....oo']),
    bat: mirror(['......', 'k..k..', 'kk.kkk', 'kpkppp', 'kppppp', 'kppywp', 'kppykp', 'kpkppp', 'kk.kpw', 'k...kp', '.....k', '......']),
    rock: mirror(['......', '...kkk', '.kkggg', '.kgwgg', 'kgwggg', 'kgkkkg', 'kggwkg', 'kgggkg', 'kddggg', 'kdddgk', '.kdddd', '..kkkk']),
    golem: mirror(['..kkkk', '..kggg', '..kgyy', '.kkggg', 'kgkkkk', 'kggkgg', 'kggkgw', 'kddkgg', 'kddkdd', '.kkkdd', '..kggk', '..kkkk']),
    ghost: mirror(['...kkk', '..kwww', '.kwwww', '.kwkkw', '.kwwkw', '.kwwww', 'kwwmww', 'kwwwwk', '.kwwww', '.kwwww', '.kwkww', '..k.kk']),
    armor: mirror(['....rr', '..kkrr', '.kgggg', '.kgkkk', '.kgkyk', '.kgggg', 'kbkkkk', 'kbbkgg', 'kgkkgw', 'kgk.kg', '.k.kgk', '...kkk']),
    yumekui: mirror(['kk....', 'kyk.kk', 'kyykpp', '.kkppp', '.kpppp', 'kpprrp', 'kppryp', 'kppppp', 'kpkwww', 'kppkkk', '.kpppp', '..kkkk']),
};

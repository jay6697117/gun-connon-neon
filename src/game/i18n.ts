import { BaseUpgradeKey, BiomeId, BossArchetype, DraftCard, GateKind, Language, WeaponId } from './types';

export interface Dictionary {
  gameTitleCn: string;
  gameTitleEn: string;
  play: string;
  endlessSolo: string;
  history: string;
  base: string;
  rankings: string;
  top10: string;
  fullBoard: string;
  guide: string;
  settings: string;
  mute: string;
  unmute: string;
  pause: string;
  resume: string;
  restart: string;
  backHome: string;
  close: string;
  enterName: string;
  defaultCommander: string;
  credits: string;
  controlHint: string;
  gameplayHint: string;
  solo: string;
  squadUnit: string;
  rank: string;
  threat: string;
  leftLane: string;
  rightLane: string;
  kills: string;
  power: string;
  fireRate: string;
  range: string;
  combo: string;
  overdrive: string;
  support: string;
  ready: string;
  standard: string;
  fused: string;
  bossWarning: string;
  bossEnrage: string;
  coreExposed: string;
  breachAlert: string;
  breachSafe: string;
  fieldClear: string;
  gateFlip: string;
  corruptedGateTag: string;
  perfectGate: string;
  draftTitle: string;
  draftSubtitle: string;
  reroll: string;
  freeReroll: string;
  pauseTitle: string;
  currentBuild: string;
  noUpgradesYet: string;
  gameOverTitle: string;
  newRecord: string;
  score: string;
  bestScore: string;
  distance: string;
  bossesDefeated: string;
  totalKills: string;
  creditsAwarded: string;
  playAgain: string;
  baseTitle: string;
  baseSubtitle: string;
  baseFooter: string;
  upgrade: string;
  maxed: string;
  historyTitle: string;
  noHistory: string;
  guideTitle: string;
  settingsTitle: string;
  languageLabel: string;
  volumeLabel: string;
  shakeLabel: string;
  on: string;
  off: string;
  save: string;
  callsignTitle: string;
  callsignPlaceholder: string;
  localHall: string;
  emptyBoardTitle: string;
  emptyBoardHint: string;
  yourRank: string;
  notRankedYet: string;
  selectRouteLabel: string;
  hallRecordedBadge: (rank: number) => string;
  viewHallOfFame: string;
  biomes: Record<BiomeId, string>;
  biomeRoutes: Record<BiomeId, { short: string; style: string; modifier: string }>;
  weapons: Record<WeaponId, { name: string; role: string }>;
  bosses: Record<BossArchetype, string>;
  gateLabels: Record<GateKind, string>;
  baseUpgrades: Record<BaseUpgradeKey, { name: string; desc: string }>;
  guideSections: { title: string; body: string }[];
  draftCardText: (card: DraftCard) => { title: string; desc: string; tag: string };
}

const ZH: Dictionary = {
  gameTitleCn: '枪火军团',
  gameTitleEn: 'GATEFRONT',
  play: '出击',
  endlessSolo: '无尽 · 战术突围',
  history: '战绩',
  base: '基地',
  rankings: '荣耀榜',
  top10: 'TOP 10',
  fullBoard: '查看完整战绩排行',
  guide: '指南',
  settings: '设置',
  mute: '关闭声音',
  unmute: '开启声音',
  pause: '暂停',
  resume: '继续战斗',
  restart: '重新出击',
  backHome: '返回首页',
  close: '关闭',
  enterName: '指挥官',
  defaultCommander: '蓝隼指挥官',
  credits: '军功',
  controlHint: '拖拽或 A / D 横移 · 自动开火 · Space 呼叫支援 · P 暂停',
  gameplayHint: '横移穿过增益门 · 集火红门逆转收益 · 躲避迫击炮红圈',
  solo: '孤狼队长',
  squadUnit: '编队',
  rank: '阶',
  threat: '威胁',
  leftLane: '左路',
  rightLane: '右路',
  kills: '击杀',
  power: '火力',
  fireRate: '射速',
  range: '射程',
  combo: '连击',
  overdrive: '超频火力',
  support: '呼叫支援',
  ready: '就绪',
  standard: '标准弹药',
  fused: '融合武备',
  bossWarning: '高能警报 · 巨型机甲逼近',
  bossEnrage: '二阶段狂暴 · 核心过载！',
  coreExposed: '核心暴露 · 瞄准弱点 1.65× 破甲暴击',
  breachAlert: '防线告急！驻守或击杀解围',
  breachSafe: '反击预警！移至绿色安全通道',
  fieldClear: '清场奖励 · 超频启动！',
  gateFlip: '红门逆转！',
  corruptedGateTag: '过载代价',
  perfectGate: '完美过门',
  draftTitle: 'Boss 战术宝箱',
  draftSubtitle: '选择一项核心进化模块（快捷键 1 / 2 / 3）',
  reroll: '刷新',
  freeReroll: '免费刷新',
  pauseTitle: '战术暂停',
  currentBuild: '当前构筑总览',
  noUpgradesYet: '暂未获取进阶模块，穿过前方选择门强化火力。',
  gameOverTitle: '行动终止',
  newRecord: '新纪录',
  score: '本局得分',
  bestScore: '历史最高',
  distance: '推进距离',
  bossesDefeated: '击毁 Boss',
  totalKills: '总击杀',
  creditsAwarded: '获得军功',
  playAgain: '再次出击',
  baseTitle: '基地永久强化',
  baseSubtitle: '永久生效 · 下一局立即武装',
  baseFooter: '完美过门、清场击杀与击败 Boss 均可获得军功，用于基地强化或宝箱刷新。',
  upgrade: '强化',
  maxed: '已满级',
  historyTitle: '历史出击战绩',
  noHistory: '暂无出击记录，点击出击开启首场战斗！',
  guideTitle: '战术作战手册',
  settingsTitle: '系统设置',
  languageLabel: '界面语言',
  volumeLabel: '音效音量',
  shakeLabel: '屏幕震动反馈',
  on: '开启',
  off: '关闭',
  save: '保存',
  callsignTitle: '设置指挥官代号',
  callsignPlaceholder: '输入你的代号（最多 12 字）',
  localHall: '个人最高纪录',
  emptyBoardTitle: '荣耀王座虚位以待',
  emptyBoardHint: '完成一场战术突围，写下你的首条最高战绩纪录！',
  yourRank: '历史最高分',
  notRankedYet: '尚无纪录',
  selectRouteLabel: '选择首发战区路线',
  hallRecordedBadge: (rank) => `已收录荣耀榜 · 第 ${rank} 名`,
  viewHallOfFame: '荣耀榜',
  biomes: {
    meadow: '青禾田野',
    village: '桃源古村',
    mountain: '云崖盘山',
    harbor: '天空要塞',
    foundry: '熔金反应堆',
    orbital: '星环轨道',
  },
  biomeRoutes: {
    meadow: { short: '田野', style: '黄金花海S弯', modifier: '山风顺风 · 弹速+20%' },
    village: { short: '古村', style: '青石溪畔曲道', modifier: '福灯祈愿 · 逆转回能' },
    mountain: { short: '盘山', style: '险峻发卡山路', modifier: '落石警报 · 赏金+20%' },
    harbor: { short: '要塞', style: '皇家云端天桥', modifier: '能量导轨 · 超频延展' },
    foundry: { short: '熔炉', style: '熔金高架', modifier: '过载热能 · 赏金+15%' },
    orbital: { short: '星环', style: '星际螺旋轨道', modifier: '星环高倍 · 得分+25%' },
  },
  weapons: {
    blue_falcon: { name: '蓝隼步枪', role: '均衡高速脉冲连射' },
    nova_shotgun: { name: '裂空散弹', role: '扇形三联穿透压制' },
    ion_beam: { name: '离子光束', role: '高伤破甲直线激光' },
    vulcan_gatling: { name: '脉冲机炮', role: '六管旋转弹幕倾泻' },
    homing_pod: { name: '追踪飞弹', role: '自动索敌折射导弹' },
  },
  bosses: {
    titan: '铁甲巨像 TITAN',
    pyro: '熔核暴君 PYRO',
    aegis: '轨道裁决 AEGIS',
    hyperion: '穹顶主宰 HYPERION',
  },
  gateLabels: {
    squad: '小队',
    shots: '弹道',
    power: '火力',
    firerate: '射速',
    range: '射程',
    hp: '生命',
    armor: '护甲',
    pierce: '穿透',
    bounce: '弹射',
    weapon: '主武进化',
  },
  baseUpgrades: {
    startingShots: { name: '初始弹道', desc: '开局主武器齐射弹道数' },
    captainHp: { name: '队长生命', desc: '提升指挥官初始最大生命值' },
    basePower: { name: '基础火力', desc: '全局提升所有武器与小队伤害' },
    startingArmor: { name: '初始护甲', desc: '开局携带可抵挡重击的护甲模块' },
    supportEnergy: { name: '支援充能', desc: '开局初始战术轰炸能量比例' },
  },
  guideSections: [
    {
      title: '01. 选择门、红门逆转与过载门',
      body: '左右移动穿过蓝/绿增益门强化编队；集火红色减益门可将其逆转为高额收益。后期出现金色「过载门」，提供爆发收益但会消耗 1 格护甲或生命。',
    },
    {
      title: '02. 动态威胁升级与防线反制',
      body: '每击败 1 名 Boss 威胁等级全面攀升：重炮机甲会远程锁定轰炸红圈，高阶精英带有反制能量装甲（穿透弹可破甲）并会发射反击等离子球，重击还会削减编队人数！',
    },
    {
      title: '03. 主武变形融合与小队升阶',
      body: '穿过主武进化门会实时切换队长 3D 武器造型并融合弹幕！编队每招募 18 人晋升机甲阶位，解锁羽翼推进器、双联重炮与皇冠光环。',
    },
    {
      title: '04. 多阶段 Boss 与核心破甲',
      body: '四尊巨型 Boss 各具专属横扫光束与迫击炮齐射；血量降至 50% 触发二阶段狂暴！Boss 装甲具备防秒杀力场，唯有瞄准开启的金色核心才能打出 1.65× 破甲爆发！',
    },
    {
      title: '05. 五大曲折地貌路线与战区特效',
      body: '告别单调直线！可在首页自由选择从青禾田野（山风加速）、桃源古村（福灯回能）、云崖盘山（发卡山路+落石赏金）、天空要塞（超频延展）或星环轨道（+25%冲榜加分）出发，每击败 Boss 自动驶入下一处风貌！',
    },
  ],
  draftCardText: (card) => {
    switch (card.kind) {
      case 'weapon_fusion': {
        const w = ZH.weapons[card.weaponId ?? 'ion_beam'];
        return { title: `武装融合 · ${w.name}`, desc: `融合 ${w.name}（${w.role}）并提升主武等级`, tag: '主武融合' };
      }
      case 'support_cd':
        return { title: '快速返航', desc: `手动支援轰炸冷却缩短 ${card.value} 秒并立即充能 28%`, tag: '支援' };
      case 'auto_airraid':
        return { title: '自动空袭编队', desc: '定期派遣星际轰炸机压制前方敌群编队', tag: '空袭' };
      case 'pierce':
        return { title: '钨芯破甲弹头', desc: `子弹额外穿透 +${card.value} 名敌人并无视精英能量甲`, tag: '破甲' };
      case 'bounce':
        return { title: '磁轨弹射折射', desc: `命中后额外弹射 +${card.value} 次锁定邻近敌机`, tag: '弹药' };
      case 'armor_pack':
        return { title: '反应装甲模块', desc: `立即补充 +${card.value} 块护甲并恢复 20% 生命`, tag: '防御' };
      case 'overdrive_heal':
        return { title: '过载修复核心', desc: '触发超频或成功闪避重击时按冷却修复生命', tag: '续航' };
      case 'crit_core':
        return { title: '弱点锁定芯片', desc: `对 Boss 暴露核心的暴击倍率额外 +${card.value}%`, tag: '暴击' };
      case 'squad_drop':
        return { title: '空降机甲增援', desc: `立刻空降 +${card.value} 名精锐机甲队员补充战损`, tag: '编队' };
      case 'power_surge':
        return { title: '高能过载核心', desc: `全队基础火力强化 +${card.value}%（受软上限曲线平衡）`, tag: '火力' };
      case 'rapid_core':
        return { title: '双联装填系统', desc: `全队射速强化 +${card.value}% 并增加 2m 射程`, tag: '射速' };
    }
  },
};

const EN: Dictionary = {
  gameTitleCn: '枪火军团',
  gameTitleEn: 'GATEFRONT',
  play: 'Play',
  endlessSolo: 'Endless · Tactical',
  history: 'History',
  base: 'Base',
  rankings: 'Hall of Fame',
  top10: 'TOP 10',
  fullBoard: 'View Full Personal Board',
  guide: 'Guide',
  settings: 'Settings',
  mute: 'Mute',
  unmute: 'Unmute',
  pause: 'Pause',
  resume: 'Resume',
  restart: 'Restart',
  backHome: 'Home',
  close: 'Close',
  enterName: 'Commander',
  defaultCommander: 'Falcon Prime',
  credits: 'Credits',
  controlHint: 'Drag or A / D Strafe · Auto-fire · Space Support · P Pause',
  gameplayHint: 'Pass bonus gates · Focus fire red gates to flip · Dodge mortar rings',
  solo: 'Solo',
  squadUnit: 'Squad',
  rank: 'Rank',
  threat: 'Threat',
  leftLane: 'Left',
  rightLane: 'Right',
  kills: 'Kills',
  power: 'Power',
  fireRate: 'Fire rate',
  range: 'Range',
  combo: 'Combo',
  overdrive: 'OVERDRIVE',
  support: 'Support',
  ready: 'READY',
  standard: 'Standard',
  fused: 'Fused',
  bossWarning: 'WARNING · TITAN BOSS INCOMING',
  bossEnrage: 'PHASE 2 ENRAGE · OVERLOAD!',
  coreExposed: 'CORE EXPOSED · AIM CENTER FOR 1.65× CRIT',
  breachAlert: 'LANE BREACH! HOLD LANE OR CLEAR HOSTILES',
  breachSafe: 'COUNTER BARRAGE! MOVE TO GREEN LANE',
  fieldClear: 'FIELD CLEAR · OVERDRIVE!',
  gateFlip: 'GATE REVERSED!',
  corruptedGateTag: 'OVERCLOCK RISK',
  perfectGate: 'PERFECT GATE',
  draftTitle: 'Boss Tactical Chest',
  draftSubtitle: 'Pick 1 evolution module (Hotkeys 1 / 2 / 3)',
  reroll: 'Reroll',
  freeReroll: 'Free Reroll',
  pauseTitle: 'Paused',
  currentBuild: 'Active Build',
  noUpgradesYet: 'No modules acquired yet. Pass gates ahead to evolve your squad.',
  gameOverTitle: 'Run Complete',
  newRecord: 'NEW BEST',
  score: 'Score',
  bestScore: 'Best',
  distance: 'Distance',
  bossesDefeated: 'Bosses',
  totalKills: 'Kills',
  creditsAwarded: 'Credits Earned',
  playAgain: 'Play Again',
  baseTitle: 'Base Upgrades',
  baseSubtitle: 'Permanent · Active from next run',
  baseFooter: 'Perfect gates, clears and bosses earn Credits for Base upgrades and chest rerolls.',
  upgrade: 'Upgrade',
  maxed: 'MAX',
  historyTitle: 'Run History',
  noHistory: 'No runs recorded yet. Hit Play to deploy!',
  guideTitle: 'Tactical Guide',
  settingsTitle: 'Settings',
  languageLabel: 'Language',
  volumeLabel: 'SFX Volume',
  shakeLabel: 'Camera Shake',
  on: 'On',
  off: 'Off',
  save: 'Save',
  callsignTitle: 'Commander Callsign',
  callsignPlaceholder: 'Enter callsign (max 12 chars)',
  localHall: 'Personal Records',
  emptyBoardTitle: 'Hall of Fame Awaits',
  emptyBoardHint: 'Complete a tactical run to record your highest score on this device!',
  yourRank: 'Personal Best',
  notRankedYet: 'No runs yet',
  selectRouteLabel: 'Select Starting Route',
  hallRecordedBadge: (rank) => `Hall of Fame · Ranked #${rank}`,
  viewHallOfFame: 'Hall of Fame',
  biomes: {
    meadow: 'Emerald Fields',
    village: 'Blossom Village',
    mountain: 'Cloudpeak Pass',
    harbor: 'Sky Citadel',
    foundry: 'Solar Reactor',
    orbital: 'Starlight Ring',
  },
  biomeRoutes: {
    meadow: { short: 'Fields', style: 'Golden S-Lane', modifier: 'Tailwind · +20% Shot Speed' },
    village: { short: 'Village', style: 'Cobble Creek', modifier: 'Lantern Blessing · Flip Regen' },
    mountain: { short: 'Mountain', style: 'Switchback Cliff', modifier: 'Rockfall · +20% Bounty' },
    harbor: { short: 'Citadel', style: 'Royal Skybridge', modifier: 'Rail Boost · +0.5s Overdrive' },
    foundry: { short: 'Reactor', style: 'Forge Deck', modifier: 'Thermal · +15% Bounty' },
    orbital: { short: 'Orbital', style: 'Helix Track', modifier: 'Starlight · +25% Score' },
  },
  weapons: {
    blue_falcon: { name: 'Blue Falcon', role: 'Balanced pulse rifle' },
    nova_shotgun: { name: 'Nova Scatter', role: 'Triple-arc piercing spread' },
    ion_beam: { name: 'Ion Lance', role: 'Armor-piercing rail beam' },
    vulcan_gatling: { name: 'Vulcan Rotary', role: '6-barrel bullet storm' },
    homing_pod: { name: 'Seeker Pod', role: 'Homing ricochet missiles' },
  },
  bosses: {
    titan: 'IRON TITAN',
    pyro: 'PYRO CORE',
    aegis: 'ORBITAL AEGIS',
    hyperion: 'HYPERION PRIME',
  },
  gateLabels: {
    squad: 'Squad',
    shots: 'Shots',
    power: 'Power',
    firerate: 'Fire Rate',
    range: 'Range',
    hp: 'HP',
    armor: 'Armor',
    pierce: 'Pierce',
    bounce: 'Bounce',
    weapon: 'Weapon',
  },
  baseUpgrades: {
    startingShots: { name: 'Starting Shots', desc: 'Initial volley shots per burst' },
    captainHp: { name: 'Captain HP', desc: 'Permanent increase to max Captain HP' },
    basePower: { name: 'Base Power', desc: 'Global damage multiplier for all fire' },
    startingArmor: { name: 'Starting Armor', desc: 'Armor plates equipped at deployment' },
    supportEnergy: { name: 'Support Energy', desc: 'Starting charge for Orbital Support' },
  },
  guideSections: [
    {
      title: '01. Choice Gates, Reversal & Overclock Risk',
      body: 'Strafe into blue/emerald gates to upgrade. Focus fire red gates to reverse penalties into bonuses. Late-stage golden Overclock gates grant huge power at the cost of 1 Armor or HP.',
    },
    {
      title: '02. Escalating Threat & Artillery Counter-Fire',
      body: 'Each defeated Boss escalates Threat Level: Artillery Dreadnoughts shell your lane with mortar rings, armored Elites resist non-piercing fire, and heavy hits cause squad attrition.',
    },
    {
      title: '03. Live 3D Weapon Morph & Squad Evolution',
      body: 'Passing weapon gates physically morphs the Captain’s 3D weapon and fuses volleys. Every 18 squad recruits promotes troopers with jet-wings, twin cannons, and royal halos.',
    },
    {
      title: '04. Multi-Phase Bosses & Core Shatter',
      body: 'All 4 colossal Bosses unleash unique sweeping beams and mortar salvos, entering Phase 2 Enrage at 50% HP. Align with the exposed golden core to bypass armor dampening for 1.65× crits!',
    },
    {
      title: '05. Orbital Air Support',
      body: 'At 100% Support energy, press Space or click the bottom-right core to unleash a starfighter bombing run that wipes enemy waves and clears incoming plasma orbs.',
    },
  ],
  draftCardText: (card) => {
    switch (card.kind) {
      case 'weapon_fusion': {
        const w = EN.weapons[card.weaponId ?? 'ion_beam'];
        return { title: `Fuse · ${w.name}`, desc: `Adds ${w.name} (${w.role}) and upgrades primary tier`, tag: 'Weapon' };
      }
      case 'support_cd':
        return { title: 'Quick Return', desc: `Cuts Support cooldown by ${card.value}s and grants +28% charge`, tag: 'Support' };
      case 'auto_airraid':
        return { title: 'Auto Air Raid', desc: 'Calls periodic automated bomber runs across enemy lanes', tag: 'Air Raid' };
      case 'pierce':
        return { title: 'Tungsten Pierce', desc: `Shots pierce +${card.value} hostiles & bypass Elite plating`, tag: 'Pierce' };
      case 'bounce':
        return { title: 'Rail Ricochet', desc: `Shots bounce +${card.value} extra time to nearby targets`, tag: 'Ammo' };
      case 'armor_pack':
        return { title: 'Reactive Armor', desc: `Adds +${card.value} Armor plates and restores 20% HP`, tag: 'Defense' };
      case 'overdrive_heal':
        return { title: 'Overdrive Regen', desc: 'Restores HP during Overdrive & dodges on cooldown', tag: 'Sustain' };
      case 'crit_core':
        return { title: 'Core Lock Chip', desc: `+${card.value}% critical damage vs exposed Boss Cores`, tag: 'Crit' };
      case 'squad_drop':
        return { title: 'Drop Pod Squad', desc: `Deploys +${card.value} armored troopers to replenish ranks`, tag: 'Squad' };
      case 'power_surge':
        return { title: 'Overclock Core', desc: `Boosts firepower +${card.value}% (soft-capped curve)`, tag: 'Power' };
      case 'rapid_core':
        return { title: 'Twin Loader', desc: `Boosts fire rate +${card.value}% and adds +2m range`, tag: 'Rate' };
    }
  },
};

export function getDict(lang: Language): Dictionary {
  return lang === 'en' ? EN : ZH;
}

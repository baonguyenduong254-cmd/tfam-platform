import { characterSlug } from './character-slug';
import { sceneArt } from './faction-scene';
import seed from './seed.json';

export type TimelineMilestone = {
  id: string;
  eraId: 'prelude' | '1715' | '1716';
  yearLabel: string;
  titleEn: string;
  titleVi: string;
  summaryEn: string;
  summaryVi: string;
  imageUrl: string;
  chapterId?: string;
  factionId?: string;
  characterSlug?: string;
  minArc?: number;
};

export type TimelineEra = 'all' | TimelineMilestone['eraId'];

const entries: (Omit<TimelineMilestone, 'imageUrl'> & { factionId: string })[] = [
  {
    id: 'winter-prelude', eraId: 'prelude', yearLabel: 'Before 1715',
    titleEn: 'The Long Winter', titleVi: 'Mùa đông kéo dài',
    summaryEn: 'A prolonged winter and unresolved struggles for power set the stage for Edward Spencer’s return to Castilian service.',
    summaryVi: 'Mùa đông kéo dài và những cuộc tranh quyền chưa dứt mở đường cho Edward Spencer trở lại phục vụ Castilian.',
    factionId: 'castilian_empire', characterSlug: characterSlug('edward_spencer'),
    chapterId: 'en_book1_final_001',
  },
  {
    id: 'multi-front-war', eraId: '1715', yearLabel: '1715',
    titleEn: 'A War on Multiple Fronts', titleVi: 'Chiến tranh trên nhiều mặt trận',
    summaryEn: seed.timeline.find(era => era.id === '1715')?.summary_en ?? '',
    summaryVi: seed.timeline.find(era => era.id === '1715')?.summary_vi ?? '',
    factionId: 'castilian_empire',
  },
  {
    id: 'pyrenees-north-africa', eraId: '1715', yearLabel: '1715',
    titleEn: 'The Pyrenees and North Africa', titleVi: 'Pyrenees và Bắc Phi',
    summaryEn: seed.timeline.find(era => era.id === '1715')?.details_en ?? '',
    summaryVi: seed.timeline.find(era => era.id === '1715')?.details_vi ?? '',
    factionId: 'holy_french_kingdom', characterSlug: characterSlug('edward_spencer'),
  },
  {
    id: 'inverness', eraId: '1715', yearLabel: '1715',
    titleEn: 'Inverness', titleVi: 'Inverness',
    summaryEn: 'At Inverness, Wallace’s coordinated clan forces defeat Edward Spencer’s army.',
    summaryVi: 'Tại Inverness, lực lượng các gia tộc dưới quyền Wallace phối hợp đánh bại quân của Edward Spencer.',
    factionId: 'scotland_ireland_union', characterSlug: characterSlug('edward_spencer'), minArc: 1,
  },
  {
    id: 'palermo-prelude', eraId: '1715', yearLabel: '1715',
    titleEn: 'The Road to Palermo', titleVi: 'Đường đến Palermo',
    summaryEn: 'As the war stretches across Europe and North Africa, Palermo lies ahead as the venue for peace talks.',
    summaryVi: 'Khi chiến tranh lan qua châu Âu và Bắc Phi, Palermo sẽ trở thành nơi diễn ra các cuộc hòa đàm.',
    factionId: 'western_roman_empire', minArc: 2,
  },
  {
    id: 'morocco-campaign', eraId: '1716', yearLabel: '1716',
    titleEn: 'The Morocco Campaign', titleVi: 'Chiến dịch Maroc',
    summaryEn: 'The North African campaign passes through Fes, Taza, Taourirt and Nador as the struggle spreads along the Moroccan coast.',
    summaryVi: 'Chiến dịch Bắc Phi đi qua Fes, Taza, Taourirt và Nador khi giao tranh lan dọc bờ biển Maroc.',
    factionId: 'sultanate_of_morocco', minArc: 2,
  },
  {
    id: 'palermo-treaty', eraId: '1716', yearLabel: '1716',
    titleEn: 'The Treaty of Palermo', titleVi: 'Hòa ước Palermo',
    summaryEn: 'The peace settlement brings relief to Fes, sets out a phased Roman withdrawal from Algeria, and opens the way to reform in Castilian.',
    summaryVi: 'Hòa ước giải vây Fes, quy định việc quân La Mã rút khỏi Algeria theo từng giai đoạn và mở đường cho cải tổ Castilian.',
    factionId: 'western_roman_empire', minArc: 3,
  },
  {
    id: 'western-caliphate', eraId: '1716', yearLabel: 'Late 1716',
    titleEn: 'The Western Caliphate', titleVi: 'Khalip quốc phương Tây',
    summaryEn: 'Idris assumes secular rule in Morocco. Moorish communities voluntarily pledge allegiance to Ziyad as Western Caliph.',
    summaryVi: 'Idris tiếp quản quyền cai trị thế tục tại Maroc. Các cộng đồng Moor tự nguyện tuyên thệ với Ziyad, Khalip phương Tây.',
    factionId: 'sultanate_of_morocco', minArc: 3,
  },
  {
    id: 'vestigium-requiem', eraId: '1716', yearLabel: 'Late 1716',
    titleEn: 'Vestigium and the Requiem', titleVi: 'Vestigium và Requiem',
    summaryEn: 'Even as reconstruction begins, Ravenna prepares to arm its legions with Vestigium. The Requiem looms over the uneasy peace.',
    summaryVi: 'Ngay khi công cuộc tái thiết bắt đầu, Ravenna chuẩn bị trang bị Vestigium cho các quân đoàn. Requiem là mối đe dọa đối với nền hòa bình mong manh.',
    factionId: 'western_roman_empire', minArc: 5,
  },
];

const factions = new Map<string, (typeof seed.factions)[number]>(seed.factions.map(faction => [faction.id, faction]));

export const timelineMilestones: readonly TimelineMilestone[] = entries.map(entry => ({
  ...entry,
  imageUrl: sceneArt(factions.get(entry.factionId) ?? { id: entry.factionId }),
}));

export function filterTimelineMilestones(
  milestones: readonly TimelineMilestone[],
  era: TimelineEra,
  unlockedArc: number,
  showSpoilers: boolean,
): TimelineMilestone[] {
  return milestones.filter(milestone =>
    (era === 'all' || milestone.eraId === era) &&
    (showSpoilers || (milestone.minArc ?? 0) <= unlockedArc),
  );
}

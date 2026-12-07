import { characterHref } from './character-slug';

export type GlossaryEntry = {
  id: string;
  term: string;
  aliases?: string[];
  category: 'Faction' | 'Figure' | 'Relic' | 'Place';
  summaryEn: string;
  summaryVi: string;
  href: string;
  minArc?: number;
  factionId?: string;
};

const castilian = 'castilian_empire';
const roman = 'western_roman_empire';
const mapHref = (id: string) => `/#map/${id}`;

function figure(id: string, term: string, summaryEn: string, summaryVi: string,
  factionId = castilian, minArc?: number, aliases?: string[]): GlossaryEntry {
  return { id, term, category: 'Figure', summaryEn, summaryVi, factionId, minArc, aliases, href: characterHref(id) };
}

function place(term: string, factionId: string, summaryEn: string, summaryVi: string): GlossaryEntry {
  return { id: term.toLowerCase(), term, category: 'Place', summaryEn, summaryVi, factionId, href: mapHref(factionId) };
}

// Faction names, aliases, and bilingual capitals from seed.json.
const realms: [string, string, string, string, string, string][] = [
  ["castilian_empire","Castilian Empire","Đế chế Castilian","Castilian","Madrid","Madrid"],
  ["holy_french_kingdom","Holy French Kingdom","Vương quốc Pháp Thần Thánh","Holy France","Paris","Paris"],
  ["western_roman_empire","Western Roman Empire","Đế chế Tây La Mã","Western Rome","Ravenna","Ravenna"],
  ["sultanate_of_morocco","Moorish Caliphate","Khalip quốc Moor","Moor","Marrakesh","Marrakesh"],
  ["habsburg_poland","Habsburg–Polish Empire","Đế chế Habsburg – Ba Lan","Habsburg–Poland","Kraków","Kraków"],
  ["novgorod_union","Novgorod Union","Liên hiệp Novgorod","Novgorod","Novgorod","Novgorod"],
  ["ottoman_empire","Ottoman Empire","Đế chế Ottoman","Ottoman","Bursa","Bursa"],
  ["danes_kingdom","Kingdom of Danes","Vương quốc Danes","Danes","Copenhagen","Copenhagen"],
  ["scotland_ireland_union","Scotland–Ireland Union","Liên hiệp Scotland – Ireland","Scotland–Ireland","Edinburgh","Edinburgh"],
  ["england_ruins","Ruins of the Kingdom of England","Tàn tích Vương quốc Anh","England · Ruins","London (former capital)","London · kinh đô cũ"],
  ["new_portuguese_empire","New Portuguese Empire","Đế chế Tân Bồ Đào Nha","New Portugal","Rio de Janeiro","Rio de Janeiro"],
  ["british_east_india_company","British East India Company","Công ty Đông Ấn Anh Quốc","British East India Company","Calcutta","Calcutta"],
  ["annam_empire","An Nam Empire","Đế quốc An Nam","Đế quốc An Nam","Thang Long","Thăng Long"],
  ["ming_celestial_empire","Ming Celestial Empire","Thiên triều Đại Minh","Thiên triều Đại Minh","Beijing","Bắc Kinh"],
  ["nusantara_sultanate","Nusantara Sultanate","Sultan quốc Nusantara","Sultan quốc Nusantara","Makassar","Makassar"],
  ["tokugawa_empire","Tokugawa Imperial Shogunate","Đế quốc Nhật Bản","Đế quốc Nhật Bản","Edo","Edo"],
  ["eternal_sky_khanate","Great Khanate of the Eternal Sky","Đại Hãn quốc Trường Thiên","Đại Hãn quốc Trường Thiên","Karakorum","Karakorum"],
  ["safavid_empire","Safavid Persian Empire","Đế quốc Safavid","Đế quốc Safavid","Isfahan","Isfahan"],
  ["aksumite_empire","Aksumite Empire","Đế quốc Aksum","Đế quốc Aksum","Gondar","Gondar"],
  ["songhai_empire","Restored Songhai Empire","Đế quốc Songhai Phục Hưng","Đế quốc Songhai Phục Hưng","Timbuktu","Timbuktu"],
  ["kongo_confederation","Kongo Royal Confederation","Liên bang Vương quốc Kongo","Liên bang Vương quốc Kongo","Mbanza Kongo","Mbanza Kongo"],
  ["swahili_league","Swahili Maritime League","Liên minh Hàng hải Swahili","Liên minh Hàng hải Swahili","Zanzibar","Zanzibar"],
  ["cape_republic","Cape Free Republic","Cộng hòa Tự do Mũi Hảo Vọng","Cộng hòa Tự do Mũi Hảo Vọng","Cape Town","Cape Town"],
  ["merina_empire","Merina Ocean Empire","Đế quốc Đại Dương Merina","Đế quốc Đại Dương Merina","Antananarivo","Antananarivo"],
];

export const loreGlossary: GlossaryEntry[] = [
  ...realms.map(([id, term, nameVi, shortName, capitalEn, capitalVi]): GlossaryEntry => ({
    id,
    term,
    aliases: [nameVi, shortName],
    category: 'Faction',
    summaryEn: `The world atlas lists ${capitalEn} as the seat of ${term}.`,
    summaryVi: `Bản đồ thế giới ghi ${capitalVi} là kinh đô của ${nameVi}.`,
    factionId: id,
    href: mapHref(id),
  })),
  figure('edward_spencer', 'Edward Spencer', 'Naval commander and Imperial Consort of Castile.', 'Thống soái hải quân và Hoàng phu của Đế chế Castilian.'),
  figure('isabella_testarossa_de_aragon', 'Isabella Testarossa', 'The young sovereign who founded the Castilian Empire.', 'Vị nữ quân chủ trẻ đã khai sinh Đế chế Castilian.', castilian, undefined, ['Isabella Testarossa de Aragón']),
  figure('juliet_spencer', 'Juliet Spencer', 'Lady Protector and steward of Edward Spencer’s household outside Madrid.', 'Nữ Hộ Quốc và người giữ nếp gia trang nhà Spencer ngoài thành Madrid.'),
  figure('england_ruins_representative', 'Timothy Beaumont', 'A representative of the English exiles.', 'Một đại diện của những người Anh lưu vong.', 'england_ruins'),
  figure('romeo_harkon', 'Romeo Harkon', 'Royal Guard Doce and lightning-axe vanguard of House Harkon.', 'Cận vệ Hoàng gia Doce, chiến tướng tiên phong mang rìu sét của nhà Harkon.', castilian, 7),
  figure('evelyne_vesper', 'Evelyne Vesper', 'Royal Guard Cuatro and wielder of the Zodiacum observatory lenses.', 'Cận vệ Hoàng gia Cuatro, người nắm giữ hệ thấu kính Zodiacum.', castilian, 7),
  figure('lythienne_draevenne', 'Lythienne Draevenne', 'Royal Guard Once, field medic and dual-blade duellist.', 'Cận vệ Hoàng gia Once, quân y chiến trường và kiếm sĩ song đao.', castilian, 7),
  {
    id: 'vestigium', term: 'Vestigium', category: 'Relic', href: '/vestigium', factionId: castilian,
    summaryEn: 'The basis of technologies that reshaped Castilian industry and agriculture.',
    summaryVi: 'Nền tảng của những công nghệ đã định hình lại công nghiệp và nông nghiệp Castilian.',
  },
  {
    id: 'maison_vestigium', term: 'Maison Vestigium', category: 'Relic', href: '/vestigium', minArc: 7,
    summaryEn: 'A name associated with Vestigium in the later chronicles.',
    summaryVi: 'Một cái tên gắn với Vestigium trong các phần sau của biên niên sử.',
  },
  {
    id: 'requiem', term: 'Requiem', category: 'Relic', href: '/chronicles', minArc: 7,
    summaryEn: 'A name whose significance is revealed in Arc VII.',
    summaryVi: 'Một cái tên được giải nghĩa trong Phần VII.',
  },
  place('Ravenna', roman, 'The capital of the Western Roman Empire.', 'Thủ đô của Đế chế Tây La Mã.'),
  place('Madrid', castilian, 'The capital of the Castilian Empire.', 'Thủ đô của Đế chế Castilian.'),
  place('Fes', 'sultanate_of_morocco', 'A city in the Moorish Caliphate.', 'Một thành phố của Vương quốc Hồi giáo Maroc.'),
  place('Palermo', roman, 'A city on the island of Sicily.', 'Một thành phố trên đảo Sicilia.'),
  place('Inverness', 'scotland_ireland_union', 'A city in the Scottish Highlands.', 'Một thành phố ở vùng Cao nguyên Scotland.'),
];

type GlossarySegment =
  | { type: 'text'; value: string }
  | { type: 'term'; value: string; entry: GlossaryEntry };

export function segmentParagraphWithGlossary(
  text: string,
  unlockedEntries: GlossaryEntry[],
  maxHighlights = 3,
): GlossarySegment[] {
  const names = new Map<string, GlossaryEntry>();
  for (const entry of unlockedEntries) {
    for (const name of [entry.term, ...(entry.aliases ?? [])]) {
      const key = name.toLowerCase();
      if (key && !names.has(key)) names.set(key, entry);
    }
  }

  if (maxHighlights < 1 || !names.size) return [{ type: 'text', value: text }];

  const alternatives = [...names.keys()]
    .sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}_])(?:\\b|(?=[^\\w]))(?:${alternatives.join('|')})(?:\\b|(?<=[^\\w]))(?![\\p{L}\\p{M}\\p{N}_])`,
    'giu',
  );
  const segments: GlossarySegment[] = [];
  const highlighted = new Set<string>();
  let cursor = 0;

  for (const match of text.matchAll(pattern)) {
    const entry = names.get(match[0].toLowerCase());
    if (!entry || highlighted.has(entry.id)) continue;
    const start = match.index ?? 0;
    if (start > cursor) segments.push({ type: 'text', value: text.slice(cursor, start) });
    segments.push({ type: 'term', value: match[0], entry });
    cursor = start + match[0].length;
    highlighted.add(entry.id);
    if (highlighted.size >= maxHighlights) break;
  }

  if (cursor < text.length || !segments.length) segments.push({ type: 'text', value: text.slice(cursor) });
  return segments;
}

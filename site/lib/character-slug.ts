const SLUG_TO_ID: Record<string, string> = {
  timothy_beaumont: 'england_ruins_representative',
};

const ID_TO_SLUG: Record<string, string> = {
  england_ruins_representative: 'timothy_beaumont',
};

export function resolveCharacterId(slugOrId: string): string {
  return SLUG_TO_ID[slugOrId] ?? slugOrId;
}

export function characterSlug(id: string): string {
  return ID_TO_SLUG[id] ?? id;
}

export function characterHref(id: string): string {
  return '/characters/' + encodeURIComponent(characterSlug(id));
}

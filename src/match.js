// Does this title belong on a group's wall by itself?
export const matches = (show, t) => show === 'all' || (show === 'Anime' ? !!t.anime : (t.genres || []).includes(show));

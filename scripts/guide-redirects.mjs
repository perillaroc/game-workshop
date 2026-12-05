import { existsSync } from 'node:fs';

const teamSections = {
  'pair-01': 'six-to-eight/#section-1-2-3-1',
  'pair-02': 'six-to-eight/#section-1-2-3-2',
  'pair-03': 'six-to-eight/#section-1-2-3-3',
  'pair-04': 'six-to-eight/#section-1-2-3-4',
  'pair-05': 'opening-stories/#section-1-3-4-1',
  'pair-06': 'opening-stories/#section-1-3-4-2',
  'pair-07': 'opening-stories/#section-1-3-3-1',
  'pair-08': 'six-to-eight/#section-1-2-2-1',
  'pair-09': 'bestower-stories/#section-1-5-5-1',
  'pair-10': 'bestower-stories/#section-1-5-5-2',
  'pair-11': 'bestower-of-all-early/#section-1-6-2-1',
  'pair-12': 'bestower-stories/#section-1-5-4-1',
  'pair-13': 'bestower-of-all-early/#section-1-6-3-1',
  'pair-14': 'bestower-stories/#section-1-5-4-2',
  'pair-15': 'finale/#section-1-7-1-2',
  'pair-16': 'finale/#section-1-7-1-1',
  'early-exploration': 'six-to-eight/#section-1-2-3',
  'early-bosses': 'opening-stories/#section-1-3-4',
  'midgame-sustain': 'master-of-all/#section-1-4-4',
  'midgame-advanced': 'bestower-stories/#section-1-5-5',
  'late-story': 'bestower-of-all-early/#section-1-6-4',
  'late-bosses': 'finale/#section-1-7-1',
  'high-difficulty': 'finale/#section-1-7-4',
};

export function guideRedirects() {
  const redirects = {};
  const fireEmblem = '/games/fire-emblem-three-houses/guide/';
  const octopathTeams = '/games/octopath-traveler-0/guide/teams/';
  // The demo builds with its own fixture catalog.
  if (existsSync(new URL('../src/content/games/fire-emblem-three-houses.yaml', import.meta.url))) {
    redirects[fireEmblem + 'summary/roster/'] = fireEmblem + 'characters/';
  }
  if (existsSync(new URL('../src/content/games/octopath-traveler-0.yaml', import.meta.url))) {
    for (const [oldPage, section] of Object.entries(teamSections)) {
      redirects[octopathTeams + oldPage + '/'] = octopathTeams + section;
    }
  }
  return redirects;
}

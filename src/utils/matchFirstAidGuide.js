import firstAidGuides from '../data/firstAidGuides.json'

const keywordMap = {
  cpr: ['not breathing', 'no pulse', 'cardiac', 'cpr', 'heart attack', 'chest pain'],
  bleeding: ['bleeding', 'blood', 'wound', 'cut', 'stab'],
  choking: ['choking', 'can\'t breathe', 'stuck in throat', 'swallowed'],
  burns: ['burn', 'fire', 'scald', 'hot water', 'flame'],
  shock: ['shock', 'pale', 'clammy', 'dizzy', 'weak pulse'],
  unconscious: ['unconscious', 'unresponsive', 'passed out', 'not waking up', 'fainted'],
  fracture: ['fracture', 'broken bone', 'broke my', 'can\'t move my leg', 'can\'t move my arm', 'dislocated'],
  headinjury: ['head injury', 'hit my head', 'concussion', 'head trauma', 'bump on head'],
}

export function matchFirstAidGuide(text) {
  if (!text) return null
  const lower = text.toLowerCase()

  for (const [id, keywords] of Object.entries(keywordMap)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return firstAidGuides.find((g) => g.id === id) || null
    }
  }
  return null
}
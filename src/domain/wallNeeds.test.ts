import { describe, expect, it } from 'vitest'
import { lowPosts, RULES, standardPost } from '../rules/rules'
import { modulePost, takes, WALL_NEEDS } from './wallNeeds'

describe('what a product needs of its wall (plan step 4): the limit is the product\'s, not the profile\'s', () => {
  it('a takdrager and a door need a whole post (2490 from the foot, top 2540)', () => {
    expect(WALL_NEEDS.beam.minPost(RULES)).toBe(standardPost())
    expect(takes({}, 'beam')).toBe(true)
    expect(takes({}, 'door')).toBe(true)
  })

  it('a lav vegg takes neither, whatever its height', () => {
    for (const low of lowPosts()) {
      expect(modulePost({ low })).toBe(low)
      expect(takes({ low }, 'beam')).toBe(false)
      expect(takes({ low }, 'door')).toBe(false)
    }
  })
})

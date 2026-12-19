// EDIT ME. Every thing is paired with every moment: 100 x 100 = 10,000 lines.
// Swap in real memories; the portrait re-typesets itself.

export const NAME = 'Tania'

// The big reasons: shown first, one at a time, in this order. The camera starts
// on the first. Build each from a thing + a moment below so the total stays 10,000.
export const OPENING = [
  'the way you smile for no reason at all',
  'your laugh in a quiet room',
  'the way you look at me when time slows down',
  'your voice when i need it most',
  'how you make me brave without even knowing it',
  'everything about you since the first day',
]

export const THINGS = `
your smile
your laugh
your real laugh, the loud one
your eyes
the way your eyes smile first
your voice
your jhumkas
that tiny bindi
your hair
that one loose strand of hair
the way you tuck your hair back
your hands
the way you say my name
the way you look at me
the way you look away
your good mornings
your good nights
your voice notes
your long messages
your one word replies
your terrible jokes
how you laugh before the punchline
your kindness
your patience
your stubbornness
your honesty
your courage
your calm
your chaos
your curiosity
your confidence
your softness
your strength
your warmth
your silence
your stories
how you tell a story
your questions
your opinions
your advice
how you listen
how you remember small things
how you notice everything
how you care
how you never give up
how you make people feel safe
how you make me laugh
how you make me brave
how you make things lighter
how you light up a room
how you walk in
how you dance
how you sing
how you hum
your playlists
your favourite song
your dramatic pauses
your fake anger
your real anger
your little pout
your raised eyebrow
your side eye
your sleepy face
your sleepy voice
your focused face
your excited voice
your happy dance
your big dreams
your small dreams
your plans
your changed plans
your handwriting
your colours
you in pink
you in anything
your style
your sense of wonder
your sense of humour
your big heart
your brave heart
your gentle heart
how you love your people
how you talk with your hands
how you lose track of time
how you get lost in a song
how you say okay
how you say fine
how you say goodbye twice
your hellos
your hugs
your presence
your energy
your glow
your grace
your magic
the way you smile
the way you think
the way you are
the way you stay you
everything about you
`.trim().split('\n').map((s) => s.trim())

export const MOMENTS = `
in the morning
at midnight
at golden hour
at sunset
at sunrise
at 3 a.m.
in the rain
after the rain
in the first winter sun
in the summer heat
on a monday
on a lazy sunday
on a long friday
on a good day
on a bad day
on an ordinary day
on your birthday
on every festival
on a rooftop
on a quiet street
on a crowded street
on a long drive
on a late train
on a video call
on a bad connection
in old photos
in blurry photos
in every photo
in a crowd
in a quiet room
in my head
in my dreams
in every season
in every mood
in every version of you
over chai
over coffee
over late dinner
over bad wifi
between songs
between two sentences
before coffee
before a big day
before you fall asleep
after a long day
after a nap
after a good cry
after a small win
after all this time
when you think nobody sees
when i need it most
when i least expect it
when you are happy
when you are tired
when you are nervous
when you are proud
when you are hungry
when you are late
when you are right
when you are wrong
when you are lost
when you are home
when you are far away
when you are close
when you are being silly
when you are being serious
when you are half asleep
when you are winning
when you are losing
when you are dressed up
when you are not even trying
when the music starts
when the song ends
when the lights go out
when the sky turns pink
when the day goes wrong
when the day goes right
when everything is loud
when everything is still
when nothing makes sense
when we talk for hours
when we say nothing
when we laugh too hard
when we remember old times
when time slows down
when i look up
when i close my eyes
when i miss you
when i hear our song
with your friends
with your family
with strangers
with me
without even knowing it
more than yesterday
every single time
every single day
since the first day
from the very start
for no reason at all
`.trim().split('\n').map((s) => s.trim())

export function makePhrases() {
  const all = []
  for (const a of THINGS) for (const b of MOMENTS) all.push(`${a} ${b}`)
  // Seeded shuffle, so every visit typesets the same portrait.
  let s = 20261219
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return all
}

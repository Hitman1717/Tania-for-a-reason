// When each shot happens in public/song.mp3 (0:08 to 0:32 of unplugged.mp3).
// A private song brings its own cues in public/local/song.json.
export default {
  opening: [0.05, 1.2, 2.15, 3.1, 4.34, 5.3], // one big reason at a time
  drop: 6.3, // strong beat: the camera pulls back and the rest pour in
  pull: 5, // seconds the pull back takes
  built: 11.7, // last word is written by here
  breaks: [[14.3, 16.62]], // she drifts apart, then a strong beat pulls her back
  outro: 20.42,
  // Where the cursor wanders: [arrives at, which stop of photo.json]. 4 is her smile.
  wander: [[8.2, 0], [10.4, 1], [12.6, 2], [14.8, 3], [16.62, 4], [18.9, 5]],
  captions: [
    [0.3, 2.9, 'it started with one small thing'],
    [3.1, 6.2, 'then i kept noticing'],
    [8.4, 13.6, '10,000 things i like about you'],
    [14.3, 16.5, 'some days i lose count'],
    [16.62, 20.2, 'then you smile'],
    [20.6, 999, 'i only stopped because the song did'],
  ],
}

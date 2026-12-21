'use strict';
/* Bit Raptor · audio: plays the music and the sound effects through one mix, on one beat.
   The effects themselves, and the mix, are in synth.js. Choose between takes in the sound lab, then name the winners in PICKS there.

   To add music, put MP3s in a music/ folder next to index.html and name them here. Empty slots stay silent.
   A mission can also name its own track with `music: 'key'` in data.js. */
const SONG = 'music/nescore.mp3';
const MUSIC = { title: SONG, hangar: '', mission: SONG, special: SONG, boss: SONG, sand: 'music/rocky-flats.mp3', heat: 'music/heat-sink.mp3',
  lens: 'music/lens-flare.mp3', ashes: 'music/from-the-ashes.mp3', prism: 'music/prism-break.mp3',
  tide: 'music/tidewater.mp3', green: 'music/greenbelt.mp3', signal: 'music/dead-signal.mp3', ashfall: 'music/ashfall.mp3', grid: 'music/deep-grid.mp3',
  crown: 'music/violet-crown.mp3',
  boot: 'music/cold-boot.mp3', ice: 'music/black-ice.mp3', noise: 'music/white-noise.mp3', breaker: 'music/icebreaker.mp3', deep: 'music/the-deep.mp3' };
const MUSIC_LEVEL = 0.6;
/* What the sound lab measured for each song, so effects can land on its beat and be built in its key.
   key counts up from C · loud is how far the song sits from the level the effects were made against, in dB
   beat0, drift: see beatLine in synth.js. drift is in milliseconds here, and in a song that changes tempo it runs to seconds.
   A song without an entry plays fine, but nothing locks to it.
   through: the song plays once from start to end, for a mission scripted to it (`sync` in data.js). Every other song goes round. */
const SONGS = {
  /* NESCORE: E minor, 144 BPM easing up to 145, 2:43. The breakdown is at 1:33. */
  [SONG]: { bpm: 144.05, key: 4, loud: -6.95, beat0: 0.2187,
    drift: [-42, -44, -46, -46, -46, -46, -45, -47, -49, -50, -50, -46, -45, -46, -45, -44, -44, -43, -43, -43, -43, -42, -41, -42, -42, -39, -39, -41, -42, -43, -41, -39, -39, -39, -39, -39, -39, -39, -38, -40, -42,
      -42, -43, -43, -42, -41, -41, -43, -46, -48, -51, -56, -60, -65, -70, -75, -81, -87, -99, -106, -114, -124, -129, -139, -153, -162, -175, -191, -206, -220, -233, -246, -267, -289, -313, -325, -342, -360, -377, -394, -411] },
  /* ROCKY FLATS: F sharp minor, 2:38. It starts at 144.5 BPM and climbs to 151, so its bars shorten from 1.66 s to 1.59 s. Eight-bar phrases:
     the groove starts at bar 8 (0:13), the big hits are bars 40 (1:06) and 72 (1:58), the breakdown is bars 65 to 69, the heavy outro starts at bar 88 (2:23).
     Past bar 88 the beat is too faint to follow, so the map only coasts there. */
  [MUSIC.sand]: { bpm: 144.86, key: 6, loud: -7.42, beat0: 0.2175, through: true,
    drift: [-45, -40, -37, -32, -30, -27, -25, -25, -25, -24, -24, -23, -22, -20, -19, -20, -21, -20, -21, -23, -31, -41, -54, -68, -83, -99, -119, -138, -161, -186, -212, -238, -267, -300, -332, -367, -402, -437, -475, -514,
      -552, -595, -638, -680, -726, -777, -834, -894, -959, -1025, -1091, -1162, -1232, -1303, -1376, -1448, -1520, -1593, -1668, -1745, -1824, -1904, -1985, -2066, -2147, -2229, -2311, -2399, -2484, -2567, -2644, -2714, -2783,
      -2853, -2922, -2992, -3061, -3131, -3201] },
  /* HEAT SINK: G sharp minor, 2:30, and a steady 145 BPM from start to end, so every bar is 1.655 s. It was made from a song arc, and has one section for each line of it,
     with a stop or a stutter between them: the band comes in at bar 7 (0:12), the lead at bar 24 (0:40), the low end stutters through bars 38 to 41 (1:03),
     the heaviest stretch is bars 42 to 49 (1:10), the lead returns on a clean hit at bar 50 (1:23), the last section starts on another at bar 66 (1:49),
     and the riff is alone again from bar 80 (2:12). It stops dead at 2:29. Past bar 85 the hits slow down and there is little beat to follow. */
  [MUSIC.heat]: { bpm: 145, key: 8, loud: -6.29, beat0: 0.0104, through: true,
    drift: [-10, -8, -7, -6, -7, -7, -7, -8, -9, -9, -10, -9, -9, -9, -8, -9, -11, -10, -10, -10, -9, -9, -10, -10, -9, -8, -8, -7, -8, -9, -10, -11, -9, -8, -8, -7, -9, -9, -10, -9,
      -7, -6, -5, -7, -7, -8, -8, -7, -7, -6, -6, -6, -6, -7, -7, -7, -8, -8, -8, -7, -7, -6, -4, -5, -6, -6, -8, -8, -8, -8, -13, -17, -21, -26] },
  /* The three below were measured in the sound lab on Dec 18. In two of them the lab's first beat is not the first beat of a bar, so beat0 has been moved by one beat
     to put bar lines on the song's downbeats: the bars are counted from where the chords change. Sections are in those bars.

     LENS FLARE: G sharp minor, 2:20. It is slower than the others, 108 BPM climbing to 113, so a bar is 2.2 s falling to 2.1 s. beat0 is one beat early, which puts bar 0 before
     the file starts. Eight-bar sections: the groove starts at bar 8 (0:17), the lead at bar 16 (0:35), each after half a bar of near silence. The low end drops out for bars 32 to 34 (1:10),
     bar 35 builds, and the heaviest part lands on bar 36 (1:18). Bar 50 (1:48) is one hit and then the melody alone for two bars. The last heavy stretch is bars 58 to 60,
     bar 61 is a run of accents, and the last hit is bar 62 (2:14), with silence after it. */
  [MUSIC.lens]: { bpm: 108.34, key: 8, loud: -6.05, beat0: -0.5434, through: true,
    drift: [-25, -19, -14, -9, -3, 0, 5, 6, 6, 5, 2, 0, -1, -4, -9, -15, -24, -37, -56, -74, -95, -119, -142, -167, -194, -221, -252, -287, -319, -358, -398, -439, -487, -536, -586, -638, -689, -744, -804, -865,
      -931, -999, -1070, -1142, -1215, -1284, -1357, -1432, -1511, -1594, -1676, -1760, -1842, -1925, -2006, -2090, -2177, -2265, -2354, -2440, -2524, -2608, -2686, -2759, -2825, -2889, -2955, -3019, -3083] },
  /* FROM THE ASHES: G sharp minor, 2:44. It holds 145 BPM until 0:53, then climbs to 149. The groove starts at bar 8 (0:13). The low end drops out for bars 32 to 34 (0:53) and
     is back in bar 35. Bar 54 (1:29) is one hit and a rest, and bar 55 builds. Bars 56 to 58 (1:32) are slow stabs, the slowest and heaviest part of the song; bars 60 to 67 are
     heavier still. The lead comes back at bar 68 (1:52), faster and brighter, and runs to bar 84 (2:18), where the outro starts. Past bar 86 the beat is too faint to follow,
     so the map only coasts there. */
  [MUSIC.ashes]: { bpm: 145, key: 8, loud: -6.44, beat0: 0.2173, through: true,
    drift: [-24, -25, -25, -25, -24, -23, -23, -22, -23, -22, -22, -20, -19, -18, -18, -19, -19, -19, -19, -20, -20, -20, -20, -20, -20, -22, -23, -26, -31, -39, -49, -60, -74, -93, -117, -140, -166, -193, -219, -248,
      -276, -305, -335, -364, -396, -428, -463, -498, -537, -575, -615, -658, -701, -748, -799, -850, -901, -951, -1002, -1055, -1111, -1169, -1228, -1288, -1348, -1409, -1471, -1529, -1588, -1646, -1701, -1757, -1812, -1868, -1923, -1979, -2034, -2090, -2145, -2201,
      -2257] },
  /* PRISM BREAK: G minor, 2:44, 108 BPM climbing to 114, so a bar is 2.2 s falling to 2.1 s. beat0 is one beat late: the first half second is a pickup. The riff starts at bar 4
     (0:09) and the lead at bar 12 (0:27). Bars 22 to 35 are one long steady stretch. Bars 36 and 37 (1:19) are a breakdown with almost no top end, and the heaviest part
     starts at bar 38 (1:24). Bar 58 (2:06) is one hit and a stop, the low end is back half way through bar 59, and the last section starts at bar 60 (2:10) and peaks at
     bars 66 to 69. Bar 70 (2:32) is a hit that rings on for two bars with nothing over it, before a last burst at bar 72. */
  [MUSIC.prism]: { bpm: 109.06, key: 7, loud: -6.77, beat0: 0.5606, through: true,
    drift: [-10, 13, 32, 49, 66, 81, 94, 107, 117, 126, 134, 141, 148, 152, 155, 156, 154, 152, 148, 142, 136, 131, 122, 107, 89, 67, 44, 19, -8, -33, -61, -91, -123, -156, -188, -225, -263, -304, -345, -385,
      -428, -473, -523, -573, -630, -690, -754, -822, -891, -962, -1035, -1108, -1183, -1258, -1333, -1413, -1489, -1565, -1643, -1722, -1802, -1883, -1964, -2054, -2140, -2227, -2314, -2402, -2489, -2583, -2671, -2759, -2844, -2924, -3006, -3094, -3180, -3265, -3350, -3436,
      -3521] },
  /* TIDEWATER: E minor, 2:33, 110 BPM climbing to 113, so a bar is 2.2 s falling to 2.1 s. Measured in the sound lab on Dec 19. As in Prism Break, beat0 is one beat late:
     the first half second is a pickup. The intro is two hits with a rest after each. The groove starts at bar 4 (0:09), the main riff at bar 8 (0:18) and the lead at bar 16 (0:35),
     each after a short stop, with another stop at the end of bar 22. The low end drops out for bars 30 to 33 (1:05). The heaviest part starts at bar 34 (1:14), and the lead
     comes back over it at bar 42 (1:31). Bars 54 and 55 build to a slam at bar 56 (2:00), and bars 58 and 59 are quiet. The last heavy stretch is bars 66 to 69,
     and the song stops dead on bar 70 (2:30). */
  [MUSIC.tide]: { bpm: 109.93, key: 4, loud: -6.32, beat0: 0.5562, through: true,
    drift: [-27, -19, -12, -8, -6, -3, -1, -1, -6, -14, -24, -38, -53, -70, -89, -105, -126, -154, -184, -222, -259, -299, -340, -384, -427, -475, -525, -577, -627, -678, -730, -781, -835, -889, -944, -1000, -1058, -1116, -1173, -1233,
      -1294, -1361, -1425, -1488, -1552, -1616, -1680, -1746, -1816, -1882, -1951, -2019, -2090, -2163, -2242, -2320, -2392, -2458, -2517, -2561, -2603, -2649, -2699, -2751, -2806, -2862, -2919, -2980, -3033, -3088, -3145, -3205, -3269, -3329, -3386, -3437] },
  /* GREENBELT: E minor, 2:32, 144 BPM climbing to 149, so a bar is 1.67 s falling to 1.61 s. Measured in the sound lab on Dec 20. The lab heard B, the fifth, as its key;
     the bass sits on E, so E is what is written here. Drums come in at bar 2. There are stops in bars 6 to 7, 12 to 13 and 15, and the main riff starts at bar 16 (0:27).
     Bars 24 to 27 have gaps in the low end, bars 28 to 31 a kick on every beat, and a steady stretch runs from bar 32 (0:53) to bar 43. Bars 44 to 47 (1:13) are a breakdown,
     and the heaviest part starts at bar 48 (1:20). The lead comes back at bar 64, bars 68 and 69 are another breakdown, and the main riff returns at bar 70.
     Bars 84 to 87 thin out, and a long last chord lands on bar 88 (2:25). */
  [MUSIC.green]: { bpm: 143.92, key: 4, loud: -7.14, beat0: 0.2189, through: true,
    drift: [-1, 7, 14, 21, 26, 30, 33, 35, 38, 40, 42, 43, 37, 27, 11, -5, -20, -37, -52, -67, -84, -101, -118, -136, -155, -177, -201, -226, -257, -289, -323, -357, -392, -427, -461, -497, -529,
      -563, -596, -631, -665, -702, -735, -770, -804, -839, -873, -909, -944, -981, -1018, -1058, -1099, -1138, -1181, -1224, -1272, -1325, -1379, -1439, -1499, -1560, -1620, -1683, -1746, -1810,
      -1875, -1939, -2007, -2076, -2145, -2209, -2274, -2339, -2404, -2468] },
  /* DEAD SIGNAL: E minor, 2:03, 141 BPM climbing to 144, so a bar is about 1.7 s. Measured in the sound lab on Dec 20. The riff plays alone for four bars and the drums come in
     at bar 4. Bar 6 is a hit and a stop, and the main riff starts at bar 8 (0:14). The low end drops out for bars 14 and 15, and the biggest change of the song is bar 16 (0:27),
     where the double kick starts. Bars 32 to 35 (0:54) are half time and sparse, the full band is back at bar 36, and the heaviest part starts at bar 40 (1:08).
     The lead runs from bar 48 to bar 63. Bars 64 to 69 are the riff alone, with no drums, so the beat map only coasts there: the last hit, which the map puts on bar 70,
     falls a sixteenth after it (1:58.4). */
  [MUSIC.signal]: { bpm: 140.93, key: 4, loud: -6.19, beat0: 0.0104, through: true,
    drift: [-3, 9, 22, 36, 48, 57, 64, 69, 70, 69, 67, 67, 65, 63, 61, 58, 55, 53, 54, 52, 48, 40, 29, 19, 6, -6, -20, -33, -48, -65, -83, -100, -118, -136, -155, -174, -194, -216, -236, -259,
      -283, -312, -344, -377, -413, -452, -492, -535, -579, -627, -678, -727, -773, -804, -832, -860, -889, -917, -903, -895, -886] },
  /* ASHFALL: E minor, 2:38, a steady 150 BPM from start to end, so a bar is 1.6 s. Measured in the sound lab on Dec 20. Its sections are where its arc puts them.
     The intro is hits and stops, and the main riff starts at bar 8 (0:13). Bars 24 to 27 (0:38) are stops with a hit on each first beat, bars 28 to 31 a kick on every beat,
     and the lead runs from bar 32 (0:51) to bar 46. Bar 47 (1:15) is a stop. Bars 48 to 55 are heavy and build, and the heaviest part starts at bar 56 (1:30).
     Bars 72 to 75 (1:55) are a breakdown with no low end, the band is back at bar 76 and the lead at bar 80. Bars 88 to 93 start and stop, bar 95 is a hit and a silence,
     and the last chord lands on bar 96 (2:34). */
  [MUSIC.ashfall]: { bpm: 150, key: 4, loud: -5.74, beat0: 0.0104, through: true,
    drift: [-1, -2, -3, -3, -2, -2, -2, -2, -1, -2, -2, -3, -3, -2, -2, -1, -1, -1, -1, -1, -1, -3, -3, -3, -2, -1, -2, -2, -2, -2, -2, -2, -2, -3, -3, -4, -4, -3, -3, -2, -1, -2, -2, -2, -2, -2,
      -2, -3, -3, -3, -4, -3, -3, -2, -2, -2, -2, -3, -3, -4, -5, -5, -4, -3, -3, -3, -4, -4, -4, -5, -4, -5, -5, -5, -5, -5, -5, -5, -7] },
  /* DEEP GRID: E minor, 2:15, 142 BPM climbing to 146, so a bar is 1.69 s falling to 1.64 s. Measured in the sound lab on Dec 20. The first ten bars are hits and stops.
     The main riff starts at bar 10 (0:17) and stops for the back half of bar 21. A new part starts at bar 22 (0:37) and a steady one at bar 26, with a break at bar 35 (0:59)
     and gaps in bars 42 and 43 (1:10). Bars 46 to 53 (1:17) are the half-time part with the loudest middle. The riff is back at bar 54, bars 66 to 69 (1:50) are a breakdown,
     and bars 70 to 73 have the heaviest low end. Bars 74 to 77 start and stop, and the last chord comes in early, at bar 77.62 (2:09.4). */
  [MUSIC.grid]: { bpm: 142.47, key: 4, loud: -6.23, beat0: 0.0104, through: true,
    drift: [-3, 5, 13, 18, 25, 30, 37, 42, 42, 43, 43, 45, 48, 49, 49, 47, 45, 51, 53, 52, 49, 44, 37, 32, 23, 6, -14, -36, -59, -85, -111, -140, -174, -206, -240, -275, -311, -341, -369, -392,
      -412, -432, -454, -477, -502, -532, -563, -597, -633, -667, -704, -745, -787, -833, -874, -916, -959, -1003, -1054, -1103, -1157, -1208, -1260, -1311, -1367, -1422, -1477] },
  /* VIOLET CROWN: E minor, 2:44, 113 BPM climbing to 115, so a bar is 2.1 s. Measured in the sound lab on Dec 20. The riff plays alone for two bars, the groove starts at bar 4 (0:09)
     and the main riff at bar 8 (0:18). Bar 16 (0:34) is heavier. Bar 23 ends in a stop and the lead starts at bar 24 (0:51). Bars 36 to 38 (1:17) are a build over a drum roll
     with no low end, and bars 40 to 43 (1:25) are heavy and half time. Bars 44 to 46 are hits with gaps between them, and the heaviest part starts at bar 48 (1:42).
     The lead comes back at bar 56 (1:58). Bars 68 and 69 fade, and bars 70 to 73 are a heavy last riff. Bar 74 (2:36.5) is one last hit, then three seconds of silence,
     and a long chord swells in at 2:40. The map only coasts through that silence. */
  [MUSIC.crown]: { bpm: 113.31, key: 4, loud: -6.24, beat0: 0.2752, through: true,
    drift: [30, 85, 136, 184, 222, 252, 271, 283, 291, 295, 297, 297, 297, 297, 299, 299, 301, 301, 300, 301, 300, 300, 299, 296, 290, 280, 268, 253, 239, 221, 205, 188, 172, 153, 134, 112, 92,
      70, 51, 31, 13, -9, -30, -52, -72, -92, -111, -131, -154, -178, -202, -226, -253, -278, -303, -329, -355, -381, -410, -438, -466, -494, -524, -552, -581, -613, -644, -678, -712, -743, -770,
      -794, -729, -698, -650, -610, -574, -534, -492, -451, -409, -368] },
  /* Chapter Two's five were measured in the sound lab on Dec 20. All are F sharp minor, and all but Black Ice speed up as they go.

     COLD BOOT: 2:30, 145 BPM climbing to 150, so a bar is 1.66 s falling to 1.60 s. The riff plays alone for three bars, the drums come in over bars 3 and 4, and the main riff
     starts at bar 8 (0:13). Bar 39 (1:04) is a stop, and bars 40 to 43 have the heaviest low end. Bars 60 and 61 (1:38) start and stop, and bars 62 and 63 build.
     Bars 64 to 67 (1:45) are a breakdown: the melody alone. The low end comes back in half time at bar 68 (1:51), and the last riff starts at bar 72 (1:57).
     Bar 84 (2:17) thins out, bars 86 to 89 stutter, and a long last chord lands on bar 90 (2:27). */
  [MUSIC.boot]: { bpm: 145.36, key: 6, loud: -7.18, beat0: 0.2168, through: true,
    drift: [8, 20, 32, 44, 53, 59, 62, 63, 63, 63, 64, 65, 66, 64, 60, 57, 54, 50, 44, 38, 30, 22, 10, 0, -12, -26, -42, -58, -77, -100, -126, -155, -191, -233, -279, -327, -375, -425, -473, -525,
      -577, -632, -687, -745, -804, -864, -925, -988, -1053, -1117, -1180, -1240, -1296, -1353, -1412, -1473, -1536, -1600, -1663, -1728, -1793, -1859, -1926, -1993, -2060, -2128, -2196, -2250, -2226, -2229, -2212, -2195, -2173, -2175] },
  /* BLACK ICE: 2:27, a steady 150 BPM from start to end, so a bar is 1.6 s. The riff plays alone for two bars, the band is in at bar 4 (0:06) and the main riff starts at bar 8 (0:13).
     Bar 15 is a stop and the lead starts at bar 16 (0:26). Bar 31 (0:50) is a stop, and bars 32 to 35 are a heavy chug. Bars 52 to 54 (1:23) are a breakdown, bars 56 to 59
     start and stop, bars 60 to 62 chug, bar 63 (1:41) is a stop, and the last riff starts at bar 64 (1:42). Bars 76 to 79 (2:02) are a second breakdown, almost silent by its end.
     Bars 80 to 87 start and stop, bars 88 and 89 are the heaviest of the song, and the last hit is bar 90 (2:24). */
  [MUSIC.ice]: { bpm: 150, key: 6, loud: -6.65, beat0: 0.0104, through: true,
    drift: [-2, 0, 0, -1, -1, -2, -2, -2, -2, -3, -3, -3, -4, -4, -5, -5, -4, -5, -4, -5, -6, -6, -5, -4, -3, -3, -3, -3, -4, -4, -4, -5, -4, -3, -3, -2, -3, -3, -3, -4,
      -4, -4, -5, -6, -7, -7, -7, -7, -6, -6, -6, -5, -6, -6, -5, -4, -4, -4, -5, -6, -7, -7, -7, -6, -6, -5, -5, -6, -5, -5, -5, -4, -3] },
  /* WHITE NOISE: 2:24. 144 BPM climbing to 155 by 2:04, then easing back to 146 through the outro, so a bar is 1.66 s falling to 1.55 s. The riff plays alone for six bars,
     the drums come in at the end of bar 6 and the main riff starts at bar 8 (0:14). Bar 15 is a stop, and bars 16 to 22 (0:27) are a heavy chug. Bars 36 and 37 (0:59) are a break,
     bars 38 to 46 another chug, and the lead runs from bar 48 (1:19) to bar 59. Bars 60 to 62 (1:38) are a breakdown with no low end and no top, bar 63 builds, and the heaviest
     part starts at bar 64 (1:44). Bar 71 is a stop, and the last riff runs from bar 72 (1:57) to bar 77. Bars 78 and 79 slow down, the band drops out on a hit at bar 80 (2:09),
     and the riff plays out alone. There is no last chord. */
  [MUSIC.noise]: { bpm: 144.51, key: 6, loud: -5.84, beat0: 0.218, through: true,
    drift: [1, 5, 10, 15, 19, 17, 13, 6, -6, -23, -39, -59, -79, -103, -125, -150, -173, -197, -222, -254, -287, -326, -368, -409, -452, -497, -542, -590, -640, -689, -738, -791, -850, -915, -986, -1058, -1134, -1212, -1290, -1372,
      -1455, -1541, -1631, -1720, -1814, -1905, -1996, -2088, -2181, -2275, -2374, -2471, -2570, -2673, -2783, -2887, -2994, -3105, -3233, -3369, -3502, -3636, -3786, -3861, -3901, -3929, -3946, -3964, -3981, -3999, -4016] },
  /* ICEBREAKER: 2:29, 144 BPM climbing to 147, so a bar is 1.66 s falling to 1.63 s. As in Prism Break and Tidewater, beat0 is one beat late: the first 0.4 s is a pickup.
     The riff plays alone for three bars, the drums are in at bar 4 (0:07) and the main riff starts at bar 8 (0:14). The low end stops half way through bar 22 and is out for
     bar 23 (0:39), and bars 24 to 27 are a heavy chug. Bars 44 and 45 (1:14) are a break, bars 48 to 54 (1:20) a heavy stutter, bar 55 starts and stops, and the lead runs at
     full power from bar 56 (1:34) to bar 71. Bars 72 to 75 (2:00) are a breakdown: the melody alone. The low end returns as a steady chug at bar 76 (2:06), and the last riff
     starts at bar 80 (2:13). The band stops early in bar 88, and the last chord comes in a beat before bar 89, at bar 88.75 (2:27.3). */
  [MUSIC.breaker]: { bpm: 144.43, key: 6, loud: -7.13, beat0: 0.6336, through: true,
    drift: [-49, -48, -47, -47, -46, -45, -45, -43, -42, -40, -38, -36, -34, -32, -31, -29, -28, -27, -26, -25, -24, -23, -22, -21, -21, -22, -23, -24, -26, -27, -28, -30, -32, -34, -37, -41, -47, -52, -61, -69,
      -77, -88, -98, -109, -121, -133, -147, -161, -177, -193, -209, -225, -242, -259, -276, -293, -314, -332, -353, -376, -405, -434, -463, -492, -522, -552, -585, -617, -651, -684, -716, -750, -783, -816] },
  /* THE DEEP: 2:57, the longest, 144 BPM climbing to 154, so a bar is 1.66 s falling to 1.56 s. The riff plays alone for three bars and the main riff starts at bar 8 (0:14).
     Bars 24 to 27 (0:40) are a break with gaps in the low end, bars 28 to 31 build, and the heaviest chug is bars 32 to 37 (0:53). The lead comes in at bar 40 (1:06).
     Bars 48 to 51 (1:18) are lighter, bars 52 to 54 build, and a heavy riff runs from bar 56 (1:31) to bar 62. The lead is back from bar 64 (1:44) to bar 71.
     Bars 72 to 75 (1:56) are a breakdown, bars 76 to 79 (2:02) a half-time chug, bars 80 to 83 start and stop, and bars 84 to 87 (2:15) have the heaviest low end of the song.
     The last riff runs from bar 88 (2:21) to bar 95, bars 96 to 99 fade, bars 100 to 103 (2:40) are one more heavy stretch, and bars 104 to 107 are the riff alone.
     The last hit lands half way through bar 108 (2:53.8). */
  [MUSIC.deep]: { bpm: 144.88, key: 6, loud: -5.28, beat0: 0.2175, through: true,
    drift: [4, 16, 27, 36, 44, 50, 55, 59, 60, 59, 56, 55, 48, 34, 9, -18, -49, -84, -116, -153, -189, -231, -274, -319, -364, -413, -464, -518, -576, -639, -706, -776, -851, -928, -1008, -1089, -1170, -1252, -1334, -1418,
      -1513, -1605, -1697, -1790, -1884, -1988, -2089, -2192, -2301, -2404, -2510, -2628, -2747, -2872, -2991, -3118, -3238, -3359, -3466, -3552, -3634, -3718, -3795, -3876, -3962, -4053, -4145, -4239, -4334, -4429, -4524, -4619, -4730, -4833, -4940, -5055, -5170, -5284, -5399, -5513,
      -5628, -5742, -5873, -5943, -6013, -6083, -6153, -6223] },
};
for (const k in SONGS) SONGS[k].drift = SONGS[k].drift.map(v => v / 1000);

const { Sfx, Music } = (() => {
  const HOME = SONGS[SONG]; // the song the effects are built for until another measured one plays
  let eng = null, muted = false;
  const vol = { master: 1, music: 1, fx: 1 }; // the player's three volumes, as gains; 1 is the balance the sounds were mixed at

  /* ---------- music ---------- */
  /* A song is fetched when the game first sees it coming (Music.ready) or needs it, and unpacked when it is to play. Only the title's song is fetched as the page opens.
     files holds songs that have arrived and wait to be unpacked, WAITING of them at most; got is how much of each has arrived, 0 to 1.
     bufs holds the unpacked ones. Each is about 55 MB, so only the title's song and the one last started are kept.
     A song that was let go is fetched again when it is next wanted, which the browser answers from its own store. */
  const files = {}, got = {}, bufs = {}, WAITING = 3;
  /* cur is what is playing: { src, buf, gain, node, t0, from, len, whole }, or { src, el } when the browser won't hand over the file.
     node started at audio time t0, at `from` seconds into the song. whole: the song goes round as one piece.
     A song that plays through can also have loop [a, b], a stretch it repeats once it gets there; next, a cut to another point that is waiting for its moment;
     and held, where it stopped when the game paused. One that turned up during a pause is held at 0 and has no node yet.
     busy is the song being fetched or unpacked to play. halted: the game is paused. */
  let key = null, want = '', cur = null, busy = '', halted = false;
  /* keep a promise under a name until it fails, so that a failure can be tried again */
  const keep = (box, k, p) => { box[k] = p; p.catch(() => { if (box[k] === p) delete box[k]; }); return p; };
  function fetchSong(src) {
    if (files[src]) return files[src];
    const old = Object.keys(files); if (old.length >= WAITING) delete files[old[0]];
    got[src] = 0;
    return keep(files, src, (async () => {
      const r = await fetch(src); if (!r.ok) throw new Error(r.status);
      const all = +r.headers.get('content-length'), rd = all && r.body && r.body.getReader();
      if (!rd) { const data = await r.arrayBuffer(); got[src] = 1; return data; }
      const parts = []; let n = 0; // read in pieces, so a wait can say how far along it is
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[src] = Math.min(0.99, n / all); }
      const out = new Uint8Array(n); n = 0; for (const p of parts) { out.set(p, n); n += p.length; }
      got[src] = 1; return out.buffer;
    })());
  }
  fetchSong(MUSIC.title).catch(() => {});
  /* unpacking takes the fetched file with it, so the file is let go either way */
  function decode(src) {
    if (bufs[src]) return bufs[src];
    const f = fetchSong(src);
    return keep(bufs, src, f.then(data => new Promise((ok, no) => eng.ac.decodeAudioData(data, ok, no))).finally(() => { if (files[src] === f) delete files[src]; }));
  }
  /* a node playing c's song from `from` seconds in, starting at audio time `at` */
  function spin(c, at, from, loop) {
    const node = eng.ac.createBufferSource(); node.buffer = c.buf; node.connect(c.gain);
    if (c.whole) node.loop = true; else if (loop) { node.loop = true; node.loopStart = loop[0]; node.loopEnd = loop[1]; }
    node.start(at, Math.min(from, c.len)); return node;
  }
  function quiet(node, t) { if (node) try { node.stop(t); } catch (e) { /* it had ended by itself */ } }
  function stop() {
    const c = cur; cur = null; if (!c) return;
    if (c.el) { c.el.pause(); return; }
    const t = eng.ac.currentTime; c.gain.gain.setTargetAtTime(0, t, 0.015); quiet(c.node, t + 0.1); if (c.next) quiet(c.next.old, t + 0.1);
  }
  function start() {
    const src = want; if (!eng || !src || cur) return;
    busy = src;
    decode(src).then(buf => {
      if (busy === src) busy = '';
      if (want !== src || cur) return; // something else was asked for while this loaded
      const song = SONGS[src], c = { src, buf, gain: eng.ac.createGain(), t0: eng.ac.currentTime + 0.03, from: 0, len: buf.duration, whole: !(song && song.through) };
      c.gain.connect(eng.musicIn);
      if (halted && !c.whole) c.held = 0; else c.node = spin(c, c.t0, 0); // a song that pauses with the game, turning up during a pause, starts when the game does
      cur = c; tune(song);
      for (const s in bufs) if (s !== src && s !== MUSIC.title) delete bufs[s];
    }, () => { // a page opened straight from disk can't read files, so the song plays through a plain audio element: no ducking and no beat
      if (busy === src) busy = '';
      if (want !== src || cur) return;
      const el = new Audio(src); el.loop = true; el.muted = muted; cur = { src, el }; levels(); el.play().catch(() => {});
    });
  }
  /* where the song is at audio time t, in seconds */
  function posAt(t) {
    const c = cur; if (c.held != null) return c.held;
    if (c.next && t >= c.next.at) { c.t0 = c.next.at; c.from = c.next.from; c.loop = null; c.next = null; }
    const p = Math.max(0, t - c.t0) + c.from;
    if (c.whole) return p % c.len;
    return c.loop && p >= c.loop[1] ? c.loop[0] + (p - c.loop[0]) % (c.loop[1] - c.loop[0]) : Math.min(p, c.len);
  }
  /* The first beat line at or after t, in audio time, every `unit` sixteenth notes; null when no measured song is playing. */
  function line(t, unit) {
    const song = cur && cur.node && cur.held == null && SONGS[cur.src]; if (!song) return null;
    const pos = posAt(t); return t + Synth.beatLine(song, pos, unit, x => Math.ceil(x - 1e-6)) - pos;
  }

  /* ---------- effects ---------- */
  /* Each sound is rendered once, at the first click, then played back as a recording. That keeps a busy fight cheap on a phone.
     COPIES is how many to render of the sounds that repeat most; the rest get one. */
  const COPIES = { shot: 4, hit: 4, boom: 3, missile: 2, bigboom: 2, coin: 2, zap: 3, pop: 3 };
  /* Which beat line each sound waits for, in sixteenth notes. Half is a thirty-second, at most 0.05 s, for things you did or that were done to you.
     The boss alarm and the victory riff wait for the next full beat. Sounds not listed play at once. */
  const SNAP = { missile: 1, zap: 1, hit: 1, pop: 1, boom: 1, bigboom: 1, coin: 1, cell: 1, hurt: 0.5, nova: 0.5, lost: 0.5, charge: 0.5, beam: 0.5, ice: 0.5, warn: 4, clear: 4 };
  const GRACE = 0.012; // a line this recently gone still counts as now
  const live = {}, last = {}, turn = {}, early = {}; // early: when a sound was asked for before it had been rendered
  /* The effects are built for one song at a time, in its key and at its tempo. `banks` keeps every set that has been built, by key and tempo, and `bank` is the one in use:
     the set for the song that is playing, as soon as it is ready. Until then the last one carries on. */
  const banks = {}, tagOf = s => s.bpm + '|' + s.key;
  let tuned = HOME, bank = banks[tagOf(HOME)] = {};
  /* TEMPORARY, while the hit sound is being chosen: `trial` holds a take to play in place of the one in PICKS, and `retake` swaps it in while the game runs.
     When the choice is made, name it in PICKS and take out trial, retake and Sfx.take / Sfx.takes, with cycleHit and its keys in main.js; `take` then reads PICKS alone. */
  const trial = {};
  const take = id => trial[id] || Synth.PICKS[id];
  function retake(id, name) {
    trial[id] = name; if (!eng) return; // before the first click: the first build will use it
    fill(tuned).then(() => { if (take(id) === name) { turn[id] = 0; last[id] = 0; play(id); } }); // and play it once, so the change is heard at once
  }
  /* build whatever a song's set is missing, or holds as another take; one build at a time for each set */
  const jobs = {};
  const fill = song => { const k = tagOf(song); return jobs[k] = (jobs[k] || Promise.resolve()).then(() => build(song)); };
  async function build(song) {
    const set = banks[tagOf(song)] || (banks[tagOf(song)] = {}), menu = ['ok', 'ui', 'no', 'buy'], ids = menu.concat(Object.keys(Synth.PICKS).filter(id => !menu.includes(id)));
    for (const id of ids) {
      const name = take(id); if (set[id] && set[id].take === name) continue;
      if (!Synth.METAL[id][name].length) { delete set[id]; continue; } // an empty take is a sound turned off
      const made = []; made.take = name;
      for (let i = 0; i < (COPIES[id] || 1); i++) { try { made.push(await Synth.render(eng.ac.sampleRate, id, name, song.bpm, song.key)); } catch (e) { /* a sound that fails to build should never stop the game */ } }
      if (take(id) !== name || !made.length) continue; // another take was asked for while this one was being built
      set[id] = made;
      if (set === bank && performance.now() - early[id] < 400) play(id); // the click that woke the sound still gets its own
    }
  }
  /* go over to the set for a song, building it first if need be */
  function tune(song) {
    tuned = song || HOME; if (!eng) return;
    const now = tuned; fill(now).then(() => { if (tuned === now) { bank = banks[tagOf(now)]; levels(); } });
  }
  function init() {
    if (eng) { if (eng.ac.state !== 'running') eng.ac.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      eng = Synth.Engine(new AC()); levels(); tune(tuned); start();
    } catch (e) { eng = null; }
  }
  function levels() {
    if (cur && cur.el) { cur.el.muted = muted; cur.el.volume = Math.min(1, MUSIC_LEVEL * vol.music * vol.master); }
    if (eng) { eng.master.gain.value = muted ? 0 : vol.master; eng.level(70 * vol.fx, tuned.loud); eng.musicIn.gain.value = MUSIC_LEVEL * vol.music; }
  }
  function play(id) {
    if (!eng || muted || !vol.fx) return; if (!bank[id]) { early[id] = performance.now(); return; }
    const now = eng.ac.currentTime + 0.004; let t = now;
    if (SNAP[id]) {
      const at = line(now - GRACE, SNAP[id]); if (at != null) t = Math.max(now, at);
      if (last[id] && t - last[id] < (at == null ? 0.055 : 0.03)) return; // one of each sound to a line
      last[id] = t;
    }
    const n = turn[id] = ((turn[id] || 0) + 1) % bank[id].length, s = eng.ac.createBufferSource(), g = eng.ac.createGain();
    s.buffer = bank[id][n]; g.gain.value = Synth.dB(Synth.rand(0.8)); s.connect(g); g.connect(eng.bus); s.start(t, Synth.LEAD);
    eng.dip(Synth.DUCK[id], Math.min(1, vol.fx), t); live[id] = g;
  }
  /* fade out the latest play of a long sound whose cause has just ended */
  function cut(id) { const g = live[id]; live[id] = null; if (g) g.gain.setTargetAtTime(0, eng.ac.currentTime, 0.02); }

  const Sfx = {
    init,
    setMuted(m) { muted = m; levels(); },
    setVolumes(v) { Object.assign(vol, v); levels(); },
    boom(big) { play(big ? 'bigboom' : 'boom'); },
    beamOff() { cut('charge'); cut('beam'); },
    takes: id => Object.keys(Synth.METAL[id]).filter(n => Synth.METAL[id][n].length), // TEMPORARY, with take below: see `trial`
    take(id, name) { if (name) retake(id, name); return take(id); },
  };
  for (const id in Synth.PICKS) if (!Sfx[id]) Sfx[id] = () => play(id);

  const playing = () => cur && cur.buf ? cur : null; // a song under the game's own clock, which the audio element is not
  const Music = {
    play(k) {
      if (k === key) return; key = k; halted = false;
      const src = MUSIC[k] || ''; if (src && src === want) return; // the same song carries on, so a boss arriving doesn't restart it
      want = src; stop(); start();
    },
    /* the same song again, from the top: a mission scripted to its song starts them together */
    again() { halted = false; if (!want) return; stop(); start(); },
    /* start fetching a slot's song before it is wanted, so that it is there when it is */
    ready(k) { const src = MUSIC[k]; if (src && !bufs[src]) fetchSong(src).catch(() => {}); },
    /* browsers only start audio after a click or key press; call this from those handlers */
    kick() { if (cur && cur.el && cur.el.paused) cur.el.play().catch(() => {}); else start(); },
    setMuted(m) { muted = m; levels(); },
    /* Stop a play-through song where it is, and carry on from there: such a song pauses with the game. The others play on. */
    hold(on) {
      halted = !!on;
      const c = playing(); if (!c || c.whole || (c.held != null) === !!on) return;
      const now = eng.ac.currentTime;
      if (on) {
        if (c.next) { quiet(c.next.old, now); c.held = c.next.from; c.loop = null; c.next = null; } else c.held = posAt(now); // a cut that was waiting is made here
        quiet(c.node, now);
      } else { c.t0 = now + 0.02; c.from = c.held; c.held = null; c.node = spin(c, c.t0, c.from, c.loop); }
    },
    /* For a mission scripted to its song. All of these are in seconds of the song, and say nothing unless a play-through song is playing.
       pos: where the song is, or null. line: how many lines, `unit` sixteenths apart, it has passed.
       cutting: a cut asked for with leave has not happened yet. loop: from here on, repeat the stretch between a and b; false if it can't yet, while a cut is still on its way. leave: at the next line, `unit` sixteenths apart, cut to `to` and play on to the end; returns the seconds until that cut.
       loading: while the song that is wanted is still being fetched or unpacked, how much of it has arrived, 0 to 1; null when none is on its way. */
    clock: {
      loading() { return busy && busy === want && !cur ? got[busy] || 0 : null; },
      pos() { const c = playing(); return c && !c.whole ? posAt(eng.ac.currentTime) : null; },
      line(unit) { const c = playing(), s = c && SONGS[c.src]; return s ? Synth.lineIndex(s, posAt(eng.ac.currentTime), unit) : null; },
      cutting() { const c = playing(); return !!(c && c.next); },
      loop(a, b) { const c = playing(); if (!c || c.whole || c.next) return false; c.loop = [a, b]; if (c.held == null) { c.node.loop = true; c.node.loopStart = a; c.node.loopEnd = b; } return true; },
      leave(to, unit) {
        const c = playing(); if (!c || c.whole || c.next) return null;
        if (c.held != null) { c.held = to; c.loop = null; return 0; }
        const now = eng.ac.currentTime, at = Math.max(now + 0.02, line(now, unit) || now), old = c.node;
        quiet(old, at); c.node = spin(c, at, to); c.next = { at, from: to, old }; return at - now;
      },
    },
  };
  return { Sfx, Music };
})();
